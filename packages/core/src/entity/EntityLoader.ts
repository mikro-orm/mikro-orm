import type {
  AnyEntity,
  AutoPath,
  ConnectionType,
  Dictionary,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  EntityValue,
  FilterKey,
  FilterQuery,
  ObjectQuery,
  PopulateHintOptions,
  PopulateOptions,
} from '../typings.js';
import type { EntityManager } from '../EntityManager.js';
import { QueryHelper } from '../utils/QueryHelper.js';
import { DANGEROUS_PROPERTY_NAMES, Utils } from '../utils/Utils.js';
import { ValidationError } from '../errors.js';
import type { Collection } from './Collection.js';
import {
  LoadStrategy,
  type LockMode,
  type PopulateHint,
  PopulatePath,
  type QueryOrderMap,
  ReferenceKind,
} from '../enums.js';
import { Reference, type ScalarReference } from './Reference.js';
import type { InflightQueryAbortStrategy } from '../connections/Connection.js';
import type { EntityField, FilterOptions, FindOptions, IDatabaseDriver } from '../drivers/IDatabaseDriver.js';
import type { MetadataStorage } from '../metadata/MetadataStorage.js';
import type { Platform } from '../platforms/Platform.js';
import { helper } from './wrap.js';
import type { LoggingOptions } from '../logging/Logger.js';
import { expandDotPaths } from './utils.js';
import { Raw } from '../utils/RawQueryFragment.js';

/** Options for controlling how relations are loaded by the EntityLoader. */
export interface EntityLoaderOptions<Entity, Fields extends string = never, Excludes extends string = never> {
  /** Select specific fields to load (partial loading). */
  fields?: readonly AutoPath<Entity, Fields, `${PopulatePath.ALL}`>[];
  /** Fields to exclude from loading. */
  exclude?: readonly AutoPath<Entity, Excludes>[];
  /** Additional filtering conditions applied to populated relations. */
  where?: FilterQuery<Entity>;
  /** Controls how `where` conditions are applied to populated relations. */
  populateWhere?: PopulateHint | `${PopulateHint}`;
  /** @see FindOptions.populateFilter */
  populateFilter?: ObjectQuery<Entity>;
  /** Ordering for populated relations. */
  orderBy?: QueryOrderMap<Entity> | QueryOrderMap<Entity>[];
  /** Whether to reload already loaded entities. */
  refresh?: boolean;
  /** Whether to validate the populate hint against the entity metadata. */
  validate?: boolean;
  /** Whether to look up eager-loaded relationships automatically. */
  lookup?: boolean;
  /** Whether to convert custom types during hydration. */
  convertCustomTypes?: boolean;
  /** Whether to skip loading lazy scalar properties. */
  ignoreLazyScalarProperties?: boolean;
  /** Filter options to apply when loading relations. */
  filters?: FilterOptions;
  /** Loading strategy to use (select-in, joined, or balanced). */
  strategy?: LoadStrategy | `${LoadStrategy}`;
  /** Lock mode for the query (pessimistic locking). */
  lockMode?: Exclude<LockMode, LockMode.OPTIMISTIC>;
  /** Database schema override. */
  schema?: string;
  /** Connection type (read or write replica). */
  connectionType?: ConnectionType;
  /** Set to `false` to skip the compiled query cache for the queries loading the relations. */
  compiledQueryCache?: boolean;
  /** Logging options for the query. */
  logging?: LoggingOptions;
  /** Per-relation populate overrides (limit, offset, orderBy). */
  populateHints?: Record<string, PopulateHintOptions>;
  /** AbortSignal forwarded to populated relation queries. */
  signal?: AbortSignal;
  /** Cancellation strategy paired with {@link signal}. */
  inflightQueryAbortStrategy?: InflightQueryAbortStrategy;
}

const COLLECTION_OPERATORS = ['$some', '$none', '$every', '$size', '$all'];

/** Responsible for batch-loading entity relations using either select-in or joined loading strategies. */
export class EntityLoader {
  readonly #metadata: MetadataStorage;
  readonly #driver: IDatabaseDriver;
  readonly #em: EntityManager;

  constructor(em: EntityManager) {
    this.#em = em;
    this.#metadata = this.#em.getMetadata();
    this.#driver = this.#em.getDriver();
  }

