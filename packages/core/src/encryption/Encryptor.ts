import type * as nodeCrypto from 'node:crypto';
import type { Dictionary } from '../typings.js';
import { EncryptionError } from '../errors.js';

type NodeCrypto = typeof nodeCrypto;

/** A 256-bit key, either as raw bytes, or as a base64 or hex encoded string. */
export type EncryptionKey = string | Uint8Array;

/** Encryption keys indexed by their identifier, which gets stored with every encrypted value. */
export type EncryptionKeys = Dictionary<EncryptionKey>;

export interface EncryptionOptions {
  /**
   * Keys used for encrypting the properties marked as `encrypted`, indexed by a key identifier. Can be also
   * a function returning the keys (optionally async, e.g. to fetch them from a secret manager).
   * Old keys need to stay available until the data are re-encrypted via `orm.encryption.reencrypt()`.
   */
  keys?: EncryptionKeys | (() => EncryptionKeys | Promise<EncryptionKeys>);
  /**
   * Identifier of the key used for encrypting new values.
   * Required when more than one key is configured.
   */
  currentKey?: string | number;
  /**
   * Allows reading values that are not encrypted, use this when adding encryption to a column with existing data.
   * @default false
   */
  allowPlaintext?: boolean;
}

interface DerivedKey {
  cipher: Uint8Array;
  blindIndex: Uint8Array;
}

const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;
const TAG_LENGTH = 16;

/**
 * Encrypts and decrypts values with AES-256-GCM and computes their blind indexes with HMAC-SHA256.
 * The ciphertext is stored as `enc:v1:<key id>:<base64url(iv | ciphertext | auth tag)>`.
 * @internal
 */
export class Encryptor {
  readonly #options: EncryptionOptions;
  readonly #keys = new Map<string, DerivedKey>();
  #currentKey?: string;
  #crypto?: NodeCrypto;
  #loaded = false;

  constructor(options: EncryptionOptions = {}) {
    this.#options = options;
  }

  /** Generates a new random key, encoded as base64. */
  static generateKey(): string {
    return Buffer.from(Encryptor.getCrypto().randomBytes(32)).toString('base64');
  }

  /** Checks whether the value is a ciphertext produced by the encryptor. */
  static isEncrypted(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith(PREFIX);
  }

  /** Returns the identifier of the key the value was encrypted with. */
  static getKeyId(value: string): string {
    return value.substring(PREFIX.length, value.indexOf(':', PREFIX.length));
  }

  private static getCrypto(): NodeCrypto {
    const crypto = globalThis.process?.getBuiltinModule?.('node:crypto');

    if (!crypto) {
      throw new EncryptionError('Encrypted properties require the `node:crypto` module');
    }

    return crypto;
  }

  get allowPlaintext(): boolean {
    return !!this.#options.allowPlaintext;
  }

  /** Identifier of the key used for encrypting new values. */
  get currentKey(): string {
    this.ensureLoaded();
    return this.#currentKey!;
  }

  /** Resolves the keys, needs to be called explicitly only when they are provided via an async function. */
  async load(): Promise<void> {
    if (this.#loaded) {
      return;
    }

    const keys = typeof this.#options.keys === 'function' ? await this.#options.keys() : this.#options.keys;
    this.setKeys(keys);
  }

  /**
   * The `binding` identifies what the value belongs to (its table and column). It is authenticated together with
   * the value, so the ciphertext cannot be decrypted for anything else.
   */
  encrypt(plaintext: string, binding: string): string {
    this.ensureLoaded();
    const crypto = this.#crypto!;
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.#keys.get(this.#currentKey!)!.cipher, iv);
    cipher.setAAD(Buffer.from(binding, 'utf8'));
    const payload = Buffer.concat([iv, cipher.update(plaintext, 'utf8'), cipher.final(), cipher.getAuthTag()]);

    return `${PREFIX}${this.#currentKey}:${payload.toString('base64url')}`;
  }

