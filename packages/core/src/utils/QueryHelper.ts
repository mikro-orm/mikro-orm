import { CompiledQueryCache } from './CompiledQueryCache.js';
import { CompositeKey } from './CompositeKey.js';
import { Collection } from '../entity/Collection.js';
import { Reference } from '../entity/Reference.js';
import { DANGEROUS_PROPERTY_NAMES, Utils } from './Utils.js';
import type {
  Dictionary,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  EntityValue,
  FilterDef,
  FilterQuery,
} from '../typings.js';
import { ARRAY_OPERATORS, GroupOperator, JSON_KEY_OPERATORS, type QueryOrderMap, ReferenceKind } from '../enums.js';
import type { Platform } from '../platforms/Platform.js';
import type { MetadataStorage } from '../metadata/MetadataStorage.js';
import { JsonType } from '../types/JsonType.js';
import { helper } from '../entity/wrap.js';
import { isRaw, isSubquery, Raw } from './RawQueryFragment.js';
import { EncryptionError, MetadataError, ValidationError } from '../errors.js';
import { EncryptedType } from '../encryption/EncryptedType.js';
import type { FilterOptions } from '../drivers/IDatabaseDriver.js';

// operators accepting a collection, mapped to the ones comparing a list
const COLLECTION_OPERATORS: Dictionary<'$in' | '$nin'> = { $eq: '$in', $in: '$in', $ne: '$nin', $nin: '$nin' };
// PK-only conditions of these are inlined, so `{ $some: { id: collection } }` becomes `{ $some: collection }`
const QUANTIFIERS = ['$some', '$none', '$every'];

/** @internal */
export class QueryHelper {
  static readonly SUPPORTED_OPERATORS = ['>', '<', '<=', '>=', '!', '!='];

  /**
   * True when the property has multiple polymorph target types. Covers two structurally-equivalent
   * shapes routed through the same loading path:
   *   1. Union-target owner side — `Post.attachments: Collection<Image | Video>` (one owner, many
   *      target types, shared pivot with target-side discriminator).
   *   2. Merged inverse of Rails-style polymorphic M:N — `Tag.owners: Collection<Post | Video>`
   *      (many owner types pointing at one target, viewed from the target where "owners" looks
   *      like a union of multiple types).
   *
   * Both cases are loaded via `loadFromUnionTargetPolymorphicPivotTable`, which buckets pivot rows
   * by discriminator and hydrates each target class separately.
   */
  static isUnionTargetPolymorphic(prop: { polymorphic?: boolean; polymorphTargets?: readonly unknown[] }): boolean {
    return !!prop.polymorphic && (prop.polymorphTargets?.length ?? 0) > 1;
  }

  /**
   * Finds the discriminator value (key) for a given entity class in a discriminator map.
   * Walks up the prototype chain so TPT subclasses resolve to their root's key.
   */
  static findDiscriminatorValue<T>(discriminatorMap: Dictionary<T>, targetClass: T): string | undefined {
    const entries = Object.entries(discriminatorMap);
    let current = targetClass;

    while (current != null) {
      const hit = entries.find(([, cls]) => cls === current)?.[0];

      if (hit) {
        return hit;
      }

      current = Object.getPrototypeOf(current);
    }

    return undefined;
  }

  static processParams(params: unknown, props?: Dictionary<EntityProperty>, json?: boolean): any {
    if (typeof params === 'string' || typeof params === 'number') {
      return params;
    }

    if (Reference.isReference(params)) {
      params = params.unwrap();
    }

    if (Utils.isEntity(params)) {
      if (helper(params).__meta.compositePK) {
        return helper(params).__primaryKeys;
      }

      return helper(params).getPrimaryKey();
    }

    if (params === undefined) {
      return null;
    }

    if (Array.isArray(params)) {
      return (params as unknown[]).map(item => QueryHelper.processParams(item, props, json));
    }

    if (Utils.isPlainObject(params)) {
      return QueryHelper.processObjectParams(params, props, json);
    }

    return params;
  }

  /**
   * @internal The data as sent to the driver: a composite FK referencing other target columns than its PK
   * (`prop.referencedProps`) gets their values from the target, which is the relation value in `source` (the entity
   * being written, or the data it was created from), or is looked up via `getTarget` when `data` holds a bare PK.
   */
  static withReferencedValues<T extends object, D extends Dictionary>(
    meta: EntityMetadata<T>,
    data: D,
    source: Dictionary | undefined,
    platform: Platform,
    getTarget?: (prop: EntityProperty<T>, pk: unknown) => object | undefined,
  ): D {
    for (const prop of meta.relations) {
      const value = data[prop.name] as unknown;

      // a ready tuple is the FK value already
      if (
        !prop.referencedProps ||
        value == null ||
        isRaw(value) ||
        (Array.isArray(value) && value.length === prop.fieldNames.length)
      ) {
        continue;
      }

      let target = Reference.unwrapReference(value as object) as Dictionary | undefined;

      if (!Utils.isEntity(target) && !Utils.isPlainObject(target)) {
        const candidate = Reference.unwrapReference(source?.[prop.name]) as Dictionary | undefined;
        // the data created from the source may have changed since (e.g. in a hook), then the PK decides
        const current =
          Utils.isEntity(candidate) &&
          (Utils.isEntity(source) || Utils.equals(QueryHelper.processParams(candidate), value));
        target = current ? candidate : (getTarget?.(prop, value) as Dictionary | undefined);
      }

      const tuple = prop.referencedProps.map((referencedProp, idx) => {
        let val = Reference.unwrapReference(target?.[referencedProp.name]) as unknown;
        val = Utils.isScalarReference(val) ? val.unwrap() : val;
        val = Utils.isEntity(val) ? helper(val).getPrimaryKey(true) : val;

        if (val === undefined) {
          // without the target, name the first value its PK does not give
          const missing = target ? referencedProp : prop.referencedProps!.find(p => !p.primary)!;
          throw new ValidationError(
            `Cannot set ${meta.className}.${prop.name} to a reference of ${prop.targetMeta!.className} without the value of ${prop.targetMeta!.className}.${missing.name}, load it first`,
          );
        }

        if (referencedProp.customType && val != null) {
          val = referencedProp.customType.convertToDatabaseValue(val, platform, { mode: 'serialization' });
        }

        // a relation holding a composite PK yields a nested array, one entry per column
        return Utils.flatten([val] as unknown[][], true)[
          referencedProp.fieldNames.indexOf(prop.referencedColumnNames[idx])
        ];
      });

      data = { ...data, [prop.name]: tuple };
    }

    return data;
  }

