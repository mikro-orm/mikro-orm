import type { Dictionary, EntityData, EntityKey, EntityMetadata, EntityProperty, FilterQuery } from '../typings.js';
import type { UpsertOptions } from '../drivers/IDatabaseDriver.js';
import { isRaw, type Raw } from '../utils/RawQueryFragment.js';
import { Utils } from './Utils.js';
import { EncryptionError, ValidationError } from '../errors.js';
import { ReferenceKind } from '../enums.js';
import { Collection } from '../entity/Collection.js';
import { helper } from '../entity/wrap.js';
import type { Platform } from '../platforms/Platform.js';

function expandEmbeddedProperties<T>(prop: EntityProperty<T>, key?: string): (keyof T)[] {
  if (prop.object) {
    return [prop.name];
  }

  if (key) {
    const [name, ...rest] = key.split('.');
    // polymorphic embeddables can store the same property under several keys, so match by the original name
    const children = Object.values(prop.embeddedProps).filter(p => p.embedded?.[1] === name);

    if (children.length > 0) {
      return children.flatMap(child =>
        child.embeddable && !child.object
          ? expandEmbeddedProperties<T>(child, rest.join('.'))
          : [child.name as keyof T],
      );
    }
  }

  return Object.values(prop.embeddedProps).flatMap(p => {
    /* v8 ignore next */
    if (p.embeddable && !p.object) {
      return expandEmbeddedProperties<T>(p);
    }

    return [p.name as keyof T];
  });
}

function expandPaths<T>(meta: EntityMetadata<T> | undefined, fields: (keyof T)[]): (keyof T)[] {
  return fields.flatMap(f => {
    if (f === '*' && meta) {
      return meta.comparableProps.filter(p => !p.lazy && !p.embeddable).map(p => p.name) as (keyof T)[];
    }

    if ((f as string).includes('.')) {
      const [k, ...tmp] = (f as string).split('.');
      const rest = tmp.join('.');
      const prop = meta?.properties[k as EntityKey<T>];

      if (prop?.embeddable) {
        if (rest === '*') {
          return expandEmbeddedProperties(prop);
        }

        return expandEmbeddedProperties(prop, rest);
      }
    }

    const prop = meta?.properties[f as EntityKey<T>];

    if (prop?.embeddable) {
      return expandEmbeddedProperties(prop);
    }

    return [f];
  });
}

/**
 * Expands dot paths and stars, a blind index follows its encrypted property
 */
function expandFields<T>(meta: EntityMetadata<T> | undefined, fields: (keyof T)[]): (keyof T)[] {
  const expanded = expandPaths(meta, fields).flatMap(f => {
    const blindIndex = meta?.properties[f as EntityKey<T>]?.blindIndex as keyof T | undefined;
    return blindIndex ? [f, blindIndex] : [f];
  });

  return Utils.unique(expanded);
}

/**
 * A row is matched via the blind index of an encrypted property, as the ciphertext is different every time,
 * and the blind index is merged or excluded together with the property it belongs to.
 * @internal
 */
export function mapBlindIndexFields<T, O extends UpsertOptions<T, any>>(meta: EntityMetadata<T>, options: O): O {
  const withBlindIndexes = (fields?: (keyof T)[]) =>
    fields?.flatMap(f => {
      const blindIndex = meta.properties[f as EntityKey<T>]?.blindIndex as keyof T | undefined;
      return blindIndex && !fields.includes(blindIndex) ? [f, blindIndex] : [f];
    });
  const onConflictFields = Array.isArray(options.onConflictFields)
    ? options.onConflictFields.map(f => {
        const prop = meta.properties[f as EntityKey<T>];

        if (prop?.encrypted && !prop.blindIndex) {
          throw new EncryptionError(
            `Cannot use encrypted property ${meta.className}.${prop.name} in 'onConflictFields' without a blind index`,
          );
        }

        return (prop?.blindIndex ?? f) as keyof T;
      })
    : options.onConflictFields;

  return {
    ...options,
    onConflictFields,
    onConflictMergeFields: withBlindIndexes(options.onConflictMergeFields as (keyof T)[]),
    onConflictExcludeFields: withBlindIndexes(options.onConflictExcludeFields as (keyof T)[]),
  };
}

