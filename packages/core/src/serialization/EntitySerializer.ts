import type { Collection } from '../entity/Collection.js';
import type {
  ArrayElement,
  AutoPath,
  CleanTypeConfig,
  Dictionary,
  EntityDTOProp,
  ExtractFieldsHint,
  FromEntityType,
  ResolveSerializeFields,
  SerializeDTO,
  SerializeFieldsKeepPK,
  EntityKey,
  EntityMetadata,
  EntityProperty,
  EntityValue,
  IPrimaryKey,
  IWrappedEntityInternal,
  TypeConfig,
  UnboxArray,
} from '../typings.js';
import { helper } from '../entity/wrap.js';
import type { Platform } from '../platforms/Platform.js';
import { Utils } from '../utils/Utils.js';
import { type PopulatePath, ReferenceKind } from '../enums.js';
import { Reference } from '../entity/Reference.js';
import { SerializationContext } from './SerializationContext.js';
import { isRaw } from '../utils/RawQueryFragment.js';
import {
  convertCustomType,
  getPlan,
  getPropertyKey,
  isPlainValue,
  isPrefixed,
  isPropertyVisible,
  referencePrimaryKey,
  type SerializationPlan,
} from './SerializationPlan.js';

/** First segments of a path list, so a property can be matched without scanning the whole list. */
interface PathLookup {
  /** Whether the list contains the `*` wildcard. */
  all: boolean;
  /** Each entry up to its first dot, e.g. `books` for both `books` and `books.title`. */
  heads: Set<string>;
}

/** Per-call state of an options object prepared by `EntitySerializer.serialize()`. */
interface PreparedOptions {
  children: Map<string, SerializeOptions<any, any, any, any>>;
  fields?: PathLookup;
  populate?: PathLookup;
  /** Options-dependent visibility of each plan entry (PKs first), shared by all entities of the same type in the call. */
  visibility?: Map<SerializationPlan<any>, boolean[]>;
}

// Keyed by option objects created for a single `serialize()` call, so caller-owned options are never cached.
const preparedOptions = new WeakMap<SerializeOptions<any, any, any, any>, PreparedOptions>();

function createPathLookup(items: readonly string[]): PathLookup {
  const heads = new Set<string>();
  let all = false;

  for (const item of items) {
    const dot = item.indexOf('.');
    heads.add(dot === -1 ? item : item.substring(0, dot));
    all ||= item === '*';
  }

  return { all, heads };
}

/**
 * Copies caller options once per `serialize()` call, so the derived child options and path lookups can be cached
 * for every entity of the call without ever caching an options object the caller might mutate later.
 */
function prepareOptions<T extends SerializeOptions<any, any, any, any>>(options: T): T {
  if (preparedOptions.has(options)) {
    return options;
  }

  const prepared = {
    ...options,
    populate: options.populate ? Utils.asArray(options.populate) : options.populate,
  } as T;
  preparedOptions.set(prepared, { children: new Map() });

  return prepared;
}

function pathLookup(options: SerializeOptions<any, any, any, any>, key: 'fields' | 'populate'): PathLookup {
  return (preparedOptions.get(options)![key] ??= createPathLookup(options[key] as readonly string[]));
}

/** Returns true when any entry in `options[key]` is `propName`, the wildcard `*`, or a dot-path under `propName`. */
function matchesPath(
  options: SerializeOptions<any, any, any, any>,
  key: 'fields' | 'populate',
  propName: string,
): boolean {
  const lookup = pathLookup(options, key);
  return lookup.all || lookup.heads.has(propName);
}

function isVisible<T extends object>(
  meta: EntityMetadata<T>,
  propName: EntityKey<T>,
  options: SerializeOptions<T, any, any, any>,
): boolean {
  const prop = meta.properties[propName];

  if (options.groups && prop?.groups) {
    return prop.groups.some(g => options.groups!.includes(g));
  }

  if (Array.isArray(options.fields) && options.fields.length > 0 && !matchesPath(options, 'fields', propName)) {
    return false;
  }

  if (Array.isArray(options.populate) && pathLookup(options, 'populate').heads.has(propName)) {
    return true;
  }

  if (options.exclude?.find(item => item === propName)) {
    return false;
  }

  return !!prop && (options.includeHidden ? !isPrefixed(prop) : isPropertyVisible(prop));
}

function isRelation(meta: EntityMetadata<any>, prop: string): boolean {
  return meta.properties[prop]?.kind !== ReferenceKind.SCALAR;
}