  /** With `props` (when processing data, not a condition), `undefined` keys inside JSON values are omitted instead of turned to `null`. */
  static processObjectParams<T extends Dictionary>(
    params: T = {} as T,
    props?: Dictionary<EntityProperty>,
    json?: boolean,
  ): T {
    const ret = (Array.isArray(params) ? [...params] : { ...params }) as T;
    Utils.getObjectQueryKeys(params).forEach(k => {
      const value = params[k as keyof T];

      if (json && value === undefined) {
        delete ret[k as keyof T];
        return;
      }

      const prop = props?.[k as string];
      const nested = json || prop?.object || (prop?.kind === ReferenceKind.SCALAR && !!prop.customType);
      ret[k as keyof T] = QueryHelper.processParams(value, prop?.embeddedProps, nested);
    });

    return ret;
  }

  /**
   * converts `{ account: { $or: [ [Object], [Object] ] } }`
   * to `{ $or: [ { account: [Object] }, { account: [Object] } ] }`
   */
  static liftGroupOperators<T extends object>(
    where: Dictionary,
    meta: EntityMetadata<T>,
    metadata: MetadataStorage,
    key?: string,
  ): string | undefined {
    if (!Utils.isPlainObject(where)) {
      return undefined;
    }

    const keys = Object.keys(where);
    const groupOperator = keys.find(k => {
      return (
        // sole-key only: caller drops the parent, so siblings would be silently lost
        keys.length === 1 &&
        k in GroupOperator &&
        Array.isArray(where[k]) &&
        where[k].every(cond => {
          return (
            Utils.isPlainObject(cond) &&
            Object.keys(cond).every(k2 => {
              if (Utils.isOperator(k2, false)) {
                if (k2 === '$not') {
                  return Object.keys(cond[k2]).every(k3 => meta.primaryKeys.includes(k3 as EntityKey<T>));
                }

                /* v8 ignore next */
                return true;
              }

              return meta.primaryKeys.includes(k2 as EntityKey<T>);
            })
          );
        })
      );
    });

    if (groupOperator) {
      return groupOperator;
    }

    for (const k of keys) {
      const value = where[k];
      const prop = meta.properties[k as EntityKey<T>];

      if (!prop || (prop.kind !== ReferenceKind.MANY_TO_ONE && prop.kind !== ReferenceKind.ONE_TO_ONE)) {
        continue;
      }

      const op = this.liftGroupOperators(value, prop.targetMeta!, metadata, k);

      if (op) {
        delete where[k];
        const group = value[op].map((v: any) => {
          return { [k]: v };
        });

        if (op in where) {
          // Sibling groups are conjunctive, even when both use `$or`.
          where.$and ??= [];
          where.$and.push({ [op]: group });
        } else {
          where[op] = group;
        }
      }
    }

    return undefined;
  }