/** @internal */
export function getOnConflictFields<T>(
  meta: EntityMetadata<T> | undefined,
  data: EntityData<T>,
  uniqueFields: (keyof T)[] | Raw,
  options: UpsertOptions<T>,
): (keyof T)[] {
  if (options.onConflictMergeFields) {
    const onConflictMergeFields = expandFields(meta, options.onConflictMergeFields);
    return onConflictMergeFields.flatMap(f => {
      const prop = meta?.properties[f as EntityKey<T>];

      /* v8 ignore next */
      if (prop?.embeddable && !prop.object) {
        return Object.values(prop.embeddedProps).map(p => p.name as keyof T);
      }

      return f;
    });
  }

  const keys = Object.keys(data).flatMap(f => {
    // skip explicitly listed unique fields; for raw onConflictFields we can't introspect the
    // fragment, so merge all data keys (the user is responsible for not corrupting them).
    if (Array.isArray(uniqueFields) && uniqueFields.includes(f as keyof T)) {
      return [];
    }

    const prop = meta?.properties[f as EntityKey<T>];

    if (prop?.embeddable && !prop.object) {
      return expandEmbeddedProperties<T>(prop);
    }

    return [f as keyof T];
  });

  if (options.onConflictExcludeFields) {
    const onConflictExcludeFields = expandFields(meta, options.onConflictExcludeFields);
    return keys.filter(f => !onConflictExcludeFields.includes(f));
  }

  return keys;
}

/**
 * Detects properties that will get their value generated by an `onCreate` hook during the upsert,
 * i.e. those with an `onCreate` hook and no value provided. Such values are meant for the insert
 * clause only and must not overwrite an existing row via the `on conflict do update set` clause.
 * The property filter mirrors `EntityFactory.assignDefaultValues`.
 * @internal
 */
export function getOnCreateGeneratedFields<T extends object>(
  meta: EntityMetadata<T>,
  data: T | EntityData<T>,
): EntityKey<T>[] {
  return meta.props
    .filter(
      prop =>
        prop.onCreate &&
        !prop.embedded &&
        ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
        !(prop.getter && !prop.setter) &&
        (data as Dictionary)[prop.name] == null,
    )
    .map(prop => prop.name);
}

/** @internal */
export function getOnConflictReturningFields<T, P extends string>(
  meta: EntityMetadata<T> | undefined,
  data: EntityData<T>,
  uniqueFields: (keyof T)[] | Raw,
  options: UpsertOptions<T, P>,
  platform?: Platform,
): (keyof T)[] | '*' {
  /* v8 ignore next */
  if (!meta) {
    return '*';
  }

  // props with explicit `returning` hint are reloaded even when supplied, as the database might normalize them
  const returning =
    platform?.usesReturningStatement() || platform?.usesOutputStatement()
      ? meta.props.filter(p => p.returning).map(p => p.name as keyof T)
      : [];
  const keys = meta.comparableProps
    .filter(p => {
      if (p.lazy || p.embeddable) {
        return false;
      }

      // a PK missing in the data is generated by the database
      if (p.autoincrement || (p.primary && data[p.name] == null)) {
        return true;
      }

      // for a raw `onConflictFields` fragment we can't introspect which columns form the conflict
      // target, so we keep every comparable prop (returning the unique key columns is harmless) –
      // otherwise the non-merged columns would never be reloaded and the entity would diverge from db
      return !Array.isArray(uniqueFields) || !uniqueFields.includes(p.name);
    })
    .map(p => p.name) as (keyof T)[];

  if (meta.versionProperty) {
    keys.push(meta.versionProperty);
  }

  if (options.onConflictAction === 'ignore') {
    return Utils.unique([...keys, ...returning]);
  }

  if (options.onConflictMergeFields) {
    const onConflictMergeFields = expandFields(meta, options.onConflictMergeFields as (keyof T)[]);
    return Utils.unique([...keys.filter(key => !onConflictMergeFields.includes(key as never)), ...returning]);
  }

  if (options.onConflictExcludeFields) {
    const onConflictExcludeFields = expandFields(meta, options.onConflictExcludeFields as (keyof T)[]);
    return Utils.unique([...keys, ...onConflictExcludeFields, ...returning]);
  }

  return Utils.unique([...keys.filter(key => !(key in data)), ...returning]);
}

function getPropertyValue(obj: Dictionary, key: string) {
  if (!key.includes('.')) {
    return obj[key];
  }

  const parts = key.split('.');
  let curr = obj;

  for (let i = 0; i < parts.length - 1; i++) {
    curr[parts[i]] ??= {};
    curr = curr[parts[i]];
  }

  return curr[parts[parts.length - 1]];
}

