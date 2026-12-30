import { CompiledQueryCache } from './CompiledQueryCache.js';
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
import { MetadataError, ValidationError } from '../errors.js';
import type { FilterOptions } from '../drivers/IDatabaseDriver.js';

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

      if (!prop || ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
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
        if (this.inlinePrimaryKeyObjects(item, meta, metadata, key)) {
          where[i] = Utils.getPrimaryKeyValues(item, meta, true);
        }
      });
    }

    if (!Utils.isPlainObject(where) || (key && meta.properties[key as EntityKey<T>]?.customType instanceof JsonType)) {
      return false;
    }

    if (meta.primaryKeys.every(pk => pk in where) && Utils.getObjectKeysSize(where) === meta.primaryKeys.length) {
      return (
        !!key &&
        !GroupOperator[key as keyof typeof GroupOperator] &&
        key !== '$not' &&
        Object.keys(where).every(
          k =>
            !Utils.isPlainObject(where[k]) ||
            Object.keys(where[k]).every(v => {
              if (Utils.isOperator(v, false)) {
                // multi-value operators (e.g. `$in`/`$nin`) cannot be inlined into a composite
                // PK tuple — `getPrimaryKeyValues` would flatten the operator's array alongside
                // the sibling PK values, producing a malformed `(col1, col2) IN ((a, b))` clause
                return !meta.compositePK || !Array.isArray(where[k][v]);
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
    const isScalar = (v: unknown) => v != null && !Array.isArray(v) && Utils.isPrimaryKey(v);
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
      return where.map(item => QueryHelper.cloneWhere(item)) as T;
    }

    if (!Utils.isPlainObject<Dictionary>(where)) {
      return where;
    }

    const ret: Dictionary = {};
    Utils.getObjectQueryKeys(where).forEach(k => (ret[k as string] = QueryHelper.cloneWhere(where[k as string])));

    return ret as T;
  }

  static processWhere<T extends object>(options: ProcessWhereOptions<T>): FilterQuery<T> {
    // eslint-disable-next-line prefer-const
    let { where, entityName, metadata, platform, aliased = true, convertCustomTypes = true, root = true } = options;
    const meta = metadata.find<T>(entityName);

    // the condition is normalized in place, so work on a copy to keep the one the caller passed in intact
    if (root) {
      where = QueryHelper.cloneWhere(where);
    }

    // inline PK-only objects in M:N queries, so we don't join the target entity when not needed
    if (meta && root) {
      QueryHelper.liftGroupOperators(where as Dictionary, meta, metadata);
      QueryHelper.inlinePrimaryKeyObjects(where as Dictionary, meta, metadata);
    }

    if (meta && root) {
      QueryHelper.convertCompositeEntityRefs(where as Dictionary, meta);
    }

    if (platform.getConfig().get('ignoreUndefinedInQuery') && where && typeof where === 'object') {
      Utils.dropUndefinedProperties(where);
    }

    where = QueryHelper.processParams(where) ?? {};

    /* v8 ignore next */
    if (!root && Utils.isPrimaryKey<T>(where)) {
      return where;
    }

    if (meta && Utils.isPrimaryKey(where, meta.compositePK)) {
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

    if (meta) {
      where = (
        options.type === 'orderBy'
          ? QueryHelper.splitPolymorphicOrderBy(meta, where)
          : QueryHelper.splitPolymorphicConditions(meta, where)
      ) as FilterQuery<T>;
    }

    return Utils.getObjectQueryKeys(where).reduce((o, key) => {
      let value = where[key as keyof typeof where] as unknown as FilterQuery<T>;
      const customExpression = Raw.isKnownFragmentSymbol(key);

      if (Array.isArray(value) && value.length === 0 && customExpression) {
        o[key as unknown as string] = value;
        return o;
      }

      if (key in GroupOperator) {
        o[key as string] = (value as unknown[]).map((sub: any) =>
          QueryHelper.processWhere<T>({ ...options, where: sub, root }),
        );
        return o;
      }

      // wrap top level operators (except platform allowed operators) with PK
      if (Utils.isOperator(key) && root && meta && !platform.isAllowedTopLevelOperator(key as string)) {
        const rootPrimaryKey = Utils.getPrimaryKeyHash(meta.primaryKeys);
        o[rootPrimaryKey] = { [key]: QueryHelper.processWhere<T>({ ...options, where: value, root: false }) };
        return o;
      }

      const prop = customExpression ? null : this.findProperty(key, options);
      const keys = prop?.joinColumns?.length ?? 0;
      const composite = keys > 1;

      if (prop?.customType && convertCustomTypes && !isRaw(value)) {
        value = QueryHelper.processCustomType<T>(prop, value, platform, undefined, true);
      } else if (
        !prop &&
        meta?.compositePK &&
        convertCustomTypes &&
        Array.isArray(value) &&
        key === Utils.getPrimaryKeyHash(meta.primaryKeys)
      ) {
        value = QueryHelper.processCompositeCustomTypes(value, meta, platform) as typeof value;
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
        const op = composite && !value.every(v => Array.isArray(v)) ? '$eq' : '$in';
        o[key as string] = { [op]: value };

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
          root: false,
        });
      } else {
        o[key as string] = value;
      }

      return o;
    }, {} as Dictionary) as FilterQuery<T>;
  }

  /** @internal Splits a polymorphic target key like `imageable[Article]` into the property and target class names. */
  static splitPolymorphicKey(key: string): [string, string?] {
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
    return QueryHelper.splitPolymorphicKey(key)[1] ? QueryHelper.findTargetMetas(prop, key)[0] : prop?.targetMeta;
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

  /**
   * Composite PK conditions are keyed by a hash of all the PK names, which `findProperty` cannot
   * resolve, so the custom types have to be applied positionally instead.
   */
  private static processCompositeCustomTypes<T extends object>(
    value: unknown[],
    meta: EntityMetadata<T>,
    platform: Platform,
  ): unknown[] {
    const props = meta.primaryKeys.map(pk => meta.properties[pk]);

    if (!props.some(prop => prop.customType)) {
      return value;
    }

    // the tuple can be longer than the PK when the user passes a malformed condition
    const convert = (tuple: unknown[]) =>
      tuple.map((val, idx) => {
        if (!props[idx]?.customType) {
          return val;
        }

        return QueryHelper.processCustomType(props[idx], val as FilterQuery<T>, platform, undefined, true);
      });

    return value.every(val => Array.isArray(val)) ? value.map(val => convert(val as unknown[])) : convert(value);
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

  static findProperty<T>(fieldName: string, options: ProcessWhereOptions<T>): EntityProperty<T> | undefined {
    const parts = fieldName.split('.');
    const propName = QueryHelper.splitPolymorphicKey(parts.pop()!)[0] as EntityKey<T>;
    const alias = parts.length > 0 ? parts.join('.') : undefined;
    const entityName = alias ? options.aliasMap?.[alias] : options.entityName;
    const meta = entityName ? options.metadata.find<T>(entityName) : undefined;

    return meta?.properties[propName];
  }

  /**
   * Converts entity references for composite FK properties into flat arrays
   * of correctly-ordered join column values, before processParams flattens them
   * incorrectly due to shared FK columns.
   */
  private static convertCompositeEntityRefs<T extends object>(where: Dictionary, meta: EntityMetadata<T>): void {
    if (!Utils.isPlainObject(where)) {
      return;
    }

    for (const k of Object.keys(where)) {
      if (k in GroupOperator) {
        if (Array.isArray(where[k])) {
          where[k].forEach((sub: Dictionary) => this.convertCompositeEntityRefs(sub, meta));
        }

        continue;
      }

      if (k === '$not') {
        this.convertCompositeEntityRefs(where[k], meta);
        continue;
      }

      const prop = meta.properties[k as EntityKey<T>];
      const polymorphic = !!prop?.polymorphic && (prop.fieldNames?.length ?? 0) > 1;
      const composite = (prop?.joinColumns?.length ?? 0) > 1;

      if (!polymorphic && !composite) {
        continue;
      }

      const expand = (entity: any) =>
        polymorphic
          ? this.extractPolymorphicJoinColumnValues(entity, prop)
          : this.extractJoinColumnValues(entity, prop);
      const expandItem = (item: unknown) => {
        const entity = Reference.isReference(item) ? item.unwrap() : item;
        return Utils.isEntity(entity) ? expand(entity) : item;
      };
      const w = where[k];
      const expanded = expandItem(w);

      if (expanded !== w) {
        where[k] = expanded;
      } else if (Array.isArray(w)) {
        where[k] = w.map(expandItem);
      } else if (Utils.isPlainObject(w)) {
        for (const op of Object.keys(w)) {
          if (!Utils.isOperator(op, false)) {
            continue;
          }

          w[op] = Array.isArray(w[op]) ? w[op].map(expandItem) : expandItem(w[op]);
        }
      }
    }
  }

  /**
   * Extracts values for a FK's join columns from an entity by traversing the FK chain.
   * Handles shared FK columns (e.g., tenant_id referenced by multiple FKs) correctly.
   */
  private static extractJoinColumnValues(entity: any, prop: EntityProperty): any[] {
    return prop.referencedColumnNames.map(refCol => {
      return this.extractColumnValue(entity, prop.targetMeta!, refCol);
    });
  }

  /**
   * Expands a polymorphic entity reference to `[discriminatorValue, ...joinColumnValues]`,
   * matching the column order of `prop.fieldNames`.
   */
  private static extractPolymorphicJoinColumnValues(entity: any, prop: EntityProperty): any[] {
    const discriminator = this.findDiscriminatorValue(prop.discriminatorMap!, entity.constructor);
    return [discriminator, ...this.extractJoinColumnValues(entity, prop)];
  }

  /**
   * Extracts the value for a specific column from an entity by finding which PK property
   * owns that column and recursively traversing FK references.
   */
  private static extractColumnValue(entity: any, meta: EntityMetadata, columnName: string): any {
    for (const pk of meta.primaryKeys) {
      const pkProp = meta.properties[pk];
      const colIdx = pkProp.fieldNames.indexOf(columnName);

      if (colIdx !== -1) {
        const value = entity[pk];

        if (pkProp.targetMeta && Utils.isEntity(value, true)) {
          const refCol = pkProp.referencedColumnNames[colIdx];
          return this.extractColumnValue(value, pkProp.targetMeta, refCol);
        }

        return value;
      }
    }

    return null;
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
  root?: boolean;
  type?: 'where' | 'orderBy';
}