  static inlinePrimaryKeyObjects<T extends object>(
    where: Dictionary,
    meta: EntityMetadata<T>,
    metadata: MetadataStorage,
    key?: string,
  ): boolean {
    if (Array.isArray(where)) {
      where.forEach((item, i) => {
        if (
          typeof item === 'object' &&
          !Utils.isEntity(item, true) &&
          this.inlinePrimaryKeyObjects(item, meta, metadata, key)
        ) {
          where[i] = Utils.getPrimaryKeyValues(item, meta, true);
        }
      });

      return false;
    }

    if (!Utils.isPlainObject(where) || (key && meta.properties[key as EntityKey<T>]?.customType instanceof JsonType)) {
      return false;
    }

    // composite keys are handled by `CompositeKey.normalizeCondition()`
    if (!meta.compositePK && meta.primaryKeys[0] in where && Utils.getObjectKeysSize(where) === 1) {
      return (
        !!key &&
        !GroupOperator[key as keyof typeof GroupOperator] &&
        key !== '$not' &&
        Object.keys(where).every(
          k =>
            !Utils.isPlainObject(where[k]) ||
            Object.keys(where[k]).every(v => {
              if (Utils.isOperator(v, false)) {
                return true;
              }

              if (
                meta.properties[k as EntityKey<T>].primary &&
                [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(meta.properties[k as EntityKey<T>].kind)
              ) {
                return this.inlinePrimaryKeyObjects(
                  where[k],
                  meta.properties[k as EntityKey<T>].targetMeta!,
                  metadata,
                  v,
                );
              }

              /* v8 ignore next */
              return true;
            }),
        )
      );
    }

    Object.keys(where).forEach(k => {
      const prop = meta.properties[QueryHelper.splitPolymorphicKey(k)[0] as EntityKey<T>];

      if (!prop?.polymorphic && (where[k] === null || typeof where[k] !== 'object')) {
        return;
      }

      const meta2 = metadata.find(QueryHelper.findTargetMeta(prop, k)?.class as any) || meta;

      if (prop?.polymorphic) {
        where[k] = this.inlinePolymorphicPrimaryKeys(where[k], meta2, prop);
      }

      if (this.inlinePrimaryKeyObjects(where[k], meta2, metadata, k)) {
        // Skip the PK collapse when an owning M:1/1:1 relation's FK column count does not match
        // the target's PK column count (e.g. FK references target PK + an extra unique column).
        // The criteria layer would otherwise emit a malformed predicate such as
        // `(joinCol1, joinCol2) = scalar`. Limited to owning relations — `joinColumns` on the
        // inverse side (1:m) describes the owning entity's FK columns, not the LHS tuple.
        // Polymorphic relations are skipped too, a scalar would be compared to the discriminator column.
        if (
          prop?.owner &&
          [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
          (prop.polymorphic || prop.joinColumns.length !== meta2.primaryKeys.length)
        ) {
          return;
        }

        where[k] = Utils.getPrimaryKeyValues(where[k], meta2, true);
      }
    });

    return false;
  }

  /**
   * A bare value on a polymorphic relation would be compared to the discriminator column, so PK values are turned
   * into a PK condition instead, e.g. `1` becomes `{ id: 1 }` and `[{ id: 1 }, { id: 2 }]` becomes `{ id: { $in: [1, 2] } }`.
   * Null checks and `[type, id]` tuples keep their meaning.
   */
  private static inlinePolymorphicPrimaryKeys(value: unknown, meta: EntityMetadata, prop: EntityProperty): unknown {
    const pk = meta.primaryKeys[0];
    const isScalar = (v: unknown) =>
      v != null && !Array.isArray(v) && !Collection.isCollection(v) && Utils.isPrimaryKey(v);
    const isPrimaryKeyObject = (v: unknown): v is Dictionary =>
      Utils.isPlainObject(v) && Utils.getObjectKeysSize(v) === 1 && pk in v;
    // lists of plain values are how `[type, id]` tuples get normalized (`{ $in: [type, id] }`), so only PK objects are inlined
    const isList = (v: unknown): v is Dictionary[] => Array.isArray(v) && v.length > 0 && v.every(isPrimaryKeyObject);
    let cond: unknown;

    if (isScalar(value)) {
      cond = value;
    } else if (isList(value)) {
      cond = { $in: value.map(v => v[pk]) };
    } else if (
      Utils.isPlainObject(value) &&
      Utils.hasObjectKeys(value) &&
      Object.entries(value).every(
        ([op, v]) => Utils.isOperator(op) && !(op in GroupOperator) && op !== '$not' && (isScalar(v) || isList(v)),
      )
    ) {
      cond = Object.fromEntries(Object.entries(value).map(([op, v]) => [op, isList(v) ? v.map(i => i[pk]) : v]));
    } else {
      return value;
    }

    if (meta.compositePK) {
      throw new ValidationError(
        `Polymorphic relation ${prop.name} targets entities with a composite primary key, use PK objects or entity references in the condition instead.`,
      );
    }

    return { [pk]: cond };
  }

  /** Copies the plain object and array structure of the condition, keeping the leaf values (e.g. entities) by reference. */
  private static cloneWhere<T>(where: T): T {
    if (Array.isArray(where)) {
      // the check for entities is cheaper than the one for plain objects
      return where.map(item =>
        typeof item !== 'object' || Utils.isEntity(item, true) ? item : QueryHelper.cloneWhere(item),
      ) as T;
    }

    if (!Utils.isPlainObject<Dictionary>(where)) {
      return where;
    }

    const ret: Dictionary = {};

    for (const key of Utils.getObjectQueryKeys(where) as string[]) {
      const value = where[key];
      ret[key] = typeof value === 'object' ? QueryHelper.cloneWhere(value) : value;
    }

    return ret as T;
  }

  static processWhere<T extends object>(options: ProcessWhereOptions<T>): FilterQuery<T> {
    // eslint-disable-next-line prefer-const
    let { where, entityName, metadata, platform, aliased = true, convertCustomTypes = true, root = true } = options;
    const meta = metadata.find<T>(entityName);

    // the condition is normalized in place, so work on a copy to keep the one the caller passed in intact
    if (root && !options.cloned) {
      where = QueryHelper.cloneWhere(where);
    }

    // inline PK-only objects in M:N queries, so we don't join the target entity when not needed
    if (meta && root) {
      QueryHelper.liftGroupOperators(where as Dictionary, meta, metadata);
      QueryHelper.inlinePrimaryKeyObjects(where as Dictionary, meta, metadata);
    }

    if (meta && root && options.type !== 'orderBy') {
      where = CompositeKey.normalizeCondition(where, meta) as FilterQuery<T>;
    }

    if (platform.getConfig().get('ignoreUndefinedInQuery') && where && typeof where === 'object') {
      Utils.dropUndefinedProperties(where);
    }

    where = QueryHelper.processParams(where) ?? {};

    /* v8 ignore next */
    if (!root && Utils.isPrimaryKey<T>(where)) {
      return where;
    }

    if (meta && (Utils.isPrimaryKey(where, meta.compositePK) || Collection.isCollection(where))) {
      where = { [Utils.getPrimaryKeyHash(meta.primaryKeys)]: where } as FilterQuery<T>;
    }

    if (Array.isArray(where) && root) {
      const rootPrimaryKey = meta ? Utils.getPrimaryKeyHash(meta.primaryKeys) : Utils.className(entityName);
      let cond = { [rootPrimaryKey]: { $in: where } } as FilterQuery<T>;

      // @ts-ignore
      // detect tuple comparison, use `$or` in case the number of constituents don't match
      if (
        meta &&
        !where.every(
          c =>
            Utils.isPrimaryKey(c as unknown) ||
            (Array.isArray(c) && c.length === meta.primaryKeys.length && c.every(i => Utils.isPrimaryKey(i))),
        )
      ) {
        cond = { $or: where } as FilterQuery<T>;
      }

      return QueryHelper.processWhere({ ...options, where: cond, root: false });
    }

    if (!Utils.isPlainObject(where)) {
      return where;
    }

    if (meta && options.type !== 'orderBy') {
      where = QueryHelper.processCollections(meta, where, options) as FilterQuery<T>;
    }

    if (meta) {
      where = (
        options.type === 'orderBy'
          ? QueryHelper.splitPolymorphicOrderBy(meta, where)
          : QueryHelper.splitPolymorphicConditions(meta, where)
      ) as FilterQuery<T>;
    }

    const plaintextConditions: Dictionary[] = [];
    const ret = Utils.getObjectQueryKeys(where).reduce((o, key) => {
      let value = where[key as keyof typeof where] as unknown as FilterQuery<T>;
      const customExpression = Raw.isKnownFragmentSymbol(key);

      if (Array.isArray(value) && value.length === 0 && customExpression) {
        o[key as unknown as string] = value;
        return o;
      }

      if (key in GroupOperator) {
        o[key as string] = (value as unknown[]).map((sub: any) =>
          QueryHelper.processWhere<T>({ ...options, where: sub, root, cloned: true }),
        );
        return o;
      }

      // wrap top level operators (except platform allowed operators) with PK
      if (Utils.isOperator(key) && root && meta && !platform.isAllowedTopLevelOperator(key as string)) {
        const rootPrimaryKey = Utils.getPrimaryKeyHash(meta.primaryKeys);
        const cond = { [rootPrimaryKey]: { [key]: value } } as FilterQuery<T>;
        return Object.assign(o, QueryHelper.processWhere<T>({ ...options, where: cond, root: false }));
      }

      const prop = customExpression ? null : this.findProperty(key, options);
      const primaryKey = !prop && !!meta?.compositePK && key === Utils.getPrimaryKeyHash(meta.primaryKeys);
      const keyColumns = primaryKey ? meta.keyColumns : prop?.polymorphic ? undefined : prop?.keyColumns;
      const composite = (prop?.joinColumns?.length ?? 0) > 1;

      if (prop?.customType instanceof EncryptedType && options.type === 'orderBy') {
        throw new EncryptionError(`Cannot order by encrypted property ${meta?.className}.${prop.name}`);
      }

      // done regardless of `convertCustomTypes`, the condition never holds a database value of an encrypted property
      if (
        prop?.customType instanceof EncryptedType &&
        !QueryHelper.isRawCondition(value) &&
        !QueryHelper.isNullCondition(value)
      ) {
        const path = `${meta?.className}.${prop.name}`;
        const name = key as string;
        const split = QueryHelper.splitNullItems(name, value);

        if (split) {
          plaintextConditions.push(
            QueryHelper.processWhere({ ...options, where: split as FilterQuery<T>, root: false }),
          );
          return o;
        }

        // the ciphertext is random, the value can be matched only via its blind index
        const alias = name.substring(0, name.length - prop.name.length);
        const target = prop.blindIndex ? alias + prop.blindIndex : name;
        // in an embeddable, the property of its owner is the one that knows the column the value is bound to
        const owned = QueryHelper.findOwnedProperty(prop, options.embeddedProps);
        const cond = QueryHelper.processEncryptedCondition(owned, value, path);
        const plaintext = QueryHelper.getPlaintextCondition(owned, value, platform, name, target);

        if (plaintext) {
          plaintextConditions.push({ $or: [{ $and: [{ [target]: cond }, { [target]: { $ne: null } }] }, plaintext] });
        } else {
          o[target] = cond;
        }

        return o;
      }

      if (prop?.customType && convertCustomTypes && !isRaw(value)) {
        value = QueryHelper.processCustomType<T>(prop, value, platform, undefined, true);
      } else if (keyColumns?.some(column => column.prop.customType) && convertCustomTypes) {
        value = CompositeKey.mapCustomTypes(value, keyColumns, (val, prop) =>
          QueryHelper.processCustomType(prop, val as FilterQuery<T>, platform, undefined, true),
        ) as typeof value;
      }

      // oxfmt-ignore
      const isJsonProperty = prop?.customType instanceof JsonType && !isRaw(value) && (Utils.isPlainObject(value) ? !['$eq', '$elemMatch'].includes(Object.keys(value)[0]) : !Array.isArray(value));

      if (isJsonProperty && prop?.kind !== ReferenceKind.EMBEDDED) {
        // an explicit alias prefix (e.g. `a.meta`) has to survive, otherwise the condition falls back to the root alias
        const explicitAlias = (key as string).includes('.')
          ? (key as string).split('.').slice(0, -1).join('.')
          : undefined;

        return this.processJsonCondition<T>(
          o as FilterQuery<T>,
          value as EntityValue<T>,
          [prop.fieldNames[0]] as EntityKey<T>[],
          platform,
          aliased && explicitAlias != null ? explicitAlias : aliased,
        );
      }

      // oxfmt-ignore
      if (Array.isArray(value) && !Utils.isOperator(key) && !QueryHelper.isSupportedOperator(key as string) && !(customExpression && Raw.getKnownFragment(key)!.params.length > 0) && options.type !== 'orderBy') {
        // comparing single composite key - use $eq instead of $in
        const tuple = (composite || !!keyColumns) && !value.every(v => Array.isArray(v));
        o[key as string] = composite && tuple ? { $eq: value } : { $in: tuple ? [value] : value };

        return o;
      }

      // `$all` items are matched like separate `$some` payloads, so they need the same processing
      if ((key as string) === '$all' && Array.isArray(value)) {
        o[key as string] = value.map(item =>
          Utils.isPlainObject(item)
            ? QueryHelper.processWhere({ ...options, where: item, entityName, root: false })
            : item,
        );

        return o;
      }

      if (Utils.isPlainObject(value)) {
        const targetMeta = customExpression ? undefined : QueryHelper.findTargetMeta(prop, key as string);
        o[key as string] = QueryHelper.processWhere({
          ...options,
          where: value,
          entityName: targetMeta?.class ?? entityName,
          embeddedProps: targetMeta
            ? QueryHelper.findOwnedProperty(prop!, options.embeddedProps).embeddedProps
            : options.embeddedProps,
          root: false,
          negated: options.negated || ['$not', '$none', '$every'].includes(key as string),
        });
      } else {
        o[key as string] = value;
      }

      return o;
    }, {} as Dictionary);

    if (plaintextConditions.length > 0) {
      ret.$and = [...(ret.$and ?? []), ...plaintextConditions];
    }

    return ret as FilterQuery<T>;
  }

  /** Replaces collections used as values with a condition matching their items, without loading them. */
  private static processCollections<T extends object>(
    meta: EntityMetadata<T>,
    payload: Dictionary,
    options: ProcessWhereOptions<T>,
  ): Dictionary {
    let ret = payload;

    for (const key of Object.keys(payload)) {
      const value = payload[key];
      const plain = Collection.isCollection(value);
      const rootOperator = plain && options.root !== false && key in COLLECTION_OPERATORS;
      const conds: Dictionary = rootOperator ? { [key]: value } : plain ? { $in: value } : value;
      const nested = Array.isArray(value) && (value.find(item => Collection.isCollection(item)) as Collection<any>);

      if (nested) {
        throw ValidationError.invalidCollectionCondition(nested, `${meta.className}.${key}`);
      }

      if (!plain && (!Utils.isPlainObject(value) || Utils.isOperator(key))) {
        continue;
      }

      const prop = meta.properties[key as EntityKey<T>];

      // the collection knows its type, so the discriminator has to match too, not just the FK
      if (prop?.polymorphTargets && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
        const items = plain ? value : Object.values(value)[0];
        const target =
          (plain || Utils.getObjectKeysSize(value) === 1) &&
          Collection.isCollection(items) &&
          prop.polymorphTargets.find(t => t.root.class === items.property.targetMeta?.root.class);

        if (target && (plain || target.primaryKeys[0] in value || target.serializedPrimaryKey! in value)) {
          ret = { ...ret, [`${key}[${target.className}]`]: { [Utils.getPrimaryKeyHash(target.primaryKeys)]: items } };
          delete ret[key];
          continue;
        }
      }

      const operators = Object.keys(conds).filter(op => Utils.isOperator(op) && Collection.isCollection(conds[op]));

      if (operators.length === 0) {
        continue;
      }

      const field = rootOperator ? Utils.getPrimaryKeyHash(meta.primaryKeys) : key;
      const rest = Object.fromEntries(Object.entries(conds).filter(([op]) => !operators.includes(op)));
      const extra: Dictionary[] = [];
      ret = { ...ret };
      delete ret[key];

      for (const operator of operators) {
        const quantifier = QUANTIFIERS.includes(operator);
        const op = quantifier ? operator : COLLECTION_OPERATORS[operator];
        const { values, cond } = QueryHelper.createCollectionCondition(
          meta,
          field,
          quantifier ? '$in' : operator,
          conds[operator],
          options,
        );

        if (quantifier) {
          rest[op] = { $in: values };
        } else if (cond || op in rest) {
          extra.push(cond ?? { [field]: { [op]: values } });
        } else {
          rest[op] = values;
        }
      }

      if (Utils.hasObjectKeys(rest)) {
        extra.unshift({ [field]: rest });
      }

      for (const cond of extra) {
        if (Object.keys(cond).some(k => k in ret)) {
          ret.$and = [...(ret.$and ?? []), cond];
        } else {
          Object.assign(ret, cond);
        }
      }
    }

    return ret;
  }

  /** Returns either the `values` to compare the property with (a list or a sub-query), or a condition replacing it. */
  private static createCollectionCondition<T extends object>(
    meta: EntityMetadata<T>,
    key: string,
    operator: string,
    collection: Collection<any>,
    options: ProcessWhereOptions<T>,
  ): { values?: unknown; cond?: Dictionary } {
    const { property: relation, owner } = collection;
    const op = COLLECTION_OPERATORS[operator];
    const composite = key === Utils.getPrimaryKeyHash(meta.primaryKeys) && meta.compositePK;
    const prop = composite ? undefined : QueryHelper.findProperty(key, options);
    const aliased = key.includes('.');
    const keyMeta =
      aliased && prop ? options.metadata.find(options.aliasMap![key.slice(0, key.lastIndexOf('.'))]) : meta;
    const primary =
      composite ||
      (!!prop &&
        !prop.targetMeta &&
        !keyMeta!.compositePK &&
        (prop.primary || prop.name === keyMeta!.serializedPrimaryKey));
    const target = primary ? keyMeta! : prop?.targetMeta;

    if (
      !op ||
      !target ||
      !(relation.polymorphTargets ?? [relation.targetMeta!]).some(t => t.root.class === target.root.class) ||
      // the values would need the discriminator too
      (!primary && prop!.polymorphTargets) ||
      (prop?.referencedProps && !prop.targetKey)
    ) {
      throw ValidationError.invalidCollectionCondition(collection, `${meta.className}.${key}`, operator);
    }

    if (collection.isInitialized() && !collection.isDirty()) {
      const values = QueryHelper.getCollectionValues(collection.getItems(), target, prop);

      if (values) {
        return { values };
      }
    }

    if (!helper(owner).hasPrimaryKey()) {
      throw ValidationError.collectionWithoutOwnerPK(collection);
    }

    const ownerKey = relation.mappedBy && relation.targetMeta!.properties[relation.mappedBy].targetKey;

    // nothing can reference the owner, while comparing the FK with `null` would match rows without it
    if (ownerKey && helper(owner).getTargetKeyValue(ownerKey) == null) {
      return { values: [] };
    }

    // the FK is on the queried entity (or in its array of references), so the owner is all that is needed
    const direct =
      primary &&
      !aliased &&
      !!relation.mappedBy &&
      (target.class === relation.targetMeta!.class || target.class.prototype instanceof relation.targetMeta!.class);
    // `not (fk = ?)` skips rows without the FK, unlike a sub-query of primary keys
    const simple =
      direct && relation.kind === ReferenceKind.ONE_TO_MANY && op === '$in' && !options.negated && !relation.where;
    const values = simple
      ? undefined
      : options.platform
          .getConfig()
          .getDriver()
          .createCollectionQuery?.(collection, target, prop?.targetKey, options.aliased === false);

    if (values) {
      return { values };
    }

    if (direct) {
      const cond = collection.createOwnerCondition();

      if (op === '$in') {
        return { cond };
      }

      if (!relation.where && !relation.targetMeta!.properties[relation.mappedBy].polymorphic) {
        return { cond: { [relation.mappedBy]: { $ne: cond[relation.mappedBy] } } };
      }
    }

    // `asQuery()` gives a detached collection, the actual one knows the references even when narrowed
    const source = owner[relation.name as keyof typeof owner] as Collection<any> | undefined;
    const detached = source !== collection;
    const snapshot = detached ? source?.getReferences() : !collection.isPartial() && collection.getSnapshot();
    const known =
      relation.owner && source?.isInitialized() && snapshot && QueryHelper.getCollectionValues(snapshot, target, prop);

    if (!known) {
      const solution = relation.owner && !prop?.targetKey ? 'reload its owner via `em.refresh()` first' : undefined;
      throw ValidationError.collectionNotLoaded(
        collection,
        detached ? (solution ?? 'load all of them and use it without `asQuery()`') : undefined,
      );
    }

    return { values: known };
  }

  /** Returns the values of the items to compare with given property (or a PK), or `undefined` when some are not known. */
  private static getCollectionValues(
    items: object[],
    target: EntityMetadata,
    prop: EntityProperty | undefined,
  ): unknown[] | undefined {
    const values = items
      // collections with multiple targets can hold entities of other types
      .filter(item => helper(item).__meta.root.class === target.root.class)
      .map(item => {
        if (target.compositePK) {
          const columns = prop?.keyColumns ?? target.keyColumns;
          return columns ? CompositeKey.fromEntity(item, target, columns) : helper(item).__primaryKeys;
        }

        return helper(item).getTargetKeyValue(prop?.targetKey);
      });

    return values.some(value => value == null) ? undefined : values;
  }

  /** @internal Splits a polymorphic target key like `imageable[Article]` into the property and target class names. */
  static splitPolymorphicKey(key: string): [string, string?] {
    if (!key.endsWith(']')) {
      return [key];
    }

    const match = /^(\w+)\[([\w,]+)]$/.exec(key);
    return match ? [match[1], match[2]] : [key];
  }

  /** @internal Resolves the targets of a polymorphic target key like `imageable[Article]` or `imageable[Product,Article]`. */
  static findTargetMetas(prop: EntityProperty | null | undefined, key: string): EntityMetadata[] {
    const [, targetNames] = QueryHelper.splitPolymorphicKey(key);
    const targets = targetNames?.split(',').map(name => prop?.polymorphTargets?.find(t => t.className === name));
    return targets?.every(Boolean) ? (targets as EntityMetadata[]) : [];
  }

  /** @internal Resolves the target entity of a condition key, including polymorphic target keys like `imageable[Article]`. */
  static findTargetMeta(prop: EntityProperty | null | undefined, key: string): EntityMetadata | undefined {
    return key.endsWith(']') && QueryHelper.splitPolymorphicKey(key)[1]
      ? QueryHelper.findTargetMetas(prop, key)[0]
      : prop?.targetMeta;
  }

  /**
   * Routes conditions on polymorphic to-one relations to the targets that define all the queried properties,
   * e.g. `{ imageable: { title } }` becomes `{ 'imageable[Article]': { title } }`, or an `$or` of such keys
   * when more targets match. The first target alone keeps the regular relation join.
   */
  private static splitPolymorphicConditions(meta: EntityMetadata, payload: Dictionary): Dictionary {
    let ret = payload;

    for (const key of Object.keys(payload)) {
      const prop = meta.properties[key as EntityKey];
      const value = payload[key];

      if (
        !prop?.polymorphTargets ||
        ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) ||
        !Utils.isPlainObject(value)
      ) {
        continue;
      }

      const keys = this.collectConditionKeys(value);
      const targets = prop.polymorphTargets.filter(target => keys.every(k => k in target.properties));
      const primaryKeys = keys.every(k => targets.every(target => target.primaryKeys.includes(k)));

      // PK conditions compare the FK columns without checking the type, so only when every target defines them
      if (
        keys.length === 0 ||
        targets.length === 0 ||
        (primaryKeys && targets.length === prop.polymorphTargets.length) ||
        (!primaryKeys && targets.length === 1 && targets[0] === prop.targetMeta)
      ) {
        continue;
      }

      const branches = targets.map(target => ({ [`${key}[${target.className}]`]: value }));
      ret = { ...ret };
      delete ret[key];

      if (branches.length === 1) {
        Object.assign(ret, branches[0]);
      } else {
        ret.$and = [...(ret.$and ?? []), { $or: branches }];
      }
    }

    return ret;
  }

  /**
   * Routes ordering by properties of polymorphic to-one relations to the targets that define them, e.g.
   * `{ imageable: { name: 'asc' } }` becomes `{ 'imageable[Product,Article]': { name: 'asc' } }`, ordered by
   * the first non-null value. Nested relations and formulas are ordered via the first target defining them.
   */
  private static splitPolymorphicOrderBy(meta: EntityMetadata, orderBy: Dictionary): Dictionary {
    if (!Object.keys(orderBy).some(key => meta.properties[key as EntityKey]?.polymorphTargets)) {
      return orderBy;
    }

    const ret: Dictionary = {};

    for (const key of Utils.getObjectQueryKeys(orderBy) as string[]) {
      const prop = meta.properties[key as EntityKey];
      const value = orderBy[key];

      if (
        !prop?.polymorphTargets ||
        ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) ||
        !Utils.isPlainObject(value)
      ) {
        ret[key] = value;
        continue;
      }

      for (const field of Utils.getObjectQueryKeys(value) as string[]) {
        const found: EntityMetadata[] = prop.polymorphTargets.filter(target => field in target.properties);
        const sharedPK: boolean =
          found.length === prop.polymorphTargets.length && found.every(target => target.primaryKeys.includes(field));
        const single = Utils.isPlainObject(value[field]) || found.some(target => target.properties[field].formula);
        const targets = found.length === 0 ? [prop.targetMeta!] : single ? [found[0]] : found;
        // shared PKs are ordered by the FK column without a join
        const targetKey = sharedPK ? key : `${key}[${targets.map(target => target.className).join(',')}]`;
        ret[targetKey] = { ...ret[targetKey], [field]: value[field] };
      }
    }

    return ret;
  }