function isPopulated(propName: string, options: SerializeOptions<any, any, any, any>): boolean {
  if (
    typeof options.populate !== 'boolean' &&
    Array.isArray(options.populate) &&
    matchesPath(options, 'populate', propName)
  ) {
    return true;
  }

  if (typeof options.populate === 'boolean') {
    return options.populate;
  }

  return false;
}

/** Converts entity instances to plain DTOs via `serialize()`, with fine-grained control over populate, exclude, fields, and serialization groups. */
export class EntitySerializer {
  /** Serializes an entity to a plain DTO, with fine-grained control over population, exclusion, fields, groups, and custom types. */
  static serialize<T extends object, P extends string = never, E extends string = never, F extends string = never>(
    entity: T,
    options: SerializeOptions<T, P, E, F> = {},
  ): SerializeDTO<T, P, E, never, ResolveSerializeFields<F>, SerializeFieldsKeepPK<F>> {
    const wrapped = helper(entity);
    const meta = wrapped.__meta;
    let contextCreated = false;
    options = prepareOptions(options);

    let root = wrapped.__serializationContext.root;

    if (!root) {
      root = new SerializationContext<T>();
      contextCreated = true;
    }

    const ret = {} as Dictionary;

    try {
      SerializationContext.propagate(root, entity, isRelation);
      const plan = getPlan(meta);
      const visibility = this.getVisibility(meta, plan, options);
      const pkCount = plan.pks.length;
      const complete = wrapped.isInitialized() || !wrapped.hasPrimaryKey();
      const total = complete ? pkCount + plan.rest.length : pkCount;
      const visited = root.visited.has(entity);

      if (!visited) {
        root.visited.add(entity);
      }

      for (let i = 0; i < total; i++) {
        const entry = i < pkCount ? plan.pks[i] : plan.rest[i - pkCount];
        const prop = entry.prop.name;

        if (
          i >= pkCount &&
          !Object.prototype.propertyIsEnumerable.call(entity, prop) &&
          !(entry.prop.getter && entry.prop.accessor === prop)
        ) {
          continue;
        }

        if (visibility ? visibility[i] : entry.visible) {
          this.serializeProperty(ret, entity, wrapped, root, visited, options, prop, entry.key, entry.scalar);
        }
      }

      if (complete) {
        for (const key of Object.keys(entity) as EntityKey<T>[]) {
          if (!meta.properties[key] && isVisible(meta, key, options)) {
            this.serializeProperty(ret, entity, wrapped, root, visited, options, key, key, false);
          }
        }
      }
    } finally {
      if (contextCreated) {
        root.close();
      }
    }

    if (!wrapped.isInitialized()) {
      return ret as SerializeDTO<T, P, E, never, ResolveSerializeFields<F>, SerializeFieldsKeepPK<F>>;
    }

    for (const prop of meta.getterProps) {
      if (!isVisible(meta, prop.name, options)) {
        continue;
      }

      // decorated get methods are kept under `getterName`, decorated getters under the property name
      const defined =
        prop.getterName != null
          ? (entity[prop.getterName] as unknown) instanceof Function
          : typeof entity[prop.name] !== 'undefined';

      if (!defined) {
        continue;
      }

      let value = this.processProperty((prop.getterName ?? prop.name) as EntityKey<T>, entity, options);

      if (options.skipNull) {
        value = this.dropNulls(value);
      }

      if (value !== null || !options.skipNull) {
        ret[getPropertyKey(meta, prop)] = value;
      }
    }

    return ret as SerializeDTO<T, P, E, never, ResolveSerializeFields<F>, SerializeFieldsKeepPK<F>>;
  }

  /**
   * Plain objects and arrays are shared with the entity, so the nulls are dropped from a copy.
   * Anything else (entities, dates, ...) is kept by reference.
   */
  private static dropNulls<V>(value: V, copies?: Map<unknown, unknown>): V {
    const isArray = Array.isArray(value);

    if (!isArray && !Utils.isPlainObject(value)) {
      return value;
    }

    copies ??= new Map();

    if (copies.has(value)) {
      return copies.get(value) as V;
    }

    const copy: Dictionary = isArray ? [] : {};
    copies.set(value, copy);

    for (const key of Object.keys(value as Dictionary)) {
      const item = (value as Dictionary)[key];

      // assigning an own `__proto__` key (as produced by `JSON.parse`) would replace the prototype of the copy
      if (key !== '__proto__' && (item !== null || isArray)) {
        copy[key] = this.dropNulls(item, copies);
      }
    }

    return copy as V;
  }

