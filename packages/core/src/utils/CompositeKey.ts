import type { Dictionary, EntityKey, EntityMetadata, EntityProperty } from '../typings.js';
import { GroupOperator, ReferenceKind } from '../enums.js';
import { Reference } from '../entity/Reference.js';
import { helper } from '../entity/wrap.js';
import { QueryHelper } from './QueryHelper.js';
import { Utils } from './Utils.js';

/** One column of a composite key, with the scalar property holding its value and the path leading to it. */
export interface KeyColumn {
  name: string;
  path: string[];
  prop: EntityProperty;
}

/**
 * Composite keys are accepted as entities, objects or (nested) tuples. Internally, a key is always a flat tuple with one
 * value per column, in the order of `EntityMetadata.keyColumns` (or `EntityProperty.keyColumns` for relations).
 *
 * @internal
 */
export class CompositeKey {
  /** Resolves the key columns of the entity and of its relations, the metadata of all their targets need to be ready. */
  static initMetadata(meta: EntityMetadata): void {
    meta.keyColumns = CompositeKey.getPrimaryKeyColumns(meta);

    for (const prop of meta.relations) {
      const owner = prop.kind === ReferenceKind.MANY_TO_ONE || (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner);

      if (prop.polymorphic) {
        prop.keyColumns = owner ? CompositeKey.resolveColumns(prop.targetMeta!, prop.referencedColumnNames) : undefined;
      } else if (owner && prop.joinColumns?.length > 1) {
        prop.keyColumns = CompositeKey.resolveColumns(prop.targetMeta!, prop.referencedColumnNames);
      } else if (!owner) {
        prop.keyColumns = CompositeKey.getPrimaryKeyColumns(prop.targetMeta!);
      }
    }
  }

  private static getPrimaryKeyColumns(meta: EntityMetadata): KeyColumn[] | undefined {
    const pks = meta.getPrimaryProps();
    const columns = pks.flatMap(pk => pk.fieldNames);

    return columns.length > 1 && !pks.some(pk => pk.polymorphic)
      ? CompositeKey.resolveColumns(meta, columns)
      : undefined;
  }

  private static resolveColumns(meta: EntityMetadata, columns: string[]): KeyColumn[] | undefined {
    const resolved = columns.map(name => CompositeKey.resolveColumn(meta, name));
    return resolved.every(column => !!column) ? resolved : undefined;
  }

  private static resolveColumn(meta: EntityMetadata, name: string): KeyColumn | undefined {
    const prop =
      meta.getPrimaryProps().find(pk => pk.fieldNames?.includes(name)) ??
      Object.values(meta.properties).find(p => p.persist !== false && p.fieldNames?.includes(name));

    if (!prop?.targetMeta || prop.kind === ReferenceKind.EMBEDDED || prop.polymorphic) {
      return prop && { name, path: [prop.name], prop };
    }

    const nested = CompositeKey.resolveColumn(
      prop.targetMeta,
      prop.referencedColumnNames[prop.fieldNames.indexOf(name)],
    );

    return nested && { name, path: [prop.name, ...nested.path], prop: nested.prop };
  }

  /** Turns all the composite keys in the condition to flat tuples, the condition is modified in place. */
  static normalizeCondition(cond: unknown, meta: EntityMetadata): unknown {
    return CompositeKey.normalize(cond, meta, meta.keyColumns, undefined, false);
  }

  private static normalize(
    cond: any,
    meta: EntityMetadata,
    columns: KeyColumn[] | undefined,
    prop?: EntityProperty,
    allowObjects = true,
  ): unknown {
    if (cond === null || typeof cond !== 'object') {
      return cond;
    }

    // keys of polymorphic relations are supported only in the form of entities or ready tuples (including the type)
    const tupleColumns = prop?.polymorphic ? undefined : columns;

    if (Array.isArray(cond)) {
      if (tupleColumns && !CompositeKey.isList(cond, meta)) {
        return CompositeKey.toTuple(cond, meta, tupleColumns) ?? cond;
      }

      for (let i = 0; i < cond.length; i++) {
        const item = cond[i];

        if (!Array.isArray(item)) {
          cond[i] = CompositeKey.normalize(item, meta, columns, prop, allowObjects);
        } else if (tupleColumns) {
          cond[i] = CompositeKey.toTuple(item, meta, tupleColumns) ?? item;
        }
      }

      return cond;
    }

    // the constructor check is only a shortcut for object literals
    if (cond.constructor !== Object && Utils.isEntity<object>(cond, true)) {
      return columns ? CompositeKey.fromEntity(cond, meta, columns, prop) : cond;
    }

    if (!Utils.isPlainObject<Dictionary>(cond)) {
      return cond;
    }

    const tuple = allowObjects && tupleColumns && CompositeKey.toTuple(cond, meta, tupleColumns);

    if (tuple) {
      return tuple;
    }

    for (const key of Object.keys(cond)) {
      const value = cond[key];

      if (value === null || typeof value !== 'object') {
        continue;
      }

      const child =
        meta.properties[key as EntityKey] ??
        prop?.polymorphTargets?.find(target => target.properties[key as EntityKey])?.properties[key as EntityKey];

      if (child) {
        if (child.kind !== ReferenceKind.SCALAR) {
          cond[key] = CompositeKey.normalizeProperty(value, child);
        }
      } else if (Utils.isOperator(key)) {
        // items of group operators are conditions on the entity, not its keys
        const nested = !(key in GroupOperator) && key !== '$not';
        const ret = CompositeKey.normalize(value, meta, columns, prop, nested);
        // a single key is a valid value too, e.g. `{ $in: [1, 2] }`
        const single = tupleColumns && (key === '$in' || key === '$nin') && CompositeKey.isTuple(ret, tupleColumns);
        cond[key] = single ? [ret] : ret;
      } else if (meta.compositePK && key === Utils.getPrimaryKeyHash(meta.primaryKeys)) {
        cond[key] = CompositeKey.normalize(value, meta, meta.keyColumns);
      }
    }

    return cond;
  }