  /** Property names used in a condition, including those nested in group operators. */
  private static collectConditionKeys(payload: Dictionary): string[] {
    return Object.keys(payload).flatMap(k => {
      if (k in GroupOperator || k === '$not') {
        return Utils.asArray(payload[k]).flatMap(item =>
          Utils.isPlainObject(item) ? this.collectConditionKeys(item) : [],
        );
      }

      return Utils.isOperator(k) ? [] : [k];
    });
  }

  static getActiveFilters<T>(
    meta: EntityMetadata<T>,
    options: FilterOptions | undefined,
    filters: Dictionary<FilterDef>,
  ): FilterDef[] {
    if (options === false) {
      return [];
    }

    const opts: Dictionary<boolean | Dictionary> = {};

    if (Array.isArray(options)) {
      options.forEach(filter => (opts[filter] = true));
    } else if (Utils.isPlainObject(options)) {
      Object.keys(options).forEach(filter => {
        if (!DANGEROUS_PROPERTY_NAMES.includes(filter)) {
          opts[filter] = options[filter];
        }
      });
    }

    return Object.keys(filters)
      .filter(f => QueryHelper.isFilterActive(meta, f, filters[f], opts))
      .map(f => {
        filters[f].name = f;
        return filters[f];
      });
  }

  /** @internal Sentinel wrapping for arguments accessed while statically resolving an `rls` filter condition. */
  static readonly RLS_SENTINEL_PREFIX = '__mikro_rls_arg__';