  private static getVisibility<T extends object>(
    meta: EntityMetadata<T>,
    plan: SerializationPlan<T>,
    options: SerializeOptions<T, any, any, any>,
  ): boolean[] | undefined {
    // without these options, the visibility is the base one from the plan
    if (
      !options.groups &&
      !options.includeHidden &&
      !options.fields?.length &&
      !Array.isArray(options.populate) &&
      !options.exclude?.length
    ) {
      return undefined;
    }

    const prepared = preparedOptions.get(options)!;
    prepared.visibility ??= new Map();
    let visibility = prepared.visibility.get(plan);

    if (!visibility) {
      visibility = [];

      for (const entry of plan.pks) {
        visibility.push(isVisible(meta, entry.prop.name, options));
      }

      for (const entry of plan.rest) {
        visibility.push(isVisible(meta, entry.prop.name, options));
      }

      prepared.visibility.set(plan, visibility);
    }

    return visibility;
  }

  private static serializeProperty<T extends object>(
    ret: Dictionary,
    entity: T,
    wrapped: IWrappedEntityInternal<T>,
    root: SerializationContext<any>,
    visited: boolean,
    options: SerializeOptions<T, any, any, any>,
    prop: EntityKey<T>,
    key: string,
    scalar: boolean,
  ): void {
    const meta = wrapped.__meta;
    const cycle = root.visit(meta.class, prop);

    if (cycle && visited) {
      return;
    }

    let val: EntityValue<T> | undefined;

    try {
      const value = scalar ? entity[prop] : undefined;

      if (scalar && isPlainValue(value)) {
        val = this.processScalar(meta.properties[prop], value, wrapped.__platform, options);
      } else {
        val = this.processProperty<T>(prop, entity, options);
      }
    } finally {
      if (!cycle) {
        root.leave(meta.class, prop);
      }
    }

    if (options.skipNull) {
      val = this.dropNulls(val);
    }

    if (isRaw(val)) {
      throw new Error(`Trying to serialize raw SQL fragment: '${val.sql}'`);
    }

    if (typeof val !== 'undefined' && !(val === null && options.skipNull)) {
      ret[key] = val as EntityDTOProp<T, EntityValue<T>>;
    }
  }

  private static processProperty<T extends object>(
    prop: EntityKey<T>,
    entity: T,
    options: SerializeOptions<T, any, any, any>,
  ): EntityValue<T> | undefined {
    const parts = prop.split('.');
    prop = parts[0] as EntityKey<T>;
    const wrapped = helper(entity);
    const property = wrapped.__meta.properties[prop] ?? { name: prop };
    const serializer = property?.serializer;
    const value = entity[prop];

    // getter method
    if ((entity[prop] as unknown) instanceof Function) {
      const returnValue = (entity[prop] as unknown as () => T[keyof T & string])();
      if (!options.ignoreSerializers && serializer) {
        // copy, so a serializer mutating its options cannot leak into the cached child options
        return serializer(returnValue, { ...this.extractChildOptions(options, prop) });
      }

      return returnValue as EntityValue<T>;
    }

    /* v8 ignore next */
    if (!options.ignoreSerializers && serializer) {
      return serializer(value);
    }

    if (Utils.isCollection(value)) {
      return this.processCollection(property, entity, options);
    }

    if (Utils.isEntity(value, true)) {
      return this.processEntity(property, entity, wrapped.__platform, options);
    }

    if (Utils.isScalarReference(value)) {
      return value.unwrap();
    }

    if (property?.kind === ReferenceKind.EMBEDDED && (Array.isArray(value) || Utils.isObject(value))) {
      return this.processEmbeddable<T>(value, this.extractChildOptions(options, prop));
    }

    return this.processScalar(property as EntityProperty<T>, value, wrapped.__platform, options);
  }

  private static processEmbeddable<T extends object>(
    value: unknown,
    options: SerializeOptions<any, any, any, any>,
  ): EntityValue<T> {
    if (Array.isArray(value)) {
      return value.map(item => this.processEmbeddable(item, options)) as EntityValue<T>;
    }

    // null items and plain objects assigned to an embedded property have no helper, keep them as is
    return (value && helper(value as object) ? this.serialize(value as object, options) : value) as EntityValue<T>;
  }

