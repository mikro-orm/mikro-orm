import type { Platform } from '../platforms/Platform.js';
import type { EntityProperty } from '../typings.js';
import { EncryptionError } from '../errors.js';
import { Type } from '../types/Type.js';
import { Encryptor } from './Encryptor.js';

interface Snapshot {
  plaintext: string;
  ciphertext: string;
  blindIndex?: string;
}

/**
 * Stores the value encrypted, wrapping the type the property would use otherwise. Used automatically for properties
 * marked as `encrypted`.
 */
export class EncryptedType extends Type<unknown, string | null | undefined> {
  /**
   * Remembers what each loaded value was encrypted to, so an unchanged value keeps its ciphertext instead of being
   * encrypted again with a new random IV, which would make the property look dirty on every flush.
   */
  readonly #snapshots = new WeakMap<object, Snapshot>();
  readonly #runtimeType: string;
  #binding?: string;

  constructor(
    readonly inner?: Type<any, any>,
    runtimeType = 'string',
  ) {
    super();
    this.#runtimeType = runtimeType;
  }

  override convertToDatabaseValue(value: unknown): string | null | undefined {
    if (value == null) {
      return value;
    }

    return this.encryptor.encrypt(this.serialize(value), this.binding);
  }

  override convertToJSValue(value: string | null | undefined): unknown {
    if (value == null) {
      return value;
    }

    return this.deserialize(this.decrypt(value), value);
  }

  /**
   * Same as `convertToDatabaseValue()`, but reuses the ciphertext the value of the given object was loaded with.
   * @internal
   */
  encryptFor(owner: unknown, value: unknown): string | null | undefined {
    if (value == null || typeof owner !== 'object' || owner === null) {
      return this.convertToDatabaseValue(value);
    }

    return this.getSnapshot(owner, value).ciphertext;
  }

  /**
   * Same as `convertToJSValue()`, but remembers the ciphertext of the value for the given object.
   * @internal
   */
  decryptFor(owner: unknown, value: string): unknown {
    const plaintext = this.decrypt(value);

    if (plaintext != null && typeof owner === 'object' && owner !== null) {
      this.#snapshots.set(owner, { plaintext, ciphertext: value });
    }

    return this.deserialize(plaintext, value);
  }

  /**
   * Computes the blind index of the value held by the given object.
   * @internal
   */
  blindIndexFor(owner: unknown, value: unknown): string | null | undefined {
    if (value == null || typeof owner !== 'object' || owner === null) {
      return value == null
        ? (value as null | undefined)
        : this.encryptor.blindIndex(this.getBlindIndexInput(value), this.binding);
    }

    const snapshot = this.getSnapshot(owner, value);
    snapshot.blindIndex ??= this.encryptor.blindIndex(this.getBlindIndexInput(value), this.binding);

    return snapshot.blindIndex;
  }

  /**
   * Returns the blind index of the value for every known encryption key.
   * @internal
   */
  getBlindIndexes(value: unknown): string[] {
    return this.encryptor.blindIndexes(this.getBlindIndexInput(value), this.binding);
  }

  /** @internal */
  getBlindIndexInput(value: unknown): string {
    const options = this.prop?.encrypted;
    const blindIndex = typeof options === 'object' ? options.blindIndex : undefined;
    const normalize = typeof blindIndex === 'object' ? blindIndex.normalize : undefined;

    return this.serialize(normalize ? normalize(value) : value);
  }

  /**
   * Returns what the column holds for the given value when it is not encrypted, if that can be told.
   * @internal
   */
  getPlaintextValue(value: unknown): string | undefined {
    value = this.toInnerDatabaseValue(value);

    if (typeof value === 'number' || typeof value === 'bigint') {
      return String(value);
    }

    return typeof value === 'string' ? value : undefined;
  }

  /** Two ciphertexts of the same value differ, as each one uses a random IV. */
  override compareValues(a: string | null | undefined, b: string | null | undefined): boolean {
    if (a === b) {
      return true;
    }

    if (a == null || b == null) {
      return (a ?? null) === (b ?? null);
    }

    // a value that is not encrypted yet never equals an encrypted one, so it gets encrypted on the next flush
    return Encryptor.isEncrypted(a) && Encryptor.isEncrypted(b) && this.decrypt(a) === this.decrypt(b);
  }

  override compareAsType(): string {
    return 'string';
  }

  override ensureComparable(): boolean {
    return false;
  }

  override toJSON(value: unknown, platform: Platform): unknown {
    return this.inner ? this.inner.toJSON(value, platform) : value;
  }

  override getColumnType(prop: EntityProperty, platform: Platform): string {
    return platform.getEncryptedTypeDeclarationSQL();
  }