  /** @internal */
  static readonly RLS_SENTINEL_SUFFIX = '__';

  /**
   * Resolves an `rls` filter's condition to a static `FilterQuery`. Function conditions are called with a proxy `args`
   * that yields a unique sentinel per accessed argument, real `type`/`entityName` strings (validated to not affect the
   * result), and a poison proxy or `undefined` for the remaining runtime-only parameters.
   *
   * @internal
   */
  static resolveRlsFilterCond(filter: FilterDef, accessed: Set<string>, entityName?: string): Dictionary {
    if (!(filter.cond instanceof Function)) {
      return filter.cond as Dictionary;
    }

    const args = new Proxy({} as Dictionary, {
      get: (_target, prop) => {
        if (typeof prop === 'symbol') {
          // e.g. coercing `args` itself in a template literal triggers a `Symbol.toPrimitive` lookup
          throw MetadataError.rlsFilterUnsupportedCond(filter.name);
        }

        accessed.add(prop);
        return `${this.RLS_SENTINEL_PREFIX}${prop}${this.RLS_SENTINEL_SUFFIX}`;
      },
    });
    const poison = new Proxy({} as Dictionary, {
      get: () => {
        throw MetadataError.rlsFilterDependsOnRuntimeState(filter.name);
      },
    });
    // property access on the poison proxies throws, but equality/truthiness checks (`type === 'read'`,
    // `entityName === 'X'`, `options ? a : b`) cannot be trapped — vary all three across the evaluations and require
    // identical results, so a command-, entity-, or options-dependent condition cannot silently compile one branch.
    // `entityName` uses the real class name (plus two derived-distinct variants) so an `=== '<name>'` check diverges;
    // `options` alternates the poison proxy and `undefined` so a truthiness check flips. `em` stays poison throughout.
    const name = entityName ?? `${this.RLS_SENTINEL_PREFIX}entity${this.RLS_SENTINEL_SUFFIX}`;
    const evaluate = (type: string, entity: string, options: Dictionary | undefined) => {
      let result: unknown;

      try {
        result = (filter.cond as (...params: any[]) => unknown)(args, type, poison, options, entity);
      } catch (e) {
        // a raw TypeError from touching the `undefined` options/em must fail closed like the poison proxy does,
        // but the descriptive MetadataErrors thrown above are already correct — let them surface unchanged
        if (e instanceof MetadataError) {
          throw e;
        }

        throw MetadataError.rlsFilterDependsOnRuntimeState(filter.name);
      }

      if (result instanceof Promise) {
        throw MetadataError.rlsFilterDependsOnRuntimeState(filter.name);
      }

      return result as Dictionary;
    };
    const read = evaluate('read', name, poison);
    const update = evaluate('update', `${name}\0a`, undefined);
    const del = evaluate('delete', `${name}\0b`, poison);

    if (JSON.stringify(read) !== JSON.stringify(update) || JSON.stringify(read) !== JSON.stringify(del)) {
      throw MetadataError.rlsFilterDependsOnRuntimeState(filter.name);
    }

    return read;
  }

