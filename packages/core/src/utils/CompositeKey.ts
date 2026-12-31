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

    if (Utils.isEntity<object>(cond, true)) {
      return columns ? CompositeKey.fromEntity(cond, meta, columns, prop) : cond;
    }

    // keys of polymorphic relations are supported only in the form of entities or ready tuples (including the type)
    const toTuple = (key: unknown[] | Dictionary) =>
      columns && !prop?.polymorphic ? CompositeKey.toTuple(key, meta, columns) : undefined;

    if (Array.isArray(cond)) {
      if (columns && !prop?.polymorphic && !CompositeKey.isList(cond, meta)) {
        return toTuple(cond) ?? cond;
      }

      return cond.map(item =>
        Array.isArray(item) ? (toTuple(item) ?? item) : CompositeKey.normalize(item, meta, columns, prop, allowObjects),
      );
    }

    if (!Utils.isPlainObject<Dictionary>(cond)) {
      return cond;
    }

    if (allowObjects) {
      const tuple = toTuple(cond);

      if (tuple) {
        return tuple;
      }
    }

    for (const key of Object.keys(cond)) {
      const child =
        meta.properties[key as EntityKey] ??
        prop?.polymorphTargets?.find(target => target.properties[key as EntityKey])?.properties[key as EntityKey];

      if (Utils.isOperator(key)) {
        // items of group operators are conditions on the entity, not its keys
        const nested = !(key in GroupOperator) && key !== '$not';
        const value = CompositeKey.normalize(cond[key], meta, columns, prop, nested);
        // a single key is a valid value too, e.g. `{ $in: [1, 2] }`
        const single = ['$in', '$nin'].includes(key) && CompositeKey.isTuple(value, prop?.polymorphic ? [] : columns);
        cond[key] = single ? [value] : value;
      } else if (child) {
        cond[key] = CompositeKey.normalizeProperty(cond[key], child);
      } else if (meta.compositePK && key === Utils.getPrimaryKeyHash(meta.primaryKeys)) {
        cond[key] = CompositeKey.normalize(cond[key], meta, meta.keyColumns);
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

  /** Maps values of all the (already normalized) keys in the condition, e.g. to convert their custom types. */
  static mapValues(cond: unknown, columns: KeyColumn[], cb: (value: unknown, column: KeyColumn) => unknown): unknown {
    if (Array.isArray(cond)) {
      return cond.every(item => Array.isArray(item) || Utils.isPlainObject(item))
        ? cond.map(item => CompositeKey.mapValues(item, columns, cb))
        : cond.map((value, idx) => (cond.length === columns.length ? cb(value, columns[idx]) : value));
    }

    if (!Utils.isPlainObject<Dictionary>(cond)) {
      return cond;
    }

    const ret = { ...cond };

    for (const key of Object.keys(ret).filter(k => Utils.isOperator(k))) {
      ret[key] = CompositeKey.mapValues(ret[key], columns, cb);
    }

    return ret;
  }

  private static isList(value: unknown[], meta: EntityMetadata): boolean {
    return value.every(
      item =>
        Array.isArray(item) ||
        Utils.isPlainObject(item) ||
        (Utils.isEntity(item, true) && helper(item).__meta.root.class === meta.root.class),
    );
  }

  private static fromEntity(
    entity: object,
    meta: EntityMetadata,
    columns: KeyColumn[],
    prop?: EntityProperty,
  ): unknown[] {
    const tuple = columns.map(column => CompositeKey.getValue(entity, meta, column.path) ?? null);

    if (!prop?.polymorphic) {
      return tuple;
    }

    const target = helper(Reference.unwrapReference(entity)).__meta.class;

    return [QueryHelper.findDiscriminatorValue(prop.discriminatorMap!, target), ...tuple];
  }

  /** Returns `undefined` if the value does not hold the whole key. */
  private static toTuple(value: unknown[] | Dictionary, meta: EntityMetadata, columns: KeyColumn[]) {
    if (CompositeKey.isTuple(value, columns)) {
      return value;
    }

    const tuple = columns.map(column => CompositeKey.getValue(value, meta, column.path));

    return !tuple.includes(undefined) && CompositeKey.isTuple(tuple, columns) ? tuple : undefined;
  }

  private static isTuple(value: unknown, columns: KeyColumn[] = []): value is unknown[] {
    return (
      columns.length > 0 &&
      Array.isArray(value) &&
      value.length === columns.length &&
      value.every(item => !Array.isArray(item) && !Utils.isPlainObject(item) && !Utils.isEntity(item, true))
    );
  }

  private static getValue(value: unknown, meta: EntityMetadata, path: string[]): unknown {
    if (path.length === 0 || value == null) {
      return Utils.isScalarReference(value) ? value.unwrap() : value;
    }

    const [key, ...rest] = path;
    const source: Dictionary = Reference.unwrapReference(value as object);
    const targetMeta = meta.properties[key].targetMeta!;

    const idx = meta.primaryKeys.indexOf(key);

    if (Array.isArray(source)) {
      if (CompositeKey.isTuple(source, meta.keyColumns)) {
        return source[meta.keyColumns!.findIndex(column => Utils.equals(column.path, path))];
      }

      return source.length === meta.primaryKeys.length
        ? CompositeKey.getValue(source[idx], targetMeta, rest)
        : undefined;
    }

    // other conditions next to the key would get lost in the tuple
    if (
      Utils.isPlainObject(source) &&
      !Utils.getObjectQueryKeys(source).every(
        k => k === key || (idx !== -1 && meta.primaryKeys.includes(k as EntityKey)),
      )
    ) {
      return undefined;
    }

    if (Utils.isEntity(source) || Utils.isPlainObject(source)) {
      return CompositeKey.getValue((source as Dictionary)[key], targetMeta, rest);
    }

    // a simple PK can stand for the whole entity
    return idx === 0 && !meta.compositePK ? CompositeKey.getValue(source, targetMeta, rest) : undefined;
  }
}