/** The condition is built from the upsert data, so its values must never be interpreted as operators. */
function validateWhereCondition<T>(
  meta: EntityMetadata<T>,
  platform: Platform,
  value: unknown,
  propName?: string,
): void {
  if (Array.isArray(value)) {
    // a top-level array is a composite primary key
    return value.forEach((item, idx) =>
      validateWhereCondition(meta, platform, item, propName ?? meta.primaryKeys[idx]),
    );
  }

  if (!Utils.isPlainObject(value)) {
    return;
  }

  for (const key of Object.keys(value)) {
    // SQL drivers interpret only the known operators, other `$` keys are valid in JSON values, mongo passes all of them to the server
    if (platform.usesPivotTable() ? Utils.isOperator(key) : key.startsWith('$')) {
      throw ValidationError.cannotUseOperatorsInUpsertKeys(meta.class, propName ?? meta.primaryKeys[0], value);
    }

    validateWhereCondition(meta, platform, value[key], propName ?? key);
  }
}

/** @internal */
export function getWhereCondition<T extends object>(
  meta: EntityMetadata<T>,
  onConflictFields: (keyof T)[] | Raw | undefined,
  data: EntityData<T>,
  where: FilterQuery<T>,
  platform: Platform,
): { where: FilterQuery<T>; propIndex: number | false } {
  // TPT children do not inherit the unique flags and indexes of their parent tables
  const uniqueProps = new Set<string>();
  const uniques: typeof meta.uniques = [];

  for (let current: EntityMetadata<T> | undefined = meta; current; current = current.tptParent) {
    current.props.filter(p => p.unique).forEach(p => uniqueProps.add(p.name));
    uniques.push(...current.uniques);
  }

  const unique = (onConflictFields as string[]) ?? [...uniqueProps];
  const propIndex =
    !isRaw(unique) &&
    unique.findIndex(p => (data as Dictionary)[p] ?? (data as Dictionary)[p.substring(0, p.indexOf('.'))] != null);

  if (onConflictFields || where == null) {
    if (propIndex !== false && propIndex >= 0) {
      // `onConflictFields` form one composite key, while the unique props are each unique on their own
      const keys = onConflictFields
        ? unique.filter(p => ((data as Dictionary)[p] ?? (data as Dictionary)[p.substring(0, p.indexOf('.'))]) != null)
        : [unique[propIndex]];
      where = {} as FilterQuery<T>;

      for (const field of keys) {
        let key = field;

        if (key.includes('.')) {
          const prop = meta.properties[key.substring(0, key.indexOf('.')) as EntityKey<T>];

          if (prop) {
            key = `${prop.fieldNames[0]}${key.substring(key.indexOf('.'))}`;
          }
        }

        (where as Dictionary)[key] = getPropertyValue(data as Dictionary, field);
      }
    } else {
      for (const u of uniques) {
        if (Utils.asArray<EntityKey<T>>(u.properties).every(p => data[p] != null)) {
          where = Utils.asArray<EntityKey<T>>(u.properties).reduce((o, key) => {
            o[key] = data[key];
            return o;
          }, {} as any);
          break;
        }
      }
    }
  }

  validateWhereCondition(meta, platform, where);

  // mongo would apply such keys as update operators, regardless of the `onConflict*` options
  if (!platform.usesPivotTable()) {
    const operator = Object.keys(data).find(key => key.startsWith('$') && !(key in meta.properties));

    if (operator) {
      throw ValidationError.cannotUseOperatorsInUpsertData(meta.class, operator);
    }
  }

  return { where, propIndex };
}

/** @internal */
export function getRawConflictFieldsHint(onConflictFields: unknown): string {
  return isRaw(onConflictFields)
    ? '. The row cannot be identified with a raw `onConflictFields`, pass `onConflictFields` as an array of property names instead.'
    : '';
}

/** @internal */
export function resetUntouchedCollections<Entity extends object>(meta: EntityMetadata<Entity>, entity: Entity): void {
  // for entities passed in via `em.create()` and then upserted, collection-kind relations
  // were initialized as empty-but-initialized by the hydrator (newEntity=true). once the
  // upsert resolves the entity to a possibly existing row, that state is stale and would
  // cause `em.populate()` to skip those collections. replace them with a fresh
  // uninitialized collection so populate can load them.
  if (helper(entity).__originalEntityData) {
    return;
  }

  for (const prop of meta.relations) {
    if (prop.kind !== ReferenceKind.MANY_TO_MANY && prop.kind !== ReferenceKind.ONE_TO_MANY) {
      continue;
    }

    const collection = entity[prop.name];

    if (Utils.isCollection(collection) && collection.isInitialized() && !collection.isDirty()) {
      Collection.create(entity, prop.name, undefined, false);
    }
  }
}
