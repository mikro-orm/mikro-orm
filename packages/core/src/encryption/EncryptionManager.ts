import type { EntityManager } from '../EntityManager.js';
import type { Transaction } from '../connections/Connection.js';
import type {
  Dictionary,
  EntityData,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  FilterQuery,
} from '../typings.js';
import { Utils } from '../utils/Utils.js';
import { LockMode, QueryOrder } from '../enums.js';
import { EncryptionError } from '../errors.js';
import { EncryptedType } from './EncryptedType.js';
import { Encryptor } from './Encryptor.js';

export interface ReencryptOptions {
  /** Limits the operation to the given entities, defaults to every entity with encrypted properties. */
  entities?: EntityName[];
  /**
   * Number of rows processed in one transaction.
   * @default 500
   */
  batchSize?: number;
  /**
   * Re-encrypts also the values already using the current key and recomputes their blind indexes, use this after
   * changing the `normalize` option of a blind index.
   * @default false
   */
  force?: boolean;
}

/** Manages the keys of the encrypted properties and the data encrypted with them. */
export class EncryptionManager {
  readonly #em: EntityManager;

  constructor(em: EntityManager) {
    this.#em = em;
  }

  /** Generates a new random 256-bit key, encoded as base64. */
  generateKey(): string {
    return Encryptor.generateKey();
  }

  /**
   * Resolves the encryption keys. `MikroORM.init()` does this automatically, it needs to be called explicitly only
   * when the ORM is created via its constructor and the `encryption.keys` option is an async function.
   */
  async loadKeys(): Promise<void> {
    await this.#em.config.getEncryptor().load();
  }

  /**
   * Encrypts a value the same way as the given encrypted property does, for use in raw queries.
   */
  encrypt<Entity extends object>(entityName: EntityName<Entity>, property: EntityKey<Entity>, value: unknown): string {
    return this.getType(entityName, property).convertToDatabaseValue(value) as string;
  }

  /**
   * Decrypts a raw database value of the given encrypted property.
   */
  decrypt<Entity extends object, Value = unknown>(
    entityName: EntityName<Entity>,
    property: EntityKey<Entity>,
    value: string,
  ): Value {
    return this.getType(entityName, property).convertToJSValue(value) as Value;
  }

  /**
   * Computes the blind index of a value of the given encrypted property, for use in raw queries. The value needs
   * to be compared with the blind index column, not with the encrypted one.
   */
  blindIndex<Entity extends object>(
    entityName: EntityName<Entity>,
    property: EntityKey<Entity>,
    value: unknown,
  ): string {
    return this.getType(entityName, property).blindIndexFor(undefined, value) as string;
  }

  /**
   * Encrypts the values that are not encrypted with the current key, including those not encrypted at all, and
   * fills in their blind indexes. Use this to finish a key rotation, or to encrypt the existing data of a newly
   * encrypted property (with the `encryption.allowPlaintext` option enabled).
   *
   * @returns number of updated rows per entity
   */
  async reencrypt(options: ReencryptOptions = {}): Promise<Dictionary<number>> {
    await this.loadKeys();
    const metadata = this.#em.getMetadata();
    const only = options.entities?.map(name => metadata.get(name));
    const ret: Dictionary<number> = {};

    for (const meta of metadata.getAll().values()) {
      if (meta.embeddable || meta.virtual || (only && !only.includes(meta))) {
        continue;
      }

      const props = this.getEncryptedProperties(meta);

      if (props.length > 0) {
        ret[meta.className] = await this.reencryptEntity(meta, props, options);
      }
    }

    return ret;
  }

  private getType<Entity extends object>(entityName: EntityName<Entity>, property: EntityKey<Entity>): EncryptedType {
    const meta = this.#em.getMetadata().get(entityName);
    const type = meta.properties[property]?.customType;

    if (meta.embeddable) {
      throw new EncryptionError(
        `${meta.className} is an embeddable, use the entity that embeds it and the name of its embedded property, e.g. 'address_${property}'`,
      );
    }

    if (!(type instanceof EncryptedType)) {
      throw new EncryptionError(`${meta.className}.${property} is not an encrypted property`);
    }

    return type;
  }

  private getEncryptedProperties(meta: EntityMetadata): EntityProperty[] {
    // single table inheritance keeps all the columns in the root entity
    if (meta.root !== meta && meta.root.inheritanceType === 'sti') {
      return [];
    }

    return meta.props.filter(prop => {
      const own = meta.inheritanceType !== 'tpt' || !meta.tptParent?.properties[prop.name];
      return prop.customType instanceof EncryptedType && prop.persist !== false && own;
    });
  }