  static mergePropertyFilters(
    propFilters: FilterOptions | undefined,
    options: FilterOptions | undefined,
  ): FilterOptions | undefined {
    if (!options || !propFilters || options === true || propFilters === true) {
      return options ?? propFilters;
    }

    if (Array.isArray(propFilters)) {
      propFilters = propFilters.reduce((o, item) => {
        o[item] = true;
        return o;
      }, {} as Dictionary);
    }

    if (Array.isArray(options)) {
      options = options.reduce((o, item) => {
        o[item] = true;
        return o;
      }, {} as Dictionary);
    }

    return Utils.mergeConfig({}, propFilters, options);
  }

  static isFilterActive<T>(
    meta: EntityMetadata<T>,
    filterName: string,
    filter: FilterDef,
    options: Dictionary<boolean | Dictionary>,
  ): boolean {
    if (filter.entity && !Utils.asArray(filter.entity).some(e => Utils.matchesEntity(e, meta))) {
      return false;
    }

    if (options[filterName] === false) {
      return false;
    }

    return filter.default || filterName in options;
  }

  /**
   * Raw data carry only the value of an encrypted property, its blind index is computed from the same value.
   * @internal
   */
  static inlineBlindIndexes(data: Dictionary, properties: Record<string, EntityProperty>): void {
    for (const k of Object.keys(data)) {
      const prop = properties[k];

      if (!prop?.blindIndex || data[k] === undefined || isRaw(data[k])) {
        continue;
      }

      // embedded properties are keyed by their name in the embeddable
      const key = properties[prop.blindIndex]
        ? prop.blindIndex
        : Object.keys(properties).find(key => properties[key].name === prop.blindIndex);

      if (key && data[key] === undefined) {
        data[key] = (prop.customType as EncryptedType).blindIndexFor(undefined, data[k]);
      }
    }
  }