  private static processScalar<T>(
    prop: EntityProperty<T>,
    value: unknown,
    platform: Platform,
    options: SerializeOptions<T, any, any, any>,
  ): EntityValue<T> | undefined {
    if (prop.customType) {
      return convertCustomType(prop, value, platform, options.convertCustomTypes) as EntityValue<T>;
    }

    return platform.normalizePrimaryKey(value as IPrimaryKey) as unknown as EntityValue<T>;
  }

  private static extractChildOptions<T extends object, U extends object>(
    options: SerializeOptions<T, any, any, any>,
    prop: EntityKey<T>,
  ): SerializeOptions<U> {
    const prepared = preparedOptions.get(options)!;
    const cached = prepared.children.get(prop);

    if (cached) {
      return cached as SerializeOptions<U>;
    }

    const child = {
      ...options,
      populate: Array.isArray(options.populate)
        ? Utils.extractChildElements(options.populate, prop, '*')
        : options.populate,
      exclude: Array.isArray(options.exclude) ? Utils.extractChildElements(options.exclude, prop) : options.exclude,
      fields: Array.isArray(options.fields) ? this.extractChildFields(options.fields, prop) : options.fields,
    } as SerializeOptions<U>;

    prepared.children.set(prop, child);
    preparedOptions.set(child, { children: new Map() });

    return child;
  }

  /**
   * Extracts the nested `fields` whitelist for a child property. A bare parent name (`fields: ['books']`) or a
   * wildcard removes the whitelist on the sub-tree (everything is included), so consumers don't have to repeat
   * every field of the child. Otherwise dot-paths are stripped of the parent prefix and passed down.
   */
  private static extractChildFields(fields: readonly string[], prop: string): readonly string[] | undefined {
    const out: string[] = [];
    const dotPrefix = prop + '.';

    for (const field of fields) {
      if (field === prop || field === '*') {
        return undefined;
      }

      if (field.startsWith(dotPrefix)) {
        out.push(field.substring(dotPrefix.length));
      }
    }

    return out;
  }

  private static processEntity<T extends object>(
    prop: EntityProperty<T>,
    entity: T,
    platform: Platform,
    options: SerializeOptions<T, any, any, any>,
  ): EntityValue<T> | undefined {
    const child = Reference.unwrapReference(entity[prop.name] as T);
    const wrapped = helper(child);
    const populated = isPopulated(prop.name, options) && wrapped.isInitialized();
    const expand = populated || !wrapped.__managed;
    const meta = wrapped.__meta;
    const childOptions = this.extractChildOptions(options, prop.name) as Dictionary;

    if (expand) {
      return this.serialize(child, childOptions) as EntityValue<T>;
    }

    const pk = convertCustomType(prop, wrapped.getPrimaryKey()!, wrapped.__platform, options.convertCustomTypes);
    const visible = meta.primaryKeys.filter(prop => isVisible(meta, prop, childOptions));
    const forceObject = options.forceObject ?? wrapped.__config.get('serialization').forceObject;

    return referencePrimaryKey(meta, pk, visible, platform, forceObject) as EntityValue<T>;
  }

  private static processCollection<T extends object>(
    prop: EntityProperty<T>,
    entity: T,
    options: SerializeOptions<T, any, any, any>,
  ): EntityValue<T> | undefined {
    const col = entity[prop.name] as Collection<T>;

    if (!col.isInitialized()) {
      return undefined;
    }

    return col.getItems(false).map(item => {
      const populated = isPopulated(prop.name, options);
      const wrapped = helper(item);

      if (populated || !wrapped.__managed) {
        return this.serialize(item, this.extractChildOptions(options, prop.name));
      }

      const pk = convertCustomType(prop, wrapped.getPrimaryKey()!, wrapped.__platform, options.convertCustomTypes);

      if (options.forceObject ?? wrapped.__config.get('serialization').forceObject) {
        return Utils.primaryKeyToObject(wrapped.__meta, pk) as EntityValue<T>;
      }

      return pk;
    }) as unknown as EntityValue<T>;
  }
}

export interface SerializeOptions<T, P extends string = never, E extends string = never, F extends string = never> {
  /** Specify which relation should be serialized as populated and which as a FK. */
  populate?: readonly AutoPath<T, P, `${PopulatePath.ALL}`>[];

  /** Specify which properties should be omitted. */
  exclude?: readonly AutoPath<T, E>[];