  decrypt(value: string, binding: string): string {
    this.ensureLoaded();
    const keyId = Encryptor.getKeyId(value);
    const key = this.#keys.get(keyId);

    if (!key) {
      throw new EncryptionError(`Unknown encryption key '${keyId}', add it to the \`encryption.keys\` option`);
    }

    const payload = Buffer.from(value.substring(PREFIX.length + keyId.length + 1), 'base64url');

    if (payload.length < IV_LENGTH + TAG_LENGTH) {
      throw new EncryptionError('Malformed encrypted value');
    }

    const decipher = this.#crypto!.createDecipheriv('aes-256-gcm', key.cipher, payload.subarray(0, IV_LENGTH));
    decipher.setAuthTag(payload.subarray(payload.length - TAG_LENGTH));
    decipher.setAAD(Buffer.from(binding, 'utf8'));

    try {
      return (
        decipher.update(payload.subarray(IV_LENGTH, payload.length - TAG_LENGTH), undefined, 'utf8') +
        decipher.final('utf8')
      );
    } catch {
      throw new EncryptionError(
        `Value cannot be decrypted with the encryption key '${keyId}', it was modified, encrypted with another key, or encrypted for another column`,
      );
    }
  }

  /** Computes the blind index with the current key. */
  blindIndex(plaintext: string, binding: string): string {
    this.ensureLoaded();
    return this.hmac(this.#keys.get(this.#currentKey!)!, plaintext, binding);
  }

  /** Computes the blind index with every known key, so values written before a key rotation can be still matched. */
  blindIndexes(plaintext: string, binding: string): string[] {
    this.ensureLoaded();
    return [...this.#keys.values()].map(key => this.hmac(key, plaintext, binding));
  }

  /** The binding is a JSON array, so where it ends and the value starts is never ambiguous. */
  private hmac(key: DerivedKey, plaintext: string, binding: string): string {
    return this.#crypto!.createHmac('sha256', key.blindIndex)
      .update(binding, 'utf8')
      .update(plaintext, 'utf8')
      .digest('hex');
  }

  private ensureLoaded(): void {
    if (this.#loaded) {
      return;
    }

    if (typeof this.#options.keys !== 'function') {
      return this.setKeys(this.#options.keys);
    }

    const keys = this.#options.keys();

    if (keys instanceof Promise) {
      // the caller is sync, so the rejection could not be handled anywhere
      keys.catch(() => null);
      throw new EncryptionError(
        'Encryption keys are provided asynchronously and were not loaded yet, use `MikroORM.init()` or call `await orm.encryption.loadKeys()` first',
      );
    }

    this.setKeys(keys);
  }

  private setKeys(keys?: EncryptionKeys): void {
    const ids = Object.keys(keys ?? {});

    if (ids.length === 0) {
      throw new EncryptionError('Encrypted properties require the `encryption.keys` option to be set');
    }

    this.#crypto = Encryptor.getCrypto();

    for (const id of ids) {
      if (!/^[\w-]+$/.test(id)) {
        throw new EncryptionError(
          `Invalid encryption key identifier '${id}', only letters, numbers, underscores and dashes are allowed`,
        );
      }

      const master = this.parseKey(id, keys![id]);
      this.#keys.set(id, {
        cipher: this.derive(master, 'mikro-orm:encryption'),
        blindIndex: this.derive(master, 'mikro-orm:blind-index'),
      });
    }

    // the order of the keys says nothing, integer-like identifiers are even sorted by the runtime
    if (ids.length > 1 && this.#options.currentKey == null) {
      throw new EncryptionError('The `encryption.currentKey` option is required when more than one key is configured');
    }

    this.#currentKey = String(this.#options.currentKey ?? ids[0]);

    if (!this.#keys.has(this.#currentKey)) {
      throw new EncryptionError(`Encryption key '${this.#currentKey}' set via \`encryption.currentKey\` not found`);
    }

    this.#loaded = true;
  }

  private derive(master: Uint8Array, info: string): Uint8Array {
    return new Uint8Array(this.#crypto!.hkdfSync('sha256', master, new Uint8Array(0), info, 32));
  }

  private parseKey(id: string, key: EncryptionKey): Uint8Array {
    let bytes: Uint8Array;

    if (typeof key !== 'string') {
      bytes = key;
    } else if (/^[0-9a-f]{64}$/i.test(key)) {
      bytes = Buffer.from(key, 'hex');
    } else {
      bytes = Buffer.from(key, 'base64');
    }

    if (bytes?.length !== 32) {
      throw new EncryptionError(
        `Encryption key '${id}' needs to have 256 bits, provided as 32 bytes or as a base64 or hex encoded string`,
      );
    }

    return bytes;
  }
}