  /**
   * The table and column the values belong to. They are part of what gets authenticated and hashed, so a value
   * copied to another column does not decrypt, and equal values of different columns have different blind indexes.
   * The schema is left out, so the same value works in every schema of a multi-tenant setup.
   */
  private get binding(): string {
    if (this.#binding === undefined) {
      const prop = this.prop!;
      const options = typeof prop.encrypted === 'object' ? prop.encrypted.binding : undefined;
      let owner = this.meta!;

      // with table per type inheritance, the column lives in the table of the entity that declares it
      while (owner.tptParent?.properties[prop.name]) {
        owner = owner.tptParent;
      }

      this.#binding = JSON.stringify([options?.tableName ?? owner.tableName, options?.fieldName ?? prop.fieldNames[0]]);
    }

    return this.#binding;
  }

  private get encryptor(): Encryptor {
    return this.platform!.getConfig().getEncryptor();
  }

  private getSnapshot(owner: object, value: unknown): Snapshot {
    const plaintext = this.serialize(value);
    let snapshot = this.#snapshots.get(owner);

    if (snapshot?.plaintext !== plaintext) {
      snapshot = { plaintext, ciphertext: this.encryptor.encrypt(plaintext, this.binding) };
      this.#snapshots.set(owner, snapshot);
    }

    return snapshot;
  }

  /** Returns the serialized plaintext, or `undefined` for a value that is not encrypted. */
  private decrypt(value: string): string | undefined {
    if (!Encryptor.isEncrypted(value)) {
      if (this.encryptor.allowPlaintext) {
        return undefined;
      }

      throw new EncryptionError(
        `Value of ${this.path} is not encrypted, enable \`encryption.allowPlaintext\` to read the existing data until they are encrypted`,
      );
    }

    try {
      return this.encryptor.decrypt(value, this.binding);
    } catch (e) {
      throw new EncryptionError(`Failed to decrypt ${this.path}: ${(e as Error).message}`);
    }
  }

  private toInnerDatabaseValue(value: unknown): unknown {
    if (!this.inner) {
      return value;
    }

    const converted = this.inner.convertToDatabaseValue(value, this.platform!, { mode: 'serialization' });
    // some types wrap a string to control how it is quoted in a query, e.g. as a Unicode literal
    const primitive = converted != null && typeof converted === 'object' ? converted.valueOf() : converted;

    return typeof primitive === 'string' ? primitive : converted;
  }

  /** The first character says how to restore the value, the rest is the value itself. */
  private serialize(value: unknown): string {
    if (this.inner) {
      value = this.toInnerDatabaseValue(value);
    } else if (this.#runtimeType === 'Date' && (typeof value === 'string' || typeof value === 'number')) {
      value = new Date(value);
    }

    if (typeof value === 'string') {
      return `s${value}`;
    }

    if (value instanceof Date) {
      return `d${value.toISOString()}`;
    }

    if (value instanceof Uint8Array) {
      return `b${Buffer.from(value).toString('base64')}`;
    }

    if (typeof value === 'bigint') {
      return `n${value}`;
    }

    return `j${JSON.stringify(value)}`;
  }

  private deserialize(plaintext: string | undefined, raw: unknown): unknown {
    let value: unknown;

    if (plaintext === undefined) {
      value = this.coercePlaintext(raw);
    } else {
      const data = plaintext.substring(1);

      switch (plaintext[0]) {
        case 'd':
          value = new Date(data);
          break;
        case 'b':
          value = Buffer.from(data, 'base64');
          break;
        case 'n':
          value = BigInt(data);
          break;
        case 'j':
          value = JSON.parse(data);
          break;
        default:
          value = data;
      }
    }

    // `force` as the value comes from the ciphertext, never already parsed by the driver
    return this.inner
      ? this.inner.convertToJSValue(value, this.platform!, { mode: 'serialization', force: true })
      : value;
  }

  /** Existing unencrypted values come from a text column, while the property can be of any type. */
  private coercePlaintext(value: unknown): unknown {
    if (this.inner || typeof value !== 'string') {
      return value;
    }

    switch (this.#runtimeType.toLowerCase()) {
      case 'number':
        return Number(value);
      case 'boolean':
        return value === 'true' || value === '1' || value === 't';
      case 'date':
        return this.parsePlaintextDate(value);
      default:
        return value;
    }
  }

  /** Same rules as for hydrating a date column, the value was produced by casting one to text. */
  private parsePlaintextDate(value: string): Date {
    if (/^\d+$/.test(value)) {
      return new Date(+value);
    }

    const tz = this.platform!.getTimezone();
    const zoned = value.includes('+') || value.lastIndexOf('-') > 10 || value.endsWith('Z');

    return new Date(!tz || tz === 'local' || zoned ? value : value + tz);
  }

  private get path(): string {
    return `${this.meta?.className}.${this.prop?.name}`;
  }
}