  /** A `null` in a list is matched via the column itself, the same as when it is compared on its own. */
  private static splitNullItems(name: string, cond: unknown): Dictionary | undefined {
    const op = Utils.isPlainObject(cond) && Object.keys(cond).length === 1 ? Object.keys(cond)[0] : '$in';
    const list = Utils.isPlainObject(cond) ? cond[op] : cond;

    if (!Array.isArray(list) || !['$in', '$nin'].includes(op) || !list.some(item => item == null)) {
      return undefined;
    }

    const rest = list.filter(item => item != null);
    const conds = [
      { [name]: op === '$in' ? null : { $ne: null } },
      ...(rest.length > 0 ? [{ [name]: { [op]: rest } }] : []),
    ];

    return { [op === '$in' ? '$or' : '$and']: conds };
  }

  /** Whether a value is set can be told from the column itself, a row that is not encrypted yet has no blind index. */
  private static isNullCondition(cond: unknown): boolean {
    if (!Utils.isPlainObject(cond)) {
      return cond == null;
    }

    const keys = Object.keys(cond);

    return (
      keys.length > 0 && keys.every(key => key === '$exists' || (['$eq', '$ne'].includes(key) && cond[key] == null))
    );
  }

  /** A condition holding only raw fragments compares the column itself, so it is not about the value of the property. */
  private static isRawCondition(cond: unknown): boolean {
    if (Utils.isPlainObject(cond)) {
      const values = Object.values(cond);
      return values.length > 0 && values.every(value => isRaw(value));
    }

    return isRaw(cond);
  }

  /**
   * With `encryption.allowPlaintext`, rows that are not encrypted yet have no blind index, so they are matched
   * by comparing the column with the value itself, and left out when matching by the blind index. Only plain (in)equality with string and numeric values is covered.
   */
  private static getPlaintextCondition<T extends object>(
    prop: EntityProperty<T>,
    cond: unknown,
    platform: Platform,
    name: string,
    blindIndex: string,
  ): Dictionary | undefined {
    if (!prop.blindIndex || !platform.getConfig().get('encryption').allowPlaintext) {
      return undefined;
    }

    let values: unknown[];
    let negate = false;

    if (Utils.isPlainObject(cond)) {
      const keys = Object.keys(cond);

      if (keys.length !== 1 || !['$eq', '$ne', '$in', '$nin'].includes(keys[0])) {
        return undefined;
      }

      values = Utils.asArray(cond[keys[0]]);
      negate = keys[0] === '$ne' || keys[0] === '$nin';
    } else {
      values = Utils.asArray(cond);
    }

    const type = prop.customType as EncryptedType;
    const operands = values.map(value => {
      const plaintext = type.getPlaintextValue(value);
      return plaintext === undefined ? undefined : platform.getPlaintextOperand(plaintext);
    });

    if (operands.length === 0 || operands.includes(undefined)) {
      return undefined;
    }

    const conds = operands.map(operand => ({ [name]: negate ? { $ne: operand } : operand }));

    return { [blindIndex]: null, ...(conds.length === 1 ? conds[0] : { [negate ? '$and' : '$or']: conds }) };
  }