  /**
   * Loads specified relations in batch.
   * This will execute one query for each relation, that will populate it on all the specified entities.
   */
  async populate<Entity extends object, Fields extends string = never>(
    entityName: EntityName<Entity>,
    entities: Entity[],
    populate: PopulateOptions<Entity>[] | boolean,
    options: EntityLoaderOptions<Entity, Fields>,
  ): Promise<void> {
    if (entities.length === 0 || Utils.isEmpty(populate)) {
      return this.setSerializationContext(entities, populate, options);
    }

    const meta = this.#metadata.find(entityName)!;

    if ((entities as AnyEntity[]).some(e => !e.__helper)) {
      const entity = entities.find(e => !Utils.isEntity(e));
      throw ValidationError.notDiscoveredEntity(entity, meta, 'populate');
    }

    const references = entities.filter(e => !helper(e).isInitialized());
    const visited = ((options as Dictionary).visited ??= new Set<AnyEntity>());
    options.where ??= {} as FilterQuery<Entity>;
    options.orderBy ??= {};
    options.lookup ??= true;
    options.validate ??= true;
    options.refresh ??= false;
    options.convertCustomTypes ??= true;

    if (references.length > 0) {
      await this.populateScalar(meta, references, { ...options, populateWhere: undefined } as any);
    }

    populate = this.normalizePopulate<Entity>(
      entityName,
      populate as true,
      options.strategy as LoadStrategy | undefined,
      options.lookup,
      options.exclude as unknown as string[],
    );
    const invalid = populate.find(({ field }) => !this.#em.canPopulate(entityName, field));

    /* v8 ignore next */
    if (options.validate && invalid) {
      throw ValidationError.invalidPropertyName(entityName, invalid.field);
    }

    this.setSerializationContext(entities, populate, options);

    const addedToVisited: AnyEntity[] = [];

    for (const entity of entities) {
      if (visited.has(entity as AnyEntity)) {
        continue;
      }

      addedToVisited.push(entity as AnyEntity);
      visited.add(entity);
    }

    for (const pop of populate) {
      await this.populateField<Entity>(entityName, entities, pop, options as Required<EntityLoaderOptions<Entity>>);
    }

    // Child-specific relations exist only on child metadata, so the parent-scoped populate loop above skips them (GH #7453).
    if (
      Array.isArray(populate) &&
      populate.some(p => p.all) &&
      meta.inheritanceType === 'tpt' &&
      meta.tptChildren?.length
    ) {
      const byType = new Map<EntityMetadata, Entity[]>();

      for (const entity of entities) {
        const entityMeta = helper(entity).__meta;

        if (entityMeta !== meta) {
          const group = byType.get(entityMeta);
          if (group) {
            group.push(entity);
          } else {
            byType.set(entityMeta, [entity]);
          }
        }
      }

      for (const [childMeta, group] of byType) {
        await this.populate(childMeta.class as EntityName<Entity>, group, true, {
          ...options,
          lookup: false,
          validate: false,
        });
      }
    }

    for (const entity of addedToVisited) {
      visited.delete(entity);
    }
  }

  /** Normalizes populate hints into a structured array of PopulateOptions, expanding dot paths and eager relations. */
  normalizePopulate<Entity>(
    entityName: EntityName<Entity>,
    populate: (PopulateOptions<Entity> | boolean)[] | PopulateOptions<Entity> | boolean,
    strategy?: LoadStrategy,
    lookup = true,
    exclude?: string[],
  ): PopulateOptions<Entity>[] {
    const meta = this.#metadata.find(entityName)!;
    let normalized = Utils.asArray(populate).map(field => {
      // oxfmt-ignore
      return typeof field === 'boolean' || field.field === PopulatePath.ALL ? { all: !!field, field: meta.primaryKeys[0] } as PopulateOptions<Entity> : field;
    });

    if (normalized.some(p => p.all)) {
      normalized = this.lookupAllRelationships(entityName);
    }

    // convert nested `field` with dot syntax to PopulateOptions with `children` array
    expandDotPaths(meta, normalized, true);

    if (lookup && populate !== false) {
      normalized = this.lookupEagerLoadedRelationships(entityName, normalized, strategy, '', [], exclude);

      // convert nested `field` with dot syntax produced by eager relations
      expandDotPaths(meta, normalized, true);
    }

    // merge same fields
    return this.mergeNestedPopulate(normalized);
  }

  private setSerializationContext<Entity extends object, Fields extends string = never>(
    entities: Entity[],
    populate: PopulateOptions<Entity>[] | boolean,
    options: EntityLoaderOptions<Entity, Fields>,
  ): void {
    for (const entity of entities) {
      helper(entity).setSerializationContext({
        populate,
        fields: options.fields,
        exclude: options.exclude,
      } as any);
    }
  }

  /**
   * Merge multiple populates for the same entity with different children. Also skips `*` fields, those can come from
   * partial loading hints (`fields`) that are used to infer the `populate` hint if missing.
   */
  private mergeNestedPopulate<Entity>(populate: PopulateOptions<Entity>[]): PopulateOptions<Entity>[] {
    const tmp = populate.reduce(
      (ret, item) => {
        /* v8 ignore next */
        if (item.field === PopulatePath.ALL || DANGEROUS_PROPERTY_NAMES.includes(item.field as string)) {
          return ret;
        }

        if (!Object.hasOwn(ret, item.field)) {
          ret[item.field] = item;
          return ret;
        }

        if (!ret[item.field].children && item.children) {
          ret[item.field].children = item.children;
        } else if (ret[item.field].children && item.children) {
          ret[item.field].children!.push(...item.children);
        }

        return ret;
      },
      {} as Dictionary<PopulateOptions<Entity>>,
    );

    return Object.values(tmp).map(item => {
      if (item.children) {
        item.children = this.mergeNestedPopulate(item.children);
      }

      return item;
    });
  }

  /**
   * preload everything in one call (this will update already existing references in IM)
   */
  private async populateMany<Entity extends object>(
    entityName: EntityName<Entity>,
    entities: Entity[],
    populate: PopulateOptions<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
  ): Promise<AnyEntity[]> {
    const [field, ref] = populate.field.split(':', 2) as [EntityKey<Entity>, string | undefined];
    const meta = this.#metadata.find<Entity>(entityName)!;
    const prop = meta.properties[field];

    if (prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner && !this.#driver.getPlatform().usesPivotTable()) {
      const filtered = entities.filter(e => !(e[prop.name] as Collection<any>)?.isInitialized());

      if (filtered.length > 0) {
        await this.populateScalar(meta, filtered, { ...options, fields: [prop.name] as any });
      }
    }

    if (prop.kind === ReferenceKind.SCALAR && prop.lazy) {
      const filtered = entities.filter(
        e =>
          options.refresh ||
          (prop.ref ? !(e[prop.name] as ScalarReference<any>)?.isInitialized() : e[prop.name] === undefined),
      );

      if (options.ignoreLazyScalarProperties || filtered.length === 0) {
        return entities as AnyEntity[];
      }

      await this.populateScalar(meta, filtered, { ...options, fields: [prop.name] as any });

      return entities as AnyEntity[];
    }

    if (prop.kind === ReferenceKind.EMBEDDED) {
      return [];
    }

    const filtered = this.filterCollections<Entity>(entities, field, options, ref);
    const innerOrderBy = Utils.asArray(options.orderBy)
      .filter(
        orderBy =>
          (Array.isArray(orderBy[prop.name]) && (orderBy[prop.name] as unknown[]).length > 0) ||
          Utils.isObject(orderBy[prop.name]),
      )
      .flatMap(orderBy => orderBy[prop.name]);
    const where = await this.extractChildCondition(options, prop);
    const mergedOrderBy = populate.orderBy ? Utils.asArray(populate.orderBy) : innerOrderBy;

    if (prop.kind === ReferenceKind.MANY_TO_MANY && this.#driver.getPlatform().usesPivotTable()) {
      const pivotOrderBy = QueryHelper.mergeOrderBy<Entity>(mergedOrderBy, prop.orderBy, prop.targetMeta?.orderBy);
      const res = await this.findChildrenFromPivotTable<Entity>(filtered, prop, options, pivotOrderBy, populate, !!ref);
      return Utils.flatten(res);
    }

    if (prop.polymorphic && prop.polymorphTargets) {
      return this.populatePolymorphic<Entity>(entities, prop, options, !!ref);
    }
    const unvisited: Entity[] = (options as Dictionary).filtered ?? entities;
    const { items, partial, partitions } = await this.findChildren<Entity>(
      unvisited,
      prop,
      populate,
      {
        ...options,
        where,
        orderBy: mergedOrderBy,
      },
      !!(ref || prop.mapToPk),
    );
    const hasLimit = populate.limit != null;
    const isPartial = partial || hasLimit;
    const customOrder = mergedOrderBy.length > 0 || !!prop.orderBy || !!prop.targetMeta?.orderBy;

    if (partitions) {
      this.initializePartitions<Entity>(filtered, items, field, partitions);
      return items;
    }

    // already visited entities are not part of the query, so their collections must not be marked as loaded
    const queried = new Set(unvisited);
    const owners = filtered.filter(e => queried.has(e));
    this.initializeCollections<Entity>(owners, prop, field, items, customOrder, isPartial, hasLimit);

    return items;
  }

  private async populateScalar<Entity extends object>(
    meta: EntityMetadata<Entity>,
    filtered: Entity[],
    options: Required<EntityLoaderOptions<Entity>>,
    key?: string,
  ) {
    const pk = (key ?? Utils.getPrimaryKeyHash(meta.primaryKeys)) as FilterKey<Entity>;
    const ids = Utils.unique(
      filtered.map(e => (key ? (e as Dictionary)[key] : Utils.getPrimaryKeyValues(e, meta, true))),
    );
    const where = this.mergePrimaryCondition<Entity>(
      ids as Entity[],
      pk,
      options,
      meta,
      this.#metadata,
      this.#driver.getPlatform(),
    );
    const { refresh, filters, convertCustomTypes, lockMode, strategy, populateWhere, connectionType, logging, fields } =
      options;

    await this.#em.find(meta.class, where as any, {
      refresh: refresh && !(options as Dictionary).keepLoaded,
      filters,
      convertCustomTypes,
      lockMode,
      strategy,
      populateWhere,
      connectionType,
      compiledQueryCache: options.compiledQueryCache,
      logging,
      fields: fields as never[],
      populate: [],
    });
  }

  private async populatePolymorphic<Entity extends object>(
    entities: Entity[],
    prop: EntityProperty<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
    ref: boolean,
  ): Promise<AnyEntity[]> {
    const ownerMeta = this.#metadata.get(entities[0].constructor);

    // Separate entities: those with loaded refs vs those needing FK load
    const toPopulate: Entity[] = [];
    const needsFkLoad: Entity[] = [];

    for (const entity of entities) {
      const refValue = entity[prop.name];

      // a `targetKey` reference is identified by its key, it might not have the PK yet
      if (refValue && helper(refValue).getTargetKeyValue(prop.targetKey) != null) {
        if (
          (ref && !options.refresh) || // :ref hint - already have reference
          (!ref && helper(refValue).__initialized && !options.refresh) // already loaded
        ) {
          continue;
        }
        toPopulate.push(entity);
      } else if (refValue == null && !prop.object && !helper(entity).__loadedProperties.has(prop.name)) {
        // FK columns weren't loaded (partial loading) — need to re-fetch them.
        // If the property IS in __loadedProperties, the FK was loaded and is genuinely null.
        // Object-embedded virtual props are skipped — they are populated via the embeddable instance.
        needsFkLoad.push(entity);
      }
    }

    // Load FK columns using populateScalar pattern
    if (needsFkLoad.length > 0) {
      await this.populateScalar(ownerMeta, needsFkLoad, {
        ...options,
        fields: [...ownerMeta.primaryKeys, prop.name] as any,
      });

      // After loading FKs, add to toPopulate if not using :ref hint
      if (!ref) {
        for (const entity of needsFkLoad) {
          const refValue = entity[prop.name] as object | undefined;
          if (refValue && helper(refValue).getTargetKeyValue(prop.targetKey) != null) {
            toPopulate.push(entity);
          }
        }
      }
    }

    if (toPopulate.length === 0) {
      return [];
    }

    // Group references by target class for batch loading
    const groups = new Map<string, AnyEntity[]>();
    for (const entity of toPopulate) {
      const refValue = Reference.unwrapReference(entity[prop.name] as AnyEntity);
      const discriminator = QueryHelper.findDiscriminatorValue(prop.discriminatorMap!, helper(refValue).__meta.class)!;
      const group = groups.get(discriminator) ?? [];
      group.push(refValue);
      groups.set(discriminator, group);
    }

    // Load each group concurrently - identity map handles merging with existing references
    const allItems: AnyEntity[] = [];

    await Promise.all(
      [...groups].map(async ([discriminator, children]) => {
        const targetMeta = this.#metadata.find(prop.discriminatorMap![discriminator])!;
        await this.populateScalar(targetMeta, children as any[], options as any, prop.targetKey);
        allItems.push(...children);
      }),
    );

    return allItems;
  }

  private initializeCollections<Entity extends object>(
    filtered: Entity[],
    prop: EntityProperty,
    field: keyof Entity,
    children: AnyEntity[],
    customOrder: boolean,
    partial: boolean,
    readonly?: boolean,
  ): void {
    if (prop.kind === ReferenceKind.ONE_TO_MANY) {
      this.initializeOneToMany<Entity>(filtered, children, prop, field, partial, readonly);
    }

    if (prop.kind === ReferenceKind.MANY_TO_MANY && !this.#driver.getPlatform().usesPivotTable()) {
      this.initializeManyToMany<Entity>(filtered, children, prop, field, customOrder, partial, readonly);
    }
  }

  private initializeOneToMany<Entity extends object>(
    filtered: Entity[],
    children: AnyEntity[],
    prop: EntityProperty,
    field: keyof Entity,
    partial: boolean,
    readonly?: boolean,
  ): void {
    const ownerProp = prop.targetMeta!.properties[prop.mappedBy];
    const targetKey = ownerProp.targetKey;
    const map: Dictionary<Entity[]> = {};
    // when the owning side targets a non-PK column, group by that value on both sides
    const parentKey = (entity: AnyEntity) => helper(entity).getSerializedTargetKey(targetKey);

    for (const entity of filtered) {
      map[parentKey(entity)] = [];
    }

    for (const child of children) {
      const fk = child.__helper.__data[prop.mappedBy] ?? child[prop.mappedBy];

      // check for `null`/`undefined` explicitly, the FK can be a falsy raw PK value like `0` (e.g. with `mapToPk`)
      if (fk != null) {
        let key: string;

        if (targetKey) {
          // `fk` is the owner reference (resolve its targetKey) unless the relation maps to the raw PK value
          key = Utils.isEntity(fk, true) ? helper(fk).getSerializedTargetKey(targetKey) : '' + fk;
        } else {
          key = helper(
            ownerProp.mapToPk ? this.#em.getReference(prop.targetMeta!.class, fk) : fk,
          ).getSerializedPrimaryKey();
        }

        map[key]?.push(child as Entity);
      }
    }

    for (const entity of filtered) {
      (entity[field] as unknown as Collection<Entity>).hydrate(map[parentKey(entity)], undefined, partial, readonly);
    }
  }

  private initializeManyToMany<Entity>(
    filtered: Entity[],
    children: AnyEntity[],
    prop: EntityProperty<Entity>,
    field: keyof Entity,
    customOrder: boolean,
    partial: boolean,
    readonly?: boolean,
  ): void {
    if (prop.mappedBy) {
      // group children by owner in one pass
      const map = new Map<AnyEntity, AnyEntity[]>(filtered.map(entity => [entity as AnyEntity, []]));

      for (const child of children) {
        for (const owner of (child[prop.mappedBy] as Collection<AnyEntity>).getItems(false)) {
          map.get(owner)?.push(child);
        }
      }

      for (const entity of filtered) {
        (entity[field] as Collection<AnyEntity>).hydrate(map.get(entity as AnyEntity)!, true, partial, readonly);
      }
    } else {
      // owning side of M:N without pivot table needs to be reordered
      const childIndex = new Map(children.map((child, idx) => [child, idx]));

      for (const entity of filtered) {
        // keep the order of references, or the order of loaded children when a custom order is used
        const items = (entity[prop.name] as Collection<AnyEntity>).getItems(false).filter(item => childIndex.has(item));

        if (customOrder) {
          items.sort((a, b) => childIndex.get(a)! - childIndex.get(b)!);
        }

        (entity[field] as Collection<AnyEntity>).hydrate(items, true, partial, readonly);
      }
    }
  }

  private initializePartitions<Entity>(
    filtered: Entity[],
    children: AnyEntity[],
    field: keyof Entity,
    partitions: [owner: unknown, child: unknown][],
  ): void {
    // a child belongs only to the owners whose slice returned it, not to every owner in its array
    const key = (entity: unknown) => helper(entity as AnyEntity).getSerializedPrimaryKey();
    const owners = new Map(filtered.map(entity => [key(entity), [] as AnyEntity[]]));
    const items = new Map(children.map(child => [key(child), child]));

    for (const [owner, child] of partitions) {
      owners.get('' + owner)?.push(items.get('' + child)!);
    }

    for (const entity of filtered) {
      (entity[field] as Collection<AnyEntity>).hydrate(owners.get(key(entity))!, true, true, true);
    }
  }

  private async findChildren<Entity extends object>(
    entities: Entity[],
    prop: EntityProperty<Entity>,
    populate: PopulateOptions<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
    ref: boolean,
  ): Promise<{ items: AnyEntity[]; partial: boolean; partitions?: [owner: unknown, child: unknown][] }> {
    const children = Utils.unique(this.getChildReferences<Entity>(entities, prop, options, ref, populate));
    const meta = prop.targetMeta!;
    // When targetKey is set, use it for FK lookup instead of the PK
    let fk: string | string[] = prop.targetKey ?? Utils.getPrimaryKeyHash(meta.primaryKeys);
    let schema: string | undefined = options.schema;
    const childFilter = options.populateFilter ? await this.extractChildPopulateFilter(options, prop) : undefined;
    // conditions on the populated entity itself have no sink in the child query (the joined strategy puts
    // them on the join), only the nested relation ones can be forwarded as its own `populateFilter`
    const [ownFilter, nestedFilter] = this.splitPopulateFilter(childFilter, meta);
    const partial = !Utils.isEmpty(prop.where) || !Utils.isEmpty(options.where) || !!ownFilter;
    let polymorphicOwnerProp: EntityProperty | undefined;
    const ownerProp =
      prop.kind === ReferenceKind.ONE_TO_MANY || (prop.kind === ReferenceKind.MANY_TO_MANY && !prop.owner)
        ? meta.properties[prop.mappedBy]
        : undefined;

    if (ownerProp) {
      if (ownerProp.polymorphic && ownerProp.fieldNames.length >= 2) {
        const idColumns = ownerProp.fieldNames.slice(1);
        fk = idColumns.length === 1 ? idColumns[0] : idColumns;
        polymorphicOwnerProp = ownerProp;
      } else {
        fk = ownerProp.name;
      }
    }

    if (prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner && (!ref || (!prop.mapToPk && !populate.filter))) {
      children.length = 0;
      fk = meta.properties[prop.mappedBy].name;
      children.push(...(this.filterByReferences(entities, prop, options, ref) as AnyEntity[]));
    }

    if (children.length === 0) {
      return { items: [], partial };
    }

    if (!schema && [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(prop.kind)) {
      schema = children.find(e => e.__helper!.__schema)?.__helper!.__schema;
    }

    // for inverse sides the `targetKey` lives on the owning property, otherwise on the prop itself
    const targetKey = prop.targetKey ?? ownerProp?.targetKey;
    const ids = Utils.unique(children.map(e => e.__helper.getTargetKeyValue(targetKey)));
    let where: FilterQuery<Entity>;

    if (polymorphicOwnerProp && Array.isArray(fk)) {
      const conditions = ids.map(id => {
        const pkValues = Object.values(id as Record<string, unknown>);
        return Object.fromEntries(fk.map((col, idx) => [col, pkValues[idx]]));
      });
      where = (conditions.length === 1 ? conditions[0] : { $or: conditions }) as FilterQuery<Entity>;
    } else {
      where = this.mergePrimaryCondition<Entity>(
        ids,
        fk as FilterKey<Entity>,
        options,
        meta,
        this.#metadata,
        this.#driver.getPlatform(),
      );
    }

    if (polymorphicOwnerProp) {
      const parentMeta = this.#metadata.find(entities[0].constructor)!;
      const discriminatorValue =
        QueryHelper.findDiscriminatorValue(polymorphicOwnerProp.discriminatorMap!, parentMeta.class) ??
        parentMeta.tableName;
      const discriminatorColumn = polymorphicOwnerProp.fieldNames[0];
      where = { $and: [where, { [discriminatorColumn]: discriminatorValue }] } as FilterQuery<Entity>;
    }

    const fields = this.buildFields(options.fields, prop, ref) as any;

    /* eslint-disable prefer-const */
    let { refresh, filters, convertCustomTypes, lockMode, strategy, populateWhere, connectionType, logging } = options;
    /* eslint-enable prefer-const */

    // `populateWhere` is typed as required via `Required<EntityLoaderOptions>`, but `em.populate(...)`
    // forwards user-supplied options without filling it in — keep the runtime default.
    populateWhere ??= 'infer';

    if (typeof populateWhere === 'object') {
      populateWhere = await this.extractChildCondition({ where: populateWhere } as any, prop);
    }

    if (!Utils.isEmpty(prop.where) || Raw.hasObjectFragments(prop.where)) {
      where = { $and: [where, prop.where] } as FilterQuery<Entity>;
    }

    if (ownFilter) {
      where = { $and: [where, ownFilter] } as FilterQuery<Entity>;
    }

    const orderBy = QueryHelper.mergeOrderBy(options.orderBy, prop.orderBy);

    const { keepLoaded } = options as Dictionary;
    // for inverse sides `children` are the already visited owners, so refresh only the items here,
    // the nested relations are refreshed when `populateField` descends to them, which is guarded against cycles
    const refreshInverse = refresh && !!prop.mappedBy && !keepLoaded;
    const findOptions: Dictionary = {
      filters,
      convertCustomTypes,
      lockMode,
      populateWhere,
      populateFilter: nestedFilter,
      logging,
      orderBy,
      // with `populate: *`, the relation needs to be initialized before descending, so cyclic data won't loop endlessly
      populate: refreshInverse ? [] : ((populate.children as never) ?? []),
      exclude: Array.isArray(options.exclude)
        ? (Utils.extractChildElements(options.exclude, prop.name) as any)
        : options.exclude,
      strategy,
      fields,
      schema,
      connectionType,
      compiledQueryCache: options.compiledQueryCache,
      signal: options.signal,
      inflightQueryAbortStrategy: options.inflightQueryAbortStrategy,
      // @ts-ignore not a public option, will be propagated to the populate call
      refresh: refreshInverse || (refresh && !children.every(item => options.visited.has(item))),
      // @ts-ignore not a public option, will be propagated to the populate call
      visited: options.visited,
      // @ts-ignore not a public option, will be propagated to the populate call
      keepLoaded,
    };

    if (populate.limit != null) {
      // the owners of an M:N without a pivot table are stored as an array, the driver slices per owner
      const owners = prop.kind === ReferenceKind.MANY_TO_MANY && ownerProp ? ids : undefined;
      findOptions._partitionLimit = { partitionBy: fk, limit: populate.limit, offset: populate.offset, owners };

      // a cached result would not carry the per-owner partitions the driver writes back
      if (owners) {
        findOptions.cache = false;
      }
    }

    const items = await this.#em.find(meta.class, where, findOptions);

    // For targetKey relations, wire up loaded entities to parent references
    // This is needed because the references were created under alternate key,
    // but loaded entities are stored under PK, so they don't automatically merge
    if (prop.targetKey && [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(prop.kind)) {
      const itemsByKey = new Map<string, AnyEntity>();
      for (const item of items) {
        itemsByKey.set(helper(item).getSerializedTargetKey(prop.targetKey), item);
      }

      for (const entity of entities) {
        const ref = entity[prop.name] as AnyEntity;
        /* v8 ignore next */
        if (!ref) {
          continue;
        }

        const keyValue = helper(ref).getSerializedTargetKey(prop.targetKey);
        const loadedItem = itemsByKey.get(keyValue);

        if (loadedItem) {
          entity[prop.name] = (
            Reference.isReference(ref) ? Reference.create(loadedItem) : loadedItem
          ) as EntityValue<Entity>;
        }
      }
    }

    // a missing target row means an orphaned reference, unless the query was narrowed by a populate condition
    if (
      [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(prop.kind) &&
      items.length !== children.length &&
      Utils.isEmpty(options.where)
    ) {
      const ownerMeta = helper(entities[0]).__meta;
      const nullVal = (ownerMeta.forceUndefined ?? this.#em.config.get('forceUndefined')) ? undefined : null;
      const itemsMap = new Set<string>();
      const childrenMap = new Set<string>();
      // `e` may be an unresolved reference here, so read the targetKey value directly instead of
      // resolving it through the entity — that keeps orphaned references (missing target row) intact
      const getKey = (e: AnyEntity) => (prop.targetKey ? '' + e[prop.targetKey] : helper(e).getSerializedPrimaryKey());

      for (const item of items) {
        /* v8 ignore next */
        itemsMap.add(getKey(item));
      }

      for (const child of children) {
        childrenMap.add(getKey(child));
      }

      const isInverseOneToOne = prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner;

      for (const entity of entities) {
        const ref = entity[prop.name] as AnyEntity | null | undefined;

        if (ref == null) {
          // an inverse 1:1 with no matching row is resolved as empty, mark it so it is not queried again
          if (isInverseOneToOne && !partial && childrenMap.has(getKey(entity as AnyEntity))) {
            entity[prop.name] = nullVal as EntityValue<Entity>;
            helper(entity).__loadedProperties.add(prop.name);
          }

          continue;
        }

        const refKey = getKey(ref);
        // For 1:1 inverse, `children` contains parent entities, so `childrenMap`
        // has parent PKs — match against the entity's own PK, not the referenced entity's PK.
        const childKey = isInverseOneToOne ? getKey(entity as AnyEntity) : refKey;

        if (childrenMap.has(childKey) && !itemsMap.has(refKey)) {
          entity[prop.name] = nullVal as EntityValue<Entity>;
          helper(entity).__originalEntityData![prop.name] = null;
        }
      }
    }

    for (const item of items) {
      if (ref && !helper(item).__onLoadFired) {
        helper(item).__initialized = false;
        this.#em.getUnitOfWork().unmarkAsLoaded(item);
      }
    }

    return { items, partial, partitions: findOptions._partitionLimit?.partitions };
  }

  private mergePrimaryCondition<Entity extends object>(
    ids: Entity[],
    pk: FilterKey<Entity>,
    options: EntityLoaderOptions<Entity>,
    meta: EntityMetadata,
    metadata: MetadataStorage,
    platform: Platform,
  ): FilterQuery<Entity> {
    const cond1 = QueryHelper.processWhere<Entity>({
      where: { [pk]: { $in: ids } } as FilterQuery<Entity>,
      entityName: meta.class,
      metadata,
      platform,
      convertCustomTypes: !options.convertCustomTypes,
    });
    const where = { ...options.where } as Dictionary;
    Utils.dropUndefinedProperties(where);

    return where[pk] ? ({ $and: [cond1, where] } as FilterQuery<any>) : { ...cond1, ...where };
  }

  private async populateField<Entity extends object>(
    entityName: EntityName<Entity>,
    entities: Entity[],
    populate: PopulateOptions<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
  ): Promise<void> {
    const field = populate.field.split(':')[0] as EntityKey<Entity>;
    const prop = this.#metadata.find(entityName)!.properties[field] as EntityProperty<Entity>;

    if (prop.kind === ReferenceKind.SCALAR && !prop.lazy) {
      return;
    }

    options = { ...options, filters: QueryHelper.mergePropertyFilters(prop.filters, options.filters)! };
    // collections with unflushed changes, their items would be lost when reloading
    const dirty = options.refresh
      ? []
      : entities
          .map(e => e[field] as Collection<AnyEntity>)
          .filter(coll => Utils.isCollection(coll) && coll.isDirty())
          .map(coll => [coll, coll.getItems(false), coll.getSnapshot()] as const);
    // grouped by type, as a polymorphic collection can hold references of several entity types
    const references = new Map<EntityMetadata, AnyEntity[]>();

    for (const [, items] of populate.field.includes(':') ? [] : dirty) {
      for (const item of items.filter(i => !helper(i).__initialized)) {
        const group = references.get(helper(item).__meta) ?? [];
        group.push(item);
        references.set(helper(item).__meta, group);
      }
    }

    // loading the references directly keeps an initialized collection from being reloaded
    for (const [meta, items] of references) {
      await this.populateScalar(meta, items, {
        ...options,
        where: {},
        populateWhere: undefined,
        fields: this.buildFields(options.fields as any, prop),
      } as any);
    }

    const populated = await this.populateMany<Entity>(entityName, entities, populate, options);

    for (const [coll, items, snapshot] of dirty) {
      // partially loaded collections can be readonly
      if (coll.isPartial()) {
        continue;
      }

      const kept = new Set(items);
      // only the diff against the snapshot is restored, a missing snapshot means the collection was overridden via `set()`
      const known = snapshot && new Set(snapshot);
      const lost = items.filter(item => !coll.contains(item, false) && !known?.has(item));
      const removed = coll.getItems(false).filter(item => !kept.has(item) && (!known || known.has(item)));

      if (lost.length > 0) {
        coll.add(lost);
      }

      if (removed.length > 0) {
        coll.remove(removed);
      }
    }

    if (!populate.children && !populate.all) {
      return;
    }

    const children: Entity[] = [];

    for (const entity of entities) {
      const ref = entity[field] as unknown;

      if (Utils.isEntity<Entity>(ref)) {
        children.push(ref);
      } else if (Reference.isReference<Entity>(ref)) {
        children.push(ref.unwrap());
      } else if (Utils.isCollection<Entity>(ref)) {
        children.push(...ref.getItems(false));
      } else if (ref && prop.kind === ReferenceKind.EMBEDDED) {
        // plain objects assigned to an embedded property have no helper
        children.push(...Utils.asArray(ref as AnyEntity).filter(e => e.__helper));
      }
    }

    if (populated.length === 0 && !populate.children) {
      // Populate child-specific relations for TPT entities already in the identity map (GH #7529).
      // Pass a sentinel hint so the existing TPT child handling in `populate()` does the real work.
      if (populate.all && prop.targetMeta?.inheritanceType === 'tpt') {
        const visited = (options as Dictionary).visited as Set<AnyEntity>;
        const pending = Utils.unique(children).filter(
          c => helper(c as AnyEntity).__meta !== prop.targetMeta && !visited.has(c as AnyEntity),
        );

        if (pending.length > 0) {
          const hint = [
            { field: prop.targetMeta.primaryKeys[0], strategy: LoadStrategy.SELECT_IN, all: true },
          ] as PopulateOptions<Entity>[];
          await this.populate(prop.targetMeta.class as EntityName<Entity>, pending as Entity[], hint, {
            ...options,
            lookup: false,
            validate: false,
          });
        }
      }

      return;
    }

    const fields = this.buildFields(options.fields as any, prop) as typeof options.fields;
    const innerOrderBy = Utils.asArray(options.orderBy)
      .filter(orderBy => Utils.isObject(orderBy[prop.name]))
      .map(orderBy => orderBy[prop.name]);
    const { refresh, filters, ignoreLazyScalarProperties, populateWhere, connectionType, logging, schema } = options;
    // oxfmt-ignore
    const exclude = Array.isArray(options.exclude) ? (Utils.extractChildElements(options.exclude, prop.name) as any) : options.exclude;
    const visited = (options as Dictionary).visited;

    for (const entity of entities) {
      visited.delete(entity);
    }

    const unique = Utils.unique(children);
    const filtered = unique.filter(e => !visited.has(e));

    for (const entity of entities) {
      visited.add(entity);
    }

    if (!prop.targetMeta) {
      return;
    }

    const populateChildren = async (targetMeta: EntityMetadata, items: Entity[]) => {
      await this.populate<Entity>(targetMeta.class, items, populate.children ?? (populate.all as any), {
        where: (await this.extractChildCondition(options, prop, false)) as FilterQuery<Entity>,
        orderBy: innerOrderBy as QueryOrderMap<Entity>[],
        fields,
        exclude,
        validate: false,
        lookup: false,
        filters,
        ignoreLazyScalarProperties,
        populateWhere,
        populateFilter: options.populateFilter
          ? ((await this.extractChildPopulateFilter(options, prop)) as ObjectQuery<Entity>)
          : undefined,
        connectionType,
        compiledQueryCache: options.compiledQueryCache,
        logging,
        schema,
        // @ts-ignore not a public option, will be propagated to the populate call
        refresh: refresh && !filtered.every(item => options.visited.has(item)),
        // @ts-ignore not a public option, will be propagated to the populate call
        visited: options.visited,
        // @ts-ignore not a public option, will be propagated to the populate call
        keepLoaded: options.keepLoaded,
        // @ts-ignore not a public option
        filtered,
      });
    };

    if (prop.polymorphic && prop.polymorphTargets) {
      await Promise.all(
        prop.polymorphTargets.map(async targetMeta => {
          const targetChildren = unique.filter(child => {
            const childMeta = helper(child).__meta;
            // Use root.className for TPT entities: a Dog (root: Animal) should match
            // targetMeta Animal. For non-TPT entities, root === self.
            return childMeta.root.className === targetMeta.root.className;
          });
          if (targetChildren.length > 0) {
            await populateChildren(targetMeta, targetChildren);
          }
        }),
      );
    } else {
      await populateChildren(prop.targetMeta, unique);
    }
  }

  /** @internal */
  async findChildrenFromPivotTable<Entity extends object>(
    filtered: Entity[],
    prop: EntityProperty<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
    orderBy?: QueryOrderMap<Entity>[],
    populate?: PopulateOptions<Entity>,
    pivotJoin?: boolean,
  ): Promise<AnyEntity[][]> {
    const ids = (filtered as AnyEntity[]).map(e => e.__helper!.__primaryKeys);
    const refresh = options.refresh;
    let where = await this.extractChildCondition(options, prop, true);
    const fields = this.buildFields(options.fields as any, prop) as typeof options.fields;
    // oxfmt-ignore
    const exclude = Array.isArray(options.exclude) ? Utils.extractChildElements(options.exclude, prop.name) : options.exclude;
    const populateFilter = options.populateFilter ? await this.extractChildPopulateFilter(options, prop) : undefined;
    const options2 = { ...options, fields, exclude, populateFilter } as unknown as FindOptions<Entity, any, any, any> &
      Dictionary;
    (['limit', 'offset', 'first', 'last', 'before', 'after', 'overfetch'] as const).forEach(
      prop => delete options2[prop],
    );
    options2.populate = populate?.children ?? [];

    if (populate?.limit != null) {
      options2._partitionLimit = {
        limit: populate.limit,
        offset: populate.offset,
      };
    }

    if (!Utils.isEmpty(prop.where)) {
      where = { $and: [where, prop.where] } as FilterQuery<Entity>;
    }

    const map = await this.#em.withSessionContext(this.#em.getTransactionContext(), ctx =>
      this.#driver.loadFromPivotTable<any, any>(prop, ids, where, orderBy, ctx, options2, pivotJoin),
    );
    const children: AnyEntity[][] = [];
    const isUnionTargetMN = QueryHelper.isUnionTargetPolymorphic(prop);

    for (let i = 0; i < filtered.length; i++) {
      const entity = filtered[i] as AnyEntity;
      const items = map[Utils.getPrimaryKeyHash(ids[i] as string[])].map(item => {
        if (pivotJoin) {
          return this.#em.getReference(prop.targetMeta!.class, item, {
            convertCustomTypes: true,
            schema: options.schema ?? this.#em.config.get('schema'),
          });
        }

        // Union-target items carry their concrete class via `constructor` — dispatch to the right factory call.
        const targetClass =
          isUnionTargetMN && (item as Dictionary).constructor !== Object
            ? ((item as Dictionary).constructor as EntityName<any>)
            : prop.targetMeta!.class;
        const entity = this.#em.getEntityFactory().create(targetClass, item, {
          refresh,
          merge: true,
          convertCustomTypes: true,
          schema: options.schema ?? this.#em.config.get('schema'),
        });
        // the factory already registered the snapshot, the raw row is not comparable
        return this.#em.getUnitOfWork().register(entity as AnyEntity, undefined, { loaded: true });
      });
      const hasLimit = populate?.limit != null;
      (entity[prop.name] as unknown as Collection<AnyEntity>).hydrate(
        items,
        true,
        hasLimit,
        hasLimit,
        Utils.isEmpty(where),
      );
      children.push(items);
    }

    return children;
  }

  private async extractChildCondition<Entity>(
    options: Required<EntityLoaderOptions<Entity>>,
    prop: EntityProperty<Entity>,
    filters = false,
  ) {
    const where = options.where as Dictionary;
    // shallow copy, the operator normalization below must not mutate the caller's condition
    const subCond = Utils.isPlainObject(where[prop.name]) ? { ...(where[prop.name] as Dictionary) } : {};
    const meta2 = prop.targetMeta!;
    const pk = Utils.getPrimaryKeyHash(meta2.primaryKeys);
    // `$not` wrapping entity conditions stays on the target entity, only operators on the relation itself map to its PK
    const isRelationOperator = (key: string | symbol, value: unknown) => {
      if (key === '$not' && Utils.isPlainObject(value)) {
        return Utils.getObjectQueryKeys(value).every(k => Utils.isOperator(k, false));
      }

      return Utils.isOperator(key, false);
    };

    ['$and', '$or'].forEach(op => {
      if (where[op]) {
        const child = where[op]
          .map((cond: Dictionary) => cond[prop.name])
          .filter(
            (sub: unknown) =>
              sub != null &&
              !(
                Utils.isPlainObject(sub) &&
                Utils.getObjectQueryKeys(sub).every(key => isRelationOperator(key, (sub as Dictionary)[key as string]))
              ),
          )
          .map((cond: Dictionary) => {
            if (Utils.isPrimaryKey(cond)) {
              return { [pk]: cond };
            }

            return cond;
          });

        // partial extraction from `$or` is unsound — the parent may have matched via a dropped branch
        if (child.length > 0 && (op === '$and' || child.length === where[op].length)) {
          subCond[op] = child;
        }
      }
    });

    // collection operators constrain the owning entity, they say nothing about which items to populate
    COLLECTION_OPERATORS.forEach(op => delete subCond[op]);
    const operators = Object.keys(subCond).filter(key => isRelationOperator(key, subCond[key]));

    if (operators.length > 0) {
      subCond[pk] = Utils.isPlainObject(subCond[pk]) ? { ...subCond[pk] } : (subCond[pk] ?? {});
      operators.forEach(op => {
        subCond[pk][op] = subCond[op];
        delete subCond[op];
      });
    }

    if (filters) {
      return this.#em.applyFilters(meta2.class, subCond, options.filters, 'read', options);
    }

    return subCond;
  }

  /** Extracts the part of `options.populateFilter` that applies to the given relation. */
  private async extractChildPopulateFilter<Entity>(
    options: Required<EntityLoaderOptions<Entity>>,
    prop: EntityProperty<Entity>,
  ) {
    const filter = await this.extractChildCondition({ ...options, where: options.populateFilter } as any, prop);

    return Utils.isEmpty(filter) ? undefined : (filter as Dictionary);
  }

  /** Splits an extracted populate filter into the conditions on the populated entity and those on its own relations. */
  private splitPopulateFilter(filter: Dictionary | undefined, meta: EntityMetadata) {
    if (!filter) {
      return [undefined, undefined] as const;
    }

    const own: Dictionary = {};
    const nested: Dictionary = {};

    for (const key of Object.keys(filter)) {
      const target = meta.relations.some(rel => rel.name === key) ? nested : own;
      target[key] = filter[key];
    }

    return [Utils.isEmpty(own) ? undefined : own, Utils.isEmpty(nested) ? undefined : nested] as const;
  }

  private buildFields<Entity>(
    fields: readonly EntityField<Entity>[] = [],
    prop: EntityProperty<Entity>,
    ref?: boolean,
  ): readonly EntityField<Entity>[] | undefined {
    if (ref) {
      fields = prop.targetMeta!.primaryKeys.map(
        targetPkName => `${prop.name}.${targetPkName}`,
      ) as EntityField<Entity>[];
    }

    const ret = fields.reduce((ret, f) => {
      if (Utils.isPlainObject(f)) {
        Utils.keys(f)
          .filter(ff => ff === prop.name)
          .forEach(ff => ret.push(...(f[ff] as EntityField<Entity>[])));
      } else if (f.toString().includes('.')) {
        const parts = f.toString().split('.');
        const propName = parts.shift();
        const childPropName = parts.join('.') as EntityField<Entity>;

        /* v8 ignore next */
        if (propName === prop.name) {
          ret.push(childPropName);
        }
      }

      return ret;
    }, [] as EntityField<Entity>[]);

    // we need to automatically select the FKs too, e.g. for 1:m and inverse 1:1 relations
    // to be able to wire them with the items
    if (
      prop.kind === ReferenceKind.ONE_TO_MANY ||
      prop.kind === ReferenceKind.MANY_TO_MANY ||
      (prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner)
    ) {
      const owner = prop.targetMeta!.properties[prop.mappedBy] as EntityProperty<Entity>;

      // when the owning FK is lazy, we need to explicitly select it even without user-provided fields,
      // otherwise the driver will exclude it and we won't be able to map children to their parent collections
      if (owner && !ret.includes(owner.name) && (ret.length > 0 || owner.lazy)) {
        ret.push(owner.name);
      }
    }

    if (ret.length === 0) {
      return undefined;
    }

    return ret;
  }

  private getChildReferences<Entity extends object>(
    entities: Entity[],
    prop: EntityProperty<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
    ref: boolean,
    populate?: PopulateOptions<Entity>,
  ): AnyEntity[] {
    const filtered = this.filterCollections(entities, prop.name, options, ref);

    if (prop.kind === ReferenceKind.ONE_TO_MANY) {
      return filtered.map(e => (e[prop.name] as unknown as Collection<Entity, AnyEntity>).owner);
    }

    if (prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner) {
      return filtered.reduce((a, b) => {
        a.push(...(b[prop.name] as Collection<AnyEntity>).getItems());
        return a;
      }, [] as AnyEntity[]);
    }

    if (prop.kind === ReferenceKind.MANY_TO_MANY) {
      // inverse side
      return filtered as AnyEntity[];
    }

    // MANY_TO_ONE or ONE_TO_ONE
    return this.filterReferences(entities, prop.name, options, ref, populate) as AnyEntity[];
  }

  private filterCollections<Entity extends object>(
    entities: Entity[],
    field: keyof Entity,
    options: Required<EntityLoaderOptions<Entity>>,
    ref?: string | boolean,
  ): Entity[] {
    if (options.refresh) {
      return entities.filter(e => e[field]);
    }

    return entities.filter(
      e => Utils.isCollection(e[field]) && !(e[field] as unknown as Collection<AnyEntity>).isInitialized(!ref),
    );
  }

  private isPropertyLoaded(entity: AnyEntity | undefined, field: string): boolean {
    if (!entity || field === '*') {
      return true;
    }

    const wrapped = helper(entity);
    const [f, ...r] = field.split('.');

    if (Utils.isCollection<AnyEntity>(entity[f])) {
      const items = entity[f].getItems(false);

      if (r.length > 0 && r[0] !== '*') {
        return entity[f].isInitialized() && items.every(item => this.isPropertyLoaded(item, r.join('.')));
      }

      // collections populated via a separate query are not tracked in `__loadedProperties`, and their items can be partial
      return (
        wrapped.__loadedProperties.has(f) ||
        (entity[f].isInitialized() &&
          items.every(item =>
            helper(item).__meta.comparableProps.every(p => {
              const inlineEmbedded = p.kind === ReferenceKind.EMBEDDED && !p.object;
              return inlineEmbedded || p.lazy || helper(item).__loadedProperties.has(p.name);
            }),
          ))
      );
    }

    if (r.length === 0) {
      if (wrapped.__loadedProperties.has(field)) {
        return true;
      }

      // Inlined embeddables track each leaf child separately, not the parent property,
      // so we need to recurse for nested inline embeddables.
      const prop = wrapped.__meta.properties[field];
      if (prop?.kind === ReferenceKind.EMBEDDED && !prop.object) {
        return Object.values(prop.embeddedProps).every(child => this.isPropertyLoaded(entity, child.name));
      }

      return false;
    }

    const prop = wrapped.__meta.properties[f];

    // inlined embeddables are tracked via their flattened children, object embeddables as a whole
    if (prop?.kind === ReferenceKind.EMBEDDED) {
      const child = prop.embeddedProps[r[0]];

      return prop.object
        ? wrapped.__loadedProperties.has(f)
        : !!child && this.isPropertyLoaded(entity, [child.name, ...r.slice(1)].join('.'));
    }

    /* v8 ignore next */
    if (!wrapped.__loadedProperties.has(f) || !wrapped.__meta.properties[f]?.targetMeta) {
      return false;
    }

    return this.isPropertyLoaded(Reference.unwrapReference(entity[f]), r.join('.'));
  }

  private filterReferences<Entity extends object>(
    entities: Entity[],
    field: keyof Entity & string,
    options: Required<EntityLoaderOptions<Entity>>,
    ref: boolean,
    populate?: PopulateOptions<Entity>,
  ): Entity[keyof Entity][] {
    if (ref) {
      return [];
    }

    const children = entities.filter(e => Utils.isEntity(e[field], true));

    if (options.refresh) {
      return children.map(e => Reference.unwrapReference(e[field] as AnyEntity)) as Entity[keyof Entity][];
    }

    if (options.fields) {
      // `:ref` populate children are satisfied by FK/PK and will be loaded lazily — they don't force a parent reload
      const refChildren = new Set(
        (populate?.children ?? [])
          .map(c => c.field.split(':'))
          .filter(parts => parts[1] === 'ref')
          .map(parts => parts[0]),
      );
      const childFields = (options.fields as unknown as string[])
        .filter(f => f.startsWith(`${field}.`))
        .map(f => f.substring(field.length + 1))
        .filter(cf => !refChildren.has(cf.split('.')[0]));

      return children
        .map(e => Reference.unwrapReference(e[field] as AnyEntity) as Entity)
        .filter(target => {
          const wrapped = helper(target);
          return !wrapped.__initialized || !childFields.every(cf => this.isPropertyLoaded(target, cf));
        }) as Entity[keyof Entity][];
    }

    return children
      .filter(e => !(e[field] as AnyEntity).__helper!.__initialized)
      .map(e => Reference.unwrapReference(e[field] as AnyEntity)) as Entity[keyof Entity][];
  }

  private filterByReferences<Entity extends object>(
    entities: Entity[],
    prop: EntityProperty<Entity>,
    options: Required<EntityLoaderOptions<Entity>>,
    ref: boolean,
  ): Entity[] {
    /* v8 ignore next */
    if (options.refresh) {
      return entities;
    }

    const field = prop.name as keyof Entity;
    // the same for every entity, so compute it only once
    let childFields: string[] | undefined;
    return entities.filter(e => {
      const value = e[field] as AnyEntity | null | undefined;

      if (value === null) {
        return false;
      }

      // with `forceUndefined`, an empty relation that was already loaded is `undefined` instead of `null`
      if (value === undefined) {
        return !helper(e).__loadedProperties.has(prop.name);
      }

      if (!Utils.isEntity(value, true)) {
        return true;
      }

      const target = Reference.unwrapReference(value);
      const wrapped = helper(target);

      if (!wrapped.__initialized) {
        return true;
      }

      if (ref) {
        return false;
      }

      if (options.fields) {
        childFields ??= (options.fields as unknown as string[])
          .filter(f => f.startsWith(`${prop.name}.`))
          .map(f => f.substring(prop.name.length + 1));

        return childFields.length > 0 && !childFields.every(f => this.isPropertyLoaded(target, f));
      }

      return prop.targetMeta!.comparableProps.some(targetProp => {
        const inlineEmbedded = targetProp.kind === ReferenceKind.EMBEDDED && !targetProp.object;
        return !inlineEmbedded && !targetProp.lazy && !wrapped.__loadedProperties.has(targetProp.name);
      });
    });
  }

  private lookupAllRelationships<Entity>(entityName: EntityName<Entity>): PopulateOptions<Entity>[] {
    const ret: PopulateOptions<Entity>[] = [];
    const meta = this.#metadata.find<Entity>(entityName)!;

    meta.relations.forEach(prop => {
      ret.push({
        field: this.getRelationName(meta, prop),
        // force select-in strategy when populating all relations as otherwise we could cause infinite loops when self-referencing
        strategy: LoadStrategy.SELECT_IN,
        // no need to look up populate children recursively as we just pass `all: true` here
        all: true,
      });
    });

    // For TPT parents with child types, keep an all:true sentinel so the populate
    // loop doesn't exit early and the TPT child relation population can run after it.
    if (ret.length === 0 && meta.inheritanceType === 'tpt' && meta.tptChildren?.length) {
      ret.push({ field: meta.primaryKeys[0], strategy: LoadStrategy.SELECT_IN, all: true } as PopulateOptions<Entity>);
    }

    return ret;
  }

  private getRelationName<Entity>(meta: EntityMetadata<Entity>, prop: EntityProperty<Entity>): EntityKey<Entity> {
    if (!prop.embedded) {
      return prop.name;
    }

    return `${this.getRelationName(meta, meta.properties[prop.embedded[0]])}.${prop.embedded[1]}` as EntityKey<Entity>;
  }

  private lookupEagerLoadedRelationships<Entity>(
    entityName: EntityName<Entity>,
    populate: PopulateOptions<Entity>[],
    strategy?: LoadStrategy,
    prefix = '',
    visited: EntityMetadata[] = [],
    exclude?: string[],
  ): PopulateOptions<Entity>[] {
    const meta = this.#metadata.find<Entity>(entityName);

    if (!meta && !prefix) {
      return populate;
    }

    if (!meta || visited.includes(meta)) {
      return [];
    }

    visited.push(meta);
    const ret: PopulateOptions<Entity>[] = prefix === '' ? [...populate] : [];

    meta.relations
      .filter(prop => {
        const field = this.getRelationName(meta, prop);
        const prefixed = prefix ? `${prefix}.${field}` : field;
        const isExcluded = exclude?.includes(prefixed);
        const eager = prop.eager && !populate.some(p => p.field === `${prop.name}:ref`);
        const populated = populate.some(p => p.field === prop.name);
        const disabled = populate.some(p => p.field === prop.name && p.all === false);

        return !disabled && !isExcluded && (eager || populated);
      })
      .forEach(prop => {
        const field = this.getRelationName(meta, prop);
        const prefixed = prefix ? (`${prefix}.${field}` as EntityKey<Entity>) : field;
        const nestedPopulate = populate
          .filter(p => p.field === prop.name)
          .flatMap(p => p.children)
          .filter(Boolean);
        const nested = this.lookupEagerLoadedRelationships<Entity>(
          prop.targetMeta!.class,
          nestedPopulate as any,
          strategy,
          prefixed,
          visited.slice(),
          exclude,
        );

        if (nested.length > 0) {
          ret.push(...nested);
        } else {
          const selfReferencing =
            [meta.tableName, ...visited.map(m => m.tableName)].includes(prop.targetMeta!.tableName) && prop.eager;
          ret.push({
            field: prefixed,
            // enforce select-in strategy for self-referencing relations
            strategy: selfReferencing ? LoadStrategy.SELECT_IN : (strategy ?? prop.strategy),
          });
        }
      });

    return ret;
  }
}
