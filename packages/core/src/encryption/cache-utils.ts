import type { Dictionary, EntityMetadata, EntityProperty } from '../typings.js';
import type { MetadataStorage } from '../metadata/MetadataStorage.js';
import { ReferenceKind } from '../enums.js';
import { Utils } from '../utils/Utils.js';
import { EncryptedType } from './EncryptedType.js';

function findProperty(meta: EntityMetadata, key: string, metadata: MetadataStorage): EntityProperty | undefined {
  if (meta.properties[key]) {
    return meta.properties[key];
  }

  // table per type inheritance keeps the properties of a child entity out of its parents
  if (!meta.root.inheritanceType) {
    return undefined;
  }

  for (const child of metadata.getAll().values()) {
    if (child.root === meta.root && child.properties[key]) {
      return child.properties[key];
    }
  }

  return undefined;
}

/**
 * The result cache holds the entities in their JS form, so the encrypted properties are encrypted when stored,
 * and decrypted when read, the same way as with the database. Returns a copy when anything changes.
 * @internal
 */
export function mapEncryptedData<T extends Dictionary | Dictionary[]>(
  meta: EntityMetadata,
  data: T,
  metadata: MetadataStorage,
  encrypt: boolean,
  properties?: Dictionary<EntityProperty>,
): T {
  if (Array.isArray(data)) {
    return data.map(item => mapEncryptedData(meta, item, metadata, encrypt, properties)) as T;
  }

  if (!Utils.isPlainObject(data)) {
    return data;
  }

  let copy: Dictionary | undefined;

  for (const key of Object.keys(data)) {
    const prop = properties ? properties[key] : findProperty(meta, key, metadata);
    const value = data[key];
    let mapped = value;

    if (!prop || value == null) {
      continue;
    }

    if (prop.customType instanceof EncryptedType) {
      mapped = encrypt ? prop.customType.convertToDatabaseValue(value) : prop.customType.convertToJSValue(value);
    } else if (prop.kind === ReferenceKind.EMBEDDED && prop.embeddedProps) {
      mapped = mapEncryptedData(meta, value, metadata, encrypt, prop.embeddedProps);
    } else if (prop.kind !== ReferenceKind.SCALAR && prop.targetMeta && typeof value === 'object') {
      mapped = mapEncryptedData(prop.targetMeta, value, metadata, encrypt);
    }

    if (mapped !== value) {
      copy ??= { ...data };
      copy[key] = mapped;
    }
  }

  return (copy ?? data) as T;
}