  /**
   * Rewrites a condition on an encrypted property to a condition on its blind index. Only the equality operators
   * can be supported, and without a blind index, only the `null` checks.
   */
  static processEncryptedCondition<T extends object>(prop: EntityProperty<T>, cond: unknown, path: string): unknown {
    const type = prop.customType as EncryptedType;
    const hash = (value: unknown): unknown[] => {
      if (value == null) {
        return [value];
      }

      if (!prop.blindIndex) {
        throw new EncryptionError(
          `Cannot query by encrypted property ${path} without a blind index, use \`encrypted: { blindIndex: true }\``,
        );
      }

      if (isRaw(value) || isSubquery(value) || value instanceof RegExp) {
        throw new EncryptionError(`Encrypted property ${path} can be compared only with a value`);
      }

      return type.getBlindIndexes(value);
    };
    const equals = (value: unknown, negate = false) => {
      const hashes = hash(value);

      if (hashes.length === 1) {
        return negate ? { $ne: hashes[0] } : hashes[0];
      }

      return { [negate ? '$nin' : '$in']: hashes };
    };

    if (Array.isArray(cond)) {
      return { $in: cond.flatMap(hash) };
    }

    if (!Utils.isPlainObject(cond)) {
      return equals(cond);
    }

    const ret: Dictionary = {};
    const merge = (key: '$in' | '$nin', values: unknown[]) => (ret[key] = [...(ret[key] ?? []), ...values]);

    for (const k of Utils.getObjectQueryKeys(cond)) {
      const value = (cond as Dictionary)[k as string];

      if (k === '$eq' || k === '$ne') {
        const res = equals(value, k === '$ne');

        if (Utils.isPlainObject(res)) {
          const op = Object.keys(res)[0] as '$in' | '$nin' | '$ne';

          if (op === '$ne') {
            ret.$ne = res.$ne;
          } else {
            merge(op, res[op]);
          }
        } else {
          ret.$eq = res;
        }
      } else if (k === '$in' || k === '$nin') {
        merge(k, Utils.asArray(value).flatMap(hash));
      } else if (k === '$exists') {
        ret.$exists = value;
      } else {
        throw new EncryptionError(
          `Operator ${String(k)} is not supported on encrypted property ${path}, only equality can be checked`,
        );
      }
    }

    return ret;
  }

  static processCustomType<T extends object>(
    prop: EntityProperty<T>,
    cond: FilterQuery<T>,
    platform: Platform,
    key?: string,
    fromQuery?: boolean,
  ): FilterQuery<T> {
    if (Utils.isPlainObject(cond)) {
      return Utils.getObjectQueryKeys(cond).reduce((o, k) => {
        if (!Raw.isKnownFragmentSymbol(k) && (Utils.isOperator(k, true) || prop.referencedPKs?.includes(k))) {
          o[k] = QueryHelper.processCustomType<T>(prop, cond[k] as any, platform, k, fromQuery) as any;
        } else {
          (o as any)[k] = (cond as any)[k];
        }

        return o;
      }, {} as FilterQuery<T>);
    }

    if (key && JSON_KEY_OPERATORS.includes(key)) {
      return Array.isArray(cond) ? (platform.marshallArray(cond) as unknown as FilterQuery<T>) : cond;
    }

    if (Array.isArray(cond) && !(key && ARRAY_OPERATORS.includes(key))) {
      return (cond as FilterQuery<T>[]).map(v =>
        QueryHelper.processCustomType(prop, v, platform, key, fromQuery),
      ) as unknown as FilterQuery<T>;
    }

    // a query builder renders as a sub-query, not as a value of the property type
    if (isRaw(cond) || isSubquery(cond)) {
      return cond;
    }

    const ret = prop.customType!.convertToDatabaseValue(cond, platform, { fromQuery, key, mode: 'query' });
    CompiledQueryCache.recording?.onConvert(cond, ret, prop, key, fromQuery);

    return ret;
  }

  private static isSupportedOperator(key: string): boolean {
    return !!QueryHelper.SUPPORTED_OPERATORS.find(op => key === op);
  }

  private static processJsonCondition<T extends object>(
    o: FilterQuery<T>,
    value: EntityValue<T>,
    path: EntityKey<T>[],
    platform: Platform,
    alias: boolean | string,
  ) {
    return platform.processJsonCondition(o, value, path, alias);
  }

  /**
   * Embeddables are shared, so their property is mapped to the one of the entity (and column) it is used in.
   * @internal
   */
  static findOwnedProperty<T>(prop: EntityProperty<T>, embeddedProps?: Dictionary<EntityProperty>): EntityProperty<T> {
    const owned = Object.values(embeddedProps ?? {}).find(p => p.embedded?.[1] === prop.name && p.kind === prop.kind);
    return (owned ?? prop) as EntityProperty<T>;
  }

  static findProperty<T>(fieldName: string, options: ProcessWhereOptions<T>): EntityProperty<T> | undefined {
    if (!fieldName.includes('.') && !fieldName.endsWith(']')) {
      return options.metadata.find<T>(options.entityName)?.properties[fieldName as EntityKey<T>];
    }

    const parts = fieldName.split('.');
    const propName = QueryHelper.splitPolymorphicKey(parts.pop()!)[0] as EntityKey<T>;
    const alias = parts.length > 0 ? parts.join('.') : undefined;
    const entityName = alias ? options.aliasMap?.[alias] : options.entityName;
    const meta = entityName ? options.metadata.find<T>(entityName) : undefined;

    return meta?.properties[propName];
  }

  /**
   * Merges multiple orderBy sources with key-level deduplication (first-seen key wins), including keys nested in relations.
   * RawQueryFragment symbol keys are never deduped (each is unique).
   */
  static mergeOrderBy<T>(...sources: (QueryOrderMap<T> | QueryOrderMap<T>[] | undefined)[]): QueryOrderMap<T>[] {
    const dedupe = (item: Dictionary, seen: Map<string, any>): Dictionary[] =>
      Utils.getObjectQueryKeys(item).flatMap(key => {
        const value = item[key as string];

        if (typeof key === 'symbol') {
          return [{ [key]: value }];
        }

        if (!Utils.isPlainObject(value)) {
          if (seen.has(key)) {
            return [];
          }

          seen.set(key, null);
          return [{ [key]: value }];
        }

        if (!seen.has(key)) {
          seen.set(key, new Map());
        }

        // a relation already ordered by its key has no nested map, its nested keys would have no effect
        const nestedSeen = seen.get(key);
        const nested = nestedSeen ? dedupe(value, nestedSeen) : [];

        // keep nested keys of one item together, so the shape of cursors does not change
        return nested.length > 0 ? [{ [key]: Object.assign({}, ...nested) }] : [];
      });
    const seen = new Map<string, any>();

    return sources.flatMap(source =>
      Utils.asArray(source ?? undefined).flatMap(item => dedupe(item!, seen)),
    ) as QueryOrderMap<T>[];
  }
}

interface ProcessWhereOptions<T> {
  where: FilterQuery<T>;
  entityName: EntityName<T>;
  metadata: MetadataStorage;
  platform: Platform;
  aliased?: boolean;
  aliasMap?: Dictionary<EntityName>;
  convertCustomTypes?: boolean;
  /** set for conditions nested in a negation */
  negated?: boolean;
  root?: boolean;
  type?: 'where' | 'orderBy';
  /** properties of the current embeddable as defined in its owner */
  embeddedProps?: Dictionary<EntityProperty>;
  /** The condition is a copy already, so it can be modified in place. */
  cloned?: boolean;
}