  /**
   * Whitelist of properties to serialize, supports dot-paths (e.g. `['name', 'books.title']`). When set, only the
   * listed properties end up in the output, including primary keys. A bare property name keeps its entire sub-tree;
   * a dot-path additionally narrows the nested object to the listed sub-keys. `exclude` takes precedence on conflict.
   */
  fields?: readonly AutoPath<T, F, `${PopulatePath.ALL}`>[];

  /** Enforce unpopulated references to be returned as objects, e.g. `{ author: { id: 1 } }` instead of `{ author: 1 }`. */
  forceObject?: boolean;

  /** Ignore custom property serializers. */
  ignoreSerializers?: boolean;

  /** Include properties marked as `hidden`. */
  includeHidden?: boolean;

  /** Skip properties with `null` value. */
  skipNull?: boolean;

  /** Only include properties for a specific group. If a property does not specify any group, it will be included, otherwise only properties with a matching group are included. */
  groups?: string[];

  /** Convert custom types to their database representation. By default, the `Type.toJSON` method is invoked instead. */
  convertCustomTypes?: boolean;
}

/**
 * Converts entity instance to POJO, converting the `Collection`s to arrays and unwrapping the `Reference` wrapper, while respecting the serialization options.
 * This method accepts either a single entity or an array of entities, and returns the corresponding POJO or an array of POJO.
 * To serialize a single entity, you can also use `wrap(entity).serialize()` which handles a single entity only.
 *
 * ```ts
 * const dtos = serialize([user1, user, ...], { exclude: ['id', 'email'], forceObject: true });
 * const [dto2, dto3] = serialize([user2, user3], { exclude: ['id', 'email'], forceObject: true });
 * const dto1 = serialize(user, { exclude: ['id', 'email'], forceObject: true });
 * const dto2 = wrap(user).serialize({ exclude: ['id', 'email'], forceObject: true });
 * ```
 */
export function serialize<
  Entity extends object,
  Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
  Populate extends string = never,
  Exclude extends string = never,
  Fields extends string = never,
  Config extends TypeConfig = never,
>(
  entity: Entity,
  options?: Config & SerializeOptions<UnboxArray<Entity>, Populate, Exclude, Fields>,
): Naked extends object[]
  ? SerializeDTO<
      ArrayElement<Naked>,
      Populate,
      Exclude,
      CleanTypeConfig<Config>,
      ResolveSerializeFields<Fields, ExtractFieldsHint<Entity>>,
      SerializeFieldsKeepPK<Fields>
    >[]
  : SerializeDTO<
      Naked,
      Populate,
      Exclude,
      CleanTypeConfig<Config>,
      ResolveSerializeFields<Fields, ExtractFieldsHint<Entity>>,
      SerializeFieldsKeepPK<Fields>
    >;

/**
 * Converts entity instance to POJO, converting the `Collection`s to arrays and unwrapping the `Reference` wrapper, while respecting the serialization options.
 * This method accepts either a single entity or an array of entities, and returns the corresponding POJO or an array of POJO.
 * To serialize a single entity, you can also use `wrap(entity).serialize()` which handles a single entity only.
 *
 * ```ts
 * const dtos = serialize([user1, user, ...], { exclude: ['id', 'email'], forceObject: true });
 * const [dto2, dto3] = serialize([user2, user3], { exclude: ['id', 'email'], forceObject: true });
 * const dto1 = serialize(user, { exclude: ['id', 'email'], forceObject: true });
 * const dto2 = wrap(user).serialize({ exclude: ['id', 'email'], forceObject: true });
 * ```
 */
export function serialize<
  Entity extends object,
  Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
  Populate extends string = never,
  Exclude extends string = never,
  Fields extends string = never,
  Config extends TypeConfig = never,
>(
  entities: Entity | Entity[],
  options?: SerializeOptions<Entity, Populate, Exclude, Fields>,
):
  | SerializeDTO<
      Naked,
      Populate,
      Exclude,
      CleanTypeConfig<Config>,
      ResolveSerializeFields<Fields, ExtractFieldsHint<Entity>>,
      SerializeFieldsKeepPK<Fields>
    >
  | SerializeDTO<
      Naked,
      Populate,
      Exclude,
      CleanTypeConfig<Config>,
      ResolveSerializeFields<Fields, ExtractFieldsHint<Entity>>,
      SerializeFieldsKeepPK<Fields>
    >[] {
  const prepared = prepareOptions(options ?? {});

  if (Array.isArray(entities)) {
    return entities.map(e => EntitySerializer.serialize(e, prepared)) as any;
  }

  return EntitySerializer.serialize(entities, prepared) as any;
}