  private async reencryptEntity(
    meta: EntityMetadata,
    props: EntityProperty[],
    options: ReencryptOptions,
  ): Promise<number> {
    const driver = this.#em.getDriver();
    const platform = this.#em.getPlatform();
    const currentKey = this.#em.config.getEncryptor().currentKey;
    const batchSize = options.batchSize ?? 500;
    // a row that cannot be guarded by a condition is always locked in a transaction
    const guarded = platform.getPlaintextOperand('') !== undefined;
    const transactional = platform.supportsTransactions() && (this.#em.config.get('implicitTransactions') || !guarded);
    const pks = meta.primaryKeys;
    const fields = Utils.unique([
      ...pks,
      ...props.flatMap(prop => (prop.blindIndex ? [prop.name, prop.blindIndex] : [prop.name])),
    ]);
    const orderBy = pks.map(pk => ({ [pk]: QueryOrder.ASC }));
    let last: Dictionary | undefined;
    let offset = 0;
    let updated = 0;

    while (true) {
      // rows keep their position while being updated, so a composite key can be paged by offset
      const where = (last && pks.length === 1 ? { [pks[0]]: { $gt: last[pks[0]] } } : {}) as FilterQuery<any>;
      const batch = async (ctx?: Transaction) => {
        const page: Dictionary[] = await driver.find<any>(meta.class, where, {
          ctx,
          fields: fields as never[],
          orderBy: orderBy as never,
          limit: batchSize,
          offset: pks.length === 1 ? undefined : offset,
          convertCustomTypes: false,
        } as never);
        let rows = page;

        // a row changed after it was read would be overwritten with its old value, so the batch is read again
        // with a lock, in a query of its own, as not every database can lock the rows of a limited query
        if (ctx && page.length > 0) {
          const keys = page.map(row => Object.fromEntries(pks.map(pk => [pk, row[pk]])));
          const cond = pks.length === 1 ? { [pks[0]]: { $in: keys.map(key => key[pks[0]]) } } : { $or: keys };
          rows = await driver.find<any>(
            meta.class,
            cond as FilterQuery<any>,
            {
              ctx,
              fields: fields as never[],
              convertCustomTypes: false,
              lockMode: LockMode.PESSIMISTIC_WRITE,
            } as never,
          );
        }

        for (const row of rows) {
          const data = this.reencryptRow(row, props, currentKey, !!options.force);

          if (data) {
            const cond = Object.fromEntries(pks.map(pk => [pk, row[pk]])) as Dictionary;

            // without a lock, the row is updated only when it still holds what was read
            for (const prop of ctx ? [] : props) {
              const changed = prop.name in data || (!!prop.blindIndex && prop.blindIndex in data);
              const operand = changed ? platform.getPlaintextOperand(row[prop.name]) : undefined;

              if (operand !== undefined) {
                cond[prop.name] = operand;
              }
            }

            const res = await driver.nativeUpdate<any>(meta.class, cond as FilterQuery<any>, data, {
              ctx,
              convertCustomTypes: false,
            });
            updated += res.affectedRows > 0 ? 1 : 0;
          }
        }

        last = page.at(-1);

        return page.length;
      };
      const count = transactional
        ? await this.#em.fork().transactional(em => batch(em.getTransactionContext()))
        : await batch();

      offset += count;

      if (count < batchSize) {
        return updated;
      }
    }
  }

  private reencryptRow(
    row: Dictionary,
    props: EntityProperty[],
    currentKey: string,
    force: boolean,
  ): EntityData<any> | undefined {
    const data: Dictionary = {};

    for (const prop of props) {
      const value = row[prop.name];

      if (value == null) {
        continue;
      }

      const type = prop.customType as EncryptedType;
      const current = Encryptor.isEncrypted(value) && Encryptor.getKeyId(value) === currentKey;
      const blindIndex = prop.blindIndex as EntityKey | undefined;

      if (current && !force && (!blindIndex || row[blindIndex] != null)) {
        continue;
      }

      const plain = type.convertToJSValue(value);

      if (!current || force) {
        data[prop.name] = type.convertToDatabaseValue(plain);
      }

      if (blindIndex) {
        data[blindIndex] = type.blindIndexFor(undefined, plain);
      }
    }

    return Utils.hasObjectKeys(data) ? data : undefined;
  }
}