  private static normalizeProperty(cond: any, prop: EntityProperty): unknown {
    if (prop.kind === ReferenceKind.EMBEDDED) {
      if (Utils.isPlainObject<Dictionary>(cond)) {
        for (const key of Object.keys(cond).filter(key => prop.embeddedProps[key])) {
          cond[key] = CompositeKey.normalizeProperty(cond[key], prop.embeddedProps[key]);
        }
      }

      return cond;
    }

    return prop.kind !== ReferenceKind.SCALAR && prop.targetMeta
      ? CompositeKey.normalize(cond, prop.targetMeta, prop.keyColumns, prop)
      : cond;
  }

  /** Converts custom types of all the (already normalized) keys in the condition. */
  static mapCustomTypes(
    cond: unknown,
    columns: KeyColumn[],
    convert: (value: unknown, prop: EntityProperty) => unknown,
  ): unknown {
    if (Array.isArray(cond)) {
      if (cond.every(item => typeof item === 'object' && (Array.isArray(item) || Utils.isPlainObject(item)))) {
        return cond.map(item => CompositeKey.mapCustomTypes(item, columns, convert));
      }

      // the tuple can be longer than the key when the user passes a malformed condition
      return cond.map((value, idx) => (columns[idx]?.prop.customType ? convert(value, columns[idx].prop) : value));
    }

    if (!Utils.isPlainObject<Dictionary>(cond)) {
      return cond;
    }

    const ret = { ...cond };

    for (const key of Object.keys(ret)) {
      if (Utils.isOperator(key)) {
        ret[key] = CompositeKey.mapCustomTypes(ret[key], columns, convert);
      }
    }

    return ret;
  }

  private static isList(value: unknown[], meta: EntityMetadata): boolean {
    return value.every(
      item =>
        Array.isArray(item) ||
        (Utils.isEntity(item, true) ? helper(item).__meta.root.class === meta.root.class : Utils.isPlainObject(item)),
    );
  }

  /** Returns the flat tuple for given columns, polymorphic relations have it prefixed with the discriminator value. */
  static fromEntity(entity: object, meta: EntityMetadata, columns: KeyColumn[], prop?: EntityProperty): unknown[] {
    const tuple: unknown[] = columns.map(column => CompositeKey.getValue(entity, meta, column.path) ?? null);

    if (prop?.polymorphic) {
      const target = helper(Reference.unwrapReference(entity)).__meta.class;
      tuple.unshift(QueryHelper.findDiscriminatorValue(prop.discriminatorMap!, target));
    }

    return tuple;
  }

  /** Returns `undefined` if the value does not hold the whole key. */
  private static toTuple(
    value: unknown[] | Dictionary,
    meta: EntityMetadata,
    columns: KeyColumn[],
  ): unknown[] | undefined {
    if (CompositeKey.isTuple(value, columns)) {
      return value;
    }

    const tuple: unknown[] = [];

    for (const column of columns) {
      const part = CompositeKey.getValue(value, meta, column.path);

      if (part === undefined || !CompositeKey.isKeyPart(part)) {
        return undefined;
      }

      tuple.push(part);
    }

    return tuple;
  }

  private static isTuple(value: unknown, columns?: KeyColumn[]): value is unknown[] {
    return Array.isArray(value) && value.length === columns?.length && value.every(CompositeKey.isKeyPart);
  }

  private static isKeyPart(this: void, value: unknown): boolean {
    return (
      value === null ||
      typeof value !== 'object' ||
      (!Array.isArray(value) && !Utils.isPlainObject(value) && !Utils.isEntity(value, true))
    );
  }

  private static getValue(value: unknown, meta: EntityMetadata, path: string[], depth = 0): unknown {
    if (depth === path.length || value == null) {
      return Utils.isScalarReference(value) ? value.unwrap() : value;
    }

    const key = path[depth] as EntityKey;
    const source = Reference.unwrapReference(value as object) as Dictionary;
    const targetMeta = meta.properties[key].targetMeta!;

    if (Utils.isEntity(source as unknown)) {
      return CompositeKey.getValue(source[key], targetMeta, path, depth + 1);
    }

    const idx = meta.primaryKeys.indexOf(key);

    if (Array.isArray(source)) {
      if (CompositeKey.isTuple(source, meta.keyColumns)) {
        return source[meta.keyColumns!.findIndex(column => Utils.equals(column.path, path.slice(depth)))];
      }

      return source.length === meta.primaryKeys.length
        ? CompositeKey.getValue(source[idx], targetMeta, path, depth + 1)
        : undefined;
    }

    if (Utils.isPlainObject(source)) {
      // other conditions next to the key would get lost in the tuple
      const complete = Utils.getObjectQueryKeys(source).every(
        k => k === key || (idx !== -1 && meta.primaryKeys.includes(k as EntityKey)),
      );

      return complete ? CompositeKey.getValue(source[key], targetMeta, path, depth + 1) : undefined;
    }

    // a simple PK can stand for the whole entity
    return idx === 0 && !meta.compositePK ? CompositeKey.getValue(source, targetMeta, path, depth + 1) : undefined;
  }
}
