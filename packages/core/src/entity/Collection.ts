import {
  type AnyEntity,
  type Dictionary,
  type EntityData,
  type EntityDTO,
  type EntityKey,
  type EntityProperty,
  type EntityValue,
  type FilterKey,
  type FilterQuery,
  type IPrimaryKey,
  type Loaded,
  type LoadedCollection,
  type Populate,
  type Primary,
  type CollectionBrand,
  type CollectionShape,
} from '../typings.js';
import { Utils } from '../utils/Utils.js';
import { MetadataError, ValidationError } from '../errors.js';
import { DataloaderType, ReferenceKind } from '../enums.js';
import { Reference } from './Reference.js';
import type { Transaction } from '../connections/Connection.js';
import type { CountOptions, FindOptions, LoadHint } from '../drivers/IDatabaseDriver.js';
import { helper, wrap } from './wrap.js';
import { EntityHelper } from './EntityHelper.js';
import type { EntityLoaderOptions } from './EntityLoader.js';
import { QueryHelper } from '../utils/QueryHelper.js';
import { inspect } from '../logging/inspect.js';

/** Options for the `Collection.matching()` method to query a subset of collection items from the database. */
export interface MatchingOptions<T extends object, P extends string = never> extends FindOptions<T, P> {
  /** Additional filtering conditions for the query. */
  where?: FilterQuery<T>;
  /** Whether to store the matched items in the collection (makes it read-only). */
  store?: boolean;
  /** Transaction context for the query. */
  ctx?: Transaction;
}

// Globally registered so the marker survives the CJS/ESM dual-package hazard
// (see entitySymbol rationale in EntityHelper.ts and #7515/#7534). Lives on the
// prototype; JSON payloads cannot produce symbol keys, so they cannot forge it.
const collectionSymbol = Symbol.for('@mikro-orm/core/Collection');

/** Represents a to-many relation (1:m or m:n) as an iterable, managed collection of entities. */
export class Collection<T extends object, O extends object = object> {
  [k: number]: T;
  declare readonly [CollectionBrand]: true;

  readonly #items = new Set<T>();
  #initialized = true;
  #dirty = false;
  #partial = false; // mark partially loaded collections, propagation is disabled for those
  #references?: T[] | null; // references stored in the owner when the snapshot is narrowed, e.g. by reloading with `where`, `null` means they are not known
  #snapshot: T[] | undefined = []; // used to create a diff of the collection at commit time, undefined marks overridden values so we need to wipe when flushing
  #readonly?: boolean;
  #count?: number;
  #property?: EntityProperty;
  #populated?: boolean;

  constructor(
    readonly owner: O,
    items?: T[],
    initialized = true,
  ) {
    /* v8 ignore next */
    if (items) {
      let i = 0;
      this.#items = new Set(items);
      this.#items.forEach(item => (this[i++] = item));
    }

    this.#initialized = !!items || initialized;
    this.#references = this.#initialized ? undefined : null;
  }

  /**
   * Creates new Collection instance, assigns it to the owning entity and sets the items to it (propagating them to their inverse sides)
   */
  static isCollection<T extends object, O extends object>(item: any): item is Collection<T, O> {
    // skipping primitives keeps the symbol lookup off their wrapper prototypes, which goes megamorphic
    return typeof item === 'object' && item !== null && item[collectionSymbol] === true;
  }

  static create<T extends object, O extends object = object>(
    owner: O,
    prop: EntityKey<O>,
    items: undefined | T[],
    initialized: boolean,
  ): Collection<T, O> {
    const coll = new Collection<T, O>(owner, undefined, initialized);
    coll.property = helper(owner).__meta.properties[prop as EntityKey] as any;
    owner[prop] = coll as EntityValue<O>;

    if (items) {
      coll.set(items);
    }

    return coll;
  }

  /**
   * Ensures the collection is loaded first (without reloading it if it already is loaded).
   * Returns the Collection instance (itself), works the same as `Reference.load()`.
   */
  async load<TT extends T, P extends string = never>(
    options: InitCollectionOptions<TT, P> = {},
  ): Promise<LoadedCollection<Loaded<TT, P>>> {
    if (this.isInitialized(true) && !options.refresh) {
      const em = this.getEntityManager(this.#items, false);
      options = { ...options, filters: QueryHelper.mergePropertyFilters(this.property.filters, options.filters)! };
      await em?.populate(this.#items, options.populate as any, options as any);
      this.setSerializationContext(options);
    } else {
      await this.init({ refresh: false, ...options });
    }

    return this as unknown as LoadedCollection<Loaded<TT, P>>;
  }

  private setSerializationContext<TT extends T>(options: LoadHint<TT, any, any, any>): void {
    helper(this.owner).setSerializationContext({
      populate: Array.isArray(options.populate)
        ? (options.populate.map(hint => `${this.property.name}.${hint}`) as any)
        : (options.populate ?? [this.property.name]),
    });
  }

  /**
   * Initializes the collection and returns the items
   */
  async loadItems<TT extends T, P extends string = never>(
    options?: InitCollectionOptions<TT, P>,
  ): Promise<Loaded<TT, P>[]> {
    await this.load(options);
    return this.getItems(false) as Loaded<TT, P>[];
  }

  /**
   * Gets the count of collection items from database instead of counting loaded items.
   * The value is cached unless you pass `where` or `unionWhere`, or override the filters. Use `refresh: true` to force a reload.
   * When the dataloader is enabled (globally or per-query), multiple calls are batched into a single grouped query.
   */
  async loadCount(options: LoadCountOptions<T> | boolean = {}): Promise<number> {
    options = typeof options === 'boolean' ? { refresh: options } : options;
    const { refresh, where, dataloader, ...countOptions } = options;
    const cacheCount = !where && !countOptions.unionWhere && countOptions.filters === undefined;
    countOptions.filters = QueryHelper.mergePropertyFilters(this.property.filters, countOptions.filters);

    if (!refresh && cacheCount && this.#count != null) {
      return this.#count;
    }

    const em = this.getEntityManager()!;

    if (
      !em.getPlatform().usesPivotTable() &&
      this.property.kind === ReferenceKind.MANY_TO_MANY &&
      this.property.owner
    ) {
      return (this.#count = this.length);
    }

    let count: number;
    let cond = this.property.where ? ({ $and: [where ?? {}, this.property.where] } as FilterQuery<T>) : where;

    if (dataloader ?? [DataloaderType.ALL, DataloaderType.COLLECTION].includes(em.config.getDataloaderType())) {
      const loader = await em.getDataLoader('count');
      count = await loader.load([this, { where: cond, ...countOptions }]);
    } else {
      cond = this.createLoadCountCondition(cond ?? ({} as FilterQuery<T>));
      count = await em.count(this.property.targetMeta!.class, cond, countOptions as any);
    }

    if (cacheCount) {
      this.#count = count;
    }

    return count;
  }

  /** Queries a subset of the collection items from the database with custom filtering, ordering, and pagination. */
  async matching<TT extends T, P extends string = never>(options: MatchingOptions<T, P>): Promise<Loaded<TT, P>[]> {
    const em = this.getEntityManager()!;
    const { where: optionsWhere, ctx, ...opts } = options;
    opts.filters = QueryHelper.mergePropertyFilters(this.property.filters, options.filters);
    const where = this.property.where
      ? ({ $and: [optionsWhere ?? {}, this.property.where] } as FilterQuery<T>)
      : optionsWhere;
    let items: Loaded<TT, P>[];

    if (this.property.kind === ReferenceKind.MANY_TO_MANY && em.getPlatform().usesPivotTable()) {
      // M:N via pivot table bypasses em.find(), so merge all 3 levels here
      opts.orderBy = QueryHelper.mergeOrderBy(opts.orderBy, this.property.orderBy, this.property.targetMeta?.orderBy);
      const pivotOptions = { ...options, filters: opts.filters };
      pivotOptions.populate = (await em.preparePopulate(this.property.targetMeta!.class, pivotOptions)) as any;
      const cond = (await em.applyFilters(
        this.property.targetMeta!.class,
        where,
        opts.filters ?? {},
        'read',
      )) as FilterQuery<T>;
      // fall back to the ambient transaction context, or `withSessionContext` would wrap the pivot load in a
      // second concurrent transaction (a deadlock with a single-connection pool) instead of joining the open one
      const map = await em.withSessionContext(ctx ?? em.getTransactionContext(), trx =>
        em
          .getDriver()
          .loadFromPivotTable(this.property, [helper(this.owner).__primaryKeys], cond, opts.orderBy, trx, pivotOptions),
      );
      items = map[helper(this.owner).getSerializedPrimaryKey()].map((item: EntityData<TT>) =>
        em.merge(this.property.targetMeta!.class, item, { convertCustomTypes: true }),
      ) as any;
      await em.populate(items, pivotOptions.populate as any, pivotOptions as any);
    } else {
      // em.find() merges entity-level orderBy, so only merge runtime + relation here
      opts.orderBy = QueryHelper.mergeOrderBy(opts.orderBy, this.property.orderBy);
      items = (await em.find(this.property.targetMeta!.class, this.createCondition(where), opts as any)) as any;
    }

    if (options.store) {
      this.hydrate(items, true, undefined, undefined, false);
      this.setSerializationContext(options);
      this.populated();
      this.#readonly = true;
    }

    return items;
  }

  /**
   * Returns the items (the collection must be initialized)
   */
  getItems(check = true): T[] {
    if (check) {
      this.checkInitialized();
    }

    return [...this.#items];
  }

  /** Serializes the collection items to plain JSON objects. Returns an empty array if not initialized. */
  toJSON<TT extends T>(): EntityDTO<TT>[] {
    if (!this.isInitialized()) {
      return [];
    }

    return this.toArray();
  }

  /** Adds one or more items to the collection, propagating the change to the inverse side. Returns the number of items added. */
  add<TT extends T>(
    entity: TT | Reference<TT> | Iterable<TT | Reference<TT>>,
    ...entities: (T | Reference<T>)[]
  ): number {
    entities = (Utils.asArray(entity) as (T | Reference<T>)[]).concat(entities);
    const unwrapped = entities.map(i => Reference.unwrapReference(i)) as T[];
    const added = this.addItems(unwrapped);
    const em = this.getEntityManager(entities as T[], false);

    if (this.property.kind === ReferenceKind.ONE_TO_MANY && em) {
      em.persist(entities);
    }

    this.cancelOrphanRemoval(unwrapped);

    return added;
  }

  private addItems(items: T[], hydration?: boolean): number {
    this.validateModification(items);
    let added = 0;

    for (const entity of items) {
      if (!this.contains(entity, false)) {
        this.incrementCount(1);
        this[this.#items.size] = entity;
        this.#items.add(entity);
        added++;
        this.#dirty = true;
        this.propagate(entity, 'add', hydration);
      }
    }

    return added;
  }

  /**
   * Remove specified item(s) from the collection. Note that removing item from collection does not necessarily imply deleting the target entity,
   * it means we are disconnecting the relation - removing items from collection, not removing entities from database - `Collection.remove()`
   * is not the same as `em.remove()`. If we want to delete the entity by removing it from collection, we need to enable `orphanRemoval: true`,
   * which tells the ORM we don't want orphaned entities to exist, so we know those should be removed.
   */
  remove<TT extends T>(
    entity: TT | Reference<TT> | Iterable<TT | Reference<TT>> | ((item: T) => boolean),
    ...entities: (T | Reference<T>)[]
  ): number {
    if (entity instanceof Function) {
      let removed = 0;

      try {
        for (const item of this.#items) {
          if (entity(item as T)) {
            removed += this.removeItems([item], false);
          }
        }
      } finally {
        // once at the end instead of after every item, also when the condition throws
        if (removed > 0) {
          this.reindex();
        }
      }

      return removed;
    }

    return this.removeItems((Utils.asArray(entity) as (T | Reference<T>)[]).concat(entities));
  }

  private removeItems(entities: (T | Reference<T>)[], reindex = true): number {
    this.checkInitialized();
    const unwrapped = entities.map(i => Reference.unwrapReference(i)) as T[];
    this.validateModification(unwrapped);
    const em = this.getEntityManager(entities as T[], false);
    let removed = 0;

    for (const item of entities) {
      if (!item) {
        continue;
      }

      const entity = Reference.unwrapReference(item) as T;

      if (this.#items.delete(entity)) {
        this.incrementCount(-1);
        delete this[this.#items.size]; // remove last item
        this.propagate(entity, 'remove');
        removed++;
        this.#dirty = true;
      }

      if (this.property.orphanRemoval && em) {
        em.getUnitOfWork().scheduleOrphanRemoval(entity);
      }
    }

    if (this.property.kind === ReferenceKind.ONE_TO_MANY && !this.property.orphanRemoval && em) {
      em.persist(entities);
    }

    if (removed > 0 && reindex) {
      this.reindex();
    }

    return removed;
  }

  /** Checks whether the collection contains the given item. */
  contains<TT extends T>(item: TT | Reference<TT>, check = true): boolean {
    if (check) {
      this.checkInitialized();
    }

    const entity = Reference.unwrapReference(item) as T;
    return this.#items.has(entity);
  }

  /** Returns the number of items in the collection. Throws if the collection is not initialized. */
  count(): number {
    this.checkInitialized();
    return this.#items.size;
  }

  /** Returns true if the collection has no items. Throws if the collection is not initialized. */
  isEmpty(): boolean {
    this.checkInitialized();
    return this.count() === 0;
  }

  /** Returns whether this collection should be included in serialization based on its populated state. */
  shouldPopulate(populated?: boolean): boolean {
    if (!this.isInitialized(true)) {
      return false;
    }

    if (this.#populated != null) {
      return this.#populated;
    }

    return !!populated;
  }

  /** Marks the collection as populated or not for serialization purposes. */
  populated(populated: boolean | undefined = true): void {
    this.#populated = populated;
  }

  /** Initializes the collection by loading its items from the database. */
  async init<TT extends T, P extends string = never>(
    options: InitCollectionOptions<TT, P> = {},
  ): Promise<LoadedCollection<Loaded<TT, P>>> {
    if (this.#dirty) {
      const items = [...this.#items];
      this.#dirty = false;
      await this.init(options);
      items.forEach(i => this.add(i));

      return this as unknown as LoadedCollection<Loaded<TT, P>>;
    }

    const em = this.getEntityManager()!;
    options = { ...options, filters: QueryHelper.mergePropertyFilters(this.property.filters, options.filters)! };

    if (options.dataloader ?? [DataloaderType.ALL, DataloaderType.COLLECTION].includes(em.config.getDataloaderType())) {
      const order = [...this.#items]; // copy order of references
      const orderBy = QueryHelper.mergeOrderBy(
        options.orderBy,
        this.property.orderBy,
        this.property.targetMeta?.orderBy,
      );
      const customOrder = orderBy.length > 0;
      const pivotTable = this.property.kind === ReferenceKind.MANY_TO_MANY && em.getPlatform().usesPivotTable();
      const loader = await em.getDataLoader(pivotTable ? 'm:n' : '1:m');
      const where =
        !pivotTable && this.property.where
          ? ({ $and: [options.where ?? {}, this.property.where] } as FilterQuery<TT>)
          : options.where;
      const items: TT[] = await loader.load([this, { ...options, where, orderBy }]);

      if (!options.ref) {
        this.setSerializationContext({ populate: options.populate || undefined });
      }

      if (this.property.kind === ReferenceKind.MANY_TO_MANY) {
        this.#initialized = true;
        this.#dirty = false;

        if (!customOrder) {
          this.reorderItems(items, order);
        }

        return this as unknown as LoadedCollection<Loaded<TT, P>>;
      }

      for (let i = items.length; i < this.#items.size; i++) {
        delete this[i];
      }

      this.#items.clear();
      let i = 0;

      for (const item of items) {
        this.#items.add(item);
        this[i++] = item;
      }

      this.#initialized = true;
      this.#dirty = false;

      return this as unknown as LoadedCollection<Loaded<TT, P>>;
    }

    const populate = Array.isArray(options.populate)
      ? options.populate.map(f => (f === '*' ? f : `${this.property.name}.${f}`))
      : [`${this.property.name}${options.ref ? ':ref' : ''}`];
    const schema = this.property.targetMeta!.schema === '*' ? helper(this.owner).__schema : undefined;
    await em.populate(this.owner as TT[], populate, {
      refresh: true,
      // reload the collection, but keep unflushed changes of its items unless `refresh` is requested explicitly
      keepLoaded: !options.refresh,
      ...options,
      connectionType: options.connectionType,
      schema,
      where: { [this.property.name]: options.where },
      orderBy: { [this.property.name]: options.orderBy },
    } as any);

    return this as unknown as LoadedCollection<Loaded<TT, P>>;
  }

  private getEntityManager(items: Iterable<T> = [], required = true) {
    const wrapped = helper(this.owner);
    let em = wrapped.__em;

    if (!em) {
      for (const i of items) {
        if (i && helper(i).__em) {
          em = helper(i).__em;
          break;
        }
      }
    }

    if (!em && required) {
      throw ValidationError.entityNotManaged(this.owner);
    }

    return em;
  }

  /** The owning-side property this collection is mapped by (the inverse of `mappedBy`); `undefined` for the owning side of m:n. */
  private get mappedByProp(): EntityProperty | undefined {
    return this.property.mappedBy ? this.property.targetMeta!.properties[this.property.mappedBy] : undefined;
  }

  private createCondition<TT extends T>(cond: FilterQuery<TT> = {}): FilterQuery<TT> {
    if (this.property.kind === ReferenceKind.ONE_TO_MANY) {
      // the owning FK may reference a non-PK column (`targetKey`), so match on that value when set
      cond[this.property.mappedBy as unknown as FilterKey<TT>] = helper(this.owner).getTargetKeyValue(
        this.mappedByProp?.targetKey,
      ) as any;
    } else {
      // MANY_TO_MANY
      this.createManyToManyCondition(cond);
    }

    return cond;
  }

  private createManyToManyCondition<TT extends T>(cond: FilterQuery<TT>) {
    const dict = cond as Dictionary;

    if (this.property.owner || this.property.pivotTable) {
      // we know there is at least one item as it was checked in load method
      const pk = this.property.targetMeta!.primaryKeys[0];
      dict[pk] = { $in: [] };
      this.#items.forEach(item => dict[pk].$in.push(helper(item).getPrimaryKey()));
    } else {
      dict[this.property.mappedBy] = helper(this.owner).getPrimaryKey();
    }
  }

  /**
   * Returns a value for query conditions that matches all items of the relation, regardless of what is loaded.
   * Nothing is loaded and the collection stays as is, the condition becomes part of the query it is used in.
   *
   * ```ts
   * await em.find(Workspace, { id: { $nin: user.workspaces.asQuery() } });
   * ```
   */
  asQuery(): CollectionShape<T> {
    // conditions resolve unloaded collections from their owner
    const coll = new Collection<T, O>(this.owner, undefined, false);
    coll.property = this.property;

    return coll;
  }

  /**
   * @internal Condition matching the items via their relation to the owner, including the `where` of the relation.
   */
  createOwnerCondition(): Dictionary {
    const cond = this.createLoadCountCondition({} as FilterQuery<T>) as Dictionary;
    return this.property.where ? { $and: [cond, this.property.where] } : cond;
  }

  private createLoadCountCondition(cond: FilterQuery<T>) {
    const wrapped = helper(this.owner);
    const ownerProp = this.mappedByProp;
    const val = ownerProp?.targetKey
      ? wrapped.getTargetKeyValue(ownerProp.targetKey)
      : ownerProp?.polymorphic
        ? // the FK alone would match owners of other types too
          [
            QueryHelper.findDiscriminatorValue(ownerProp.discriminatorMap!, wrapped.__meta.class),
            ...wrapped.__primaryKeys,
          ]
        : wrapped.__meta.compositePK
          ? { $in: wrapped.__primaryKeys }
          : wrapped.getPrimaryKey();
    const dict = cond as Dictionary;

    if (this.property.kind === ReferenceKind.ONE_TO_MANY) {
      dict[this.property.mappedBy] = val;
    } else {
      const key = this.property.owner ? this.property.inversedBy : this.property.mappedBy;
      dict[key] = val;
    }

    return cond;
  }

  private checkInitialized(): void {
    if (!this.isInitialized()) {
      throw new Error(
        `Collection<${this.property.type}> of entity ${helper(this.owner).__meta.name}[${helper(this.owner).getSerializedPrimaryKey()}] not initialized`,
      );
    }
  }

  /**
   * re-orders items after searching with `$in` operator
   */
  private reorderItems(items: T[], order: T[]): void {
    if (this.property.kind === ReferenceKind.MANY_TO_MANY && this.property.owner) {
      items.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }
  }

  private cancelOrphanRemoval(items: T[]): void {
    const em = this.getEntityManager(items, false);

    if (!em) {
      return;
    }

    for (const item of items) {
      em.getUnitOfWork().cancelOrphanRemoval(item);
    }
  }

  private validateModification(items: T[]): void {
    if (this.#readonly) {
      throw ValidationError.cannotModifyReadonlyCollection(this.owner, this.property);
    }

    const check = (item: AnyEntity) => {
      if (!item) {
        return false;
      }

      if (!Utils.isEntity(item)) {
        throw ValidationError.notEntity(this.owner, this.property, item);
      }

      // currently we allow persisting to inverse sides only in SQL drivers
      if (this.property.pivotTable || !this.property.mappedBy) {
        return false;
      }

      if (helper(item).__initialized) {
        return false;
      }

      return !item[this.property.mappedBy] && this.property.kind === ReferenceKind.MANY_TO_MANY;
    };

    // throw if we are modifying inverse side of M:N collection when owning side is initialized (would be ignored when persisting)
    if (items.some(item => check(item))) {
      throw ValidationError.cannotModifyInverseCollection(this.owner, this.property);
    }
  }

  /** Converts all items in the collection to plain DTO objects. */
  toArray<TT extends T>(): EntityDTO<TT>[] {
    if (this.#items.size === 0) {
      return [];
    }

    return this.map(item => wrap(item as TT).toJSON());
  }

  /** Returns the primary key values (or a specific field) of all items in the collection. */
  getIdentifiers<U extends IPrimaryKey = Primary<T> & IPrimaryKey>(field?: string | string[]): U[] {
    const items = this.getItems();
    const targetMeta = this.property.targetMeta!;

    if (items.length === 0) {
      return [];
    }

    field ??= targetMeta.compositePK
      ? targetMeta.primaryKeys
      : (targetMeta.serializedPrimaryKey ?? targetMeta.primaryKeys[0]);

    const cb = (i: T, f: keyof T) => {
      if (Utils.isEntity(i[f], true)) {
        return wrap(i[f], true).getPrimaryKey();
      }

      return i[f] as U;
    };

    return items.map(i => {
      if (Array.isArray(field)) {
        return field.map(f => cb(i, f as keyof T));
      }

      return cb(i, field as keyof T);
    }) as U[];
  }

  /**
   * @internal
   */
  addWithoutPropagation(entity: T): void {
    if (!this.contains(entity, false)) {
      this.incrementCount(1);
      this[this.#items.size] = entity;
      this.#items.add(entity);
      this.#dirty = true;
    }
  }

  /** Replaces all items in the collection with the given items. */
  set(items: Iterable<T | Reference<T>>): void {
    // without loading the items first, there is nothing to compare with
    if (this.#initialized && this.compare(Utils.asArray(items).map(item => Reference.unwrapReference(item)))) {
      return;
    }

    this.removeAll();
    this.add(items);
  }

  private compare(items: T[]): boolean {
    if (items.length !== this.#items.size) {
      return false;
    }

    let idx = 0;

    for (const item of this.#items) {
      if (item !== items[idx++]) {
        return false;
      }
    }

    return true;
  }

  /**
   * @internal
   */
  hydrate(
    items: T[],
    forcePropagate?: boolean,
    partial?: boolean,
    readonly?: boolean,
    count = true,
    hydration?: boolean,
  ): void {
    for (let i = 0; i < this.#items.size; i++) {
      delete this[i];
    }

    const references = hydration ? undefined : this.getReferencesAfterReload(items);
    this.#initialized = true;
    this.#partial = !!partial;
    this.#items.clear();
    this.#count = count && !partial ? 0 : undefined;
    // loaded items are not persisted, that would queue an auto-flush of their type on a read-only path
    const unwrapped = items.map(i => Reference.unwrapReference(i));
    this.addItems(unwrapped, hydration);
    this.cancelOrphanRemoval(unwrapped);
    this.takeSnapshot(forcePropagate);
    this.#references = references;

    if (readonly) {
      this.#readonly = true;
    }
  }

  private getReferencesAfterReload(items: T[]): T[] | null | undefined {
    // other collections are resolved via sub-queries or the owner's key
    if (this.#references !== undefined || !this.property.owner || helper(this.owner).__platform.usesPivotTable()) {
      return this.#references;
    }

    const loaded = new Set(items);
    const narrowed = this.#snapshot?.length !== loaded.size || this.#snapshot.some(item => !loaded.has(item));

    return narrowed ? this.#snapshot : undefined;
  }

  /**
   * Remove all items from the collection. Note that removing items from collection does not necessarily imply deleting the target entity,
   * it means we are disconnecting the relation - removing items from collection, not removing entities from database - `Collection.remove()`
   * is not the same as `em.remove()`. If we want to delete the entity by removing it from collection, we need to enable `orphanRemoval: true`,
   * which tells the ORM we don't want orphaned entities to exist, so we know those should be removed.
   */
  removeAll(): void {
    if (!this.#initialized) {
      this.#initialized = true;
      this.#snapshot = undefined;
    }

    this.remove(this.#items);
    this.#dirty = true;
  }

  /**
   * @internal
   */
  removeWithoutPropagation(entity: T, reindex = true): boolean {
    if (!this.#items.delete(entity)) {
      return false;
    }

    this.incrementCount(-1);
    delete this[this.#items.size];

    if (reindex) {
      this.reindex();
    }

    this.#dirty = true;
    return true;
  }

  /**
   * @internal
   */
  reindex(): void {
    Object.assign(this, [...this.#items]); // reassign array access
  }

  /**
   * Extracts a slice of the collection items starting at position start to end (exclusive) of the collection.
   * If end is null it returns all elements from start to the end of the collection.
   */
  slice(start = 0, end?: number): T[] {
    this.checkInitialized();
    let index = 0;
    end ??= this.#items.size;
    const items: T[] = [];

    for (const item of this.#items) {
      if (index === end) {
        break;
      }

      if (index >= start && index < end) {
        items.push(item);
      }

      index++;
    }

    return items;
  }

  /**
   * Tests for the existence of an element that satisfies the given predicate.
   */
  exists(cb: (item: T) => boolean): boolean {
    this.checkInitialized();

    for (const item of this.#items) {
      if (cb(item)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Returns the first element of this collection that satisfies the predicate.
   */
  find<S extends T>(cb: (item: T, index: number) => item is S): S | undefined;

  /**
   * Returns the first element of this collection that satisfies the predicate.
   */
  find(cb: (item: T, index: number) => boolean): T | undefined;

  /**
   * Returns the first element of this collection that satisfies the predicate.
   */
  find(cb: (item: T, index: number) => boolean): T | undefined {
    this.checkInitialized();
    let index = 0;

    for (const item of this.#items) {
      if (cb(item, index++)) {
        return item;
      }
    }

    return undefined;
  }

  /**
   * Extracts a subset of the collection items.
   */
  filter<S extends T>(cb: (item: T, index: number) => item is S): S[];

  /**
   * Extracts a subset of the collection items.
   */
  filter(cb: (item: T, index: number) => boolean): T[];

  /**
   * Extracts a subset of the collection items.
   */
  filter(cb: (item: T, index: number) => boolean): T[] {
    this.checkInitialized();
    const items: T[] = [];
    let index = 0;

    for (const item of this.#items) {
      if (cb(item, index++)) {
        items.push(item);
      }
    }

    return items;
  }

  /**
   * Maps the collection items based on your provided mapper function.
   */
  map<R>(mapper: (item: T, index: number) => R): R[] {
    this.checkInitialized();
    const items: R[] = [];
    let index = 0;

    for (const item of this.#items) {
      items.push(mapper(item, index++));
    }

    return items;
  }

  /**
   * Maps the collection items based on your provided mapper function to a single object.
   */
  reduce<R>(cb: (obj: R, item: T, index: number) => R, initial = {} as R): R {
    this.checkInitialized();
    let index = 0;

    for (const item of this.#items) {
      initial = cb(initial, item, index++);
    }

    return initial;
  }

  /**
   * Maps the collection items to a dictionary, indexed by the key you specify.
   * If there are more items with the same key, only the first one will be present.
   */
  indexBy<K1 extends keyof T, K2 extends keyof T = never>(key: K1): Record<T[K1] & PropertyKey, T>;

  /**
   * Maps the collection items to a dictionary, indexed by the key you specify.
   * If there are more items with the same key, only the first one will be present.
   */
  indexBy<K1 extends keyof T, K2 extends keyof T = never>(key: K1, valueKey: K2): Record<T[K1] & PropertyKey, T[K2]>;

  /**
   * Maps the collection items to a dictionary, indexed by the key you specify.
   * If there are more items with the same key, only the first one will be present.
   */
  indexBy<K1 extends keyof T, K2 extends keyof T = never>(
    key: K1,
    valueKey?: K2,
  ): Record<T[K1] & PropertyKey, T> | Record<T[K1] & PropertyKey, T[K2]> {
    return this.reduce((obj, item) => {
      obj[item[key] as string] ??= valueKey ? item[valueKey] : item;
      return obj;
    }, {} as any);
  }

  /** Returns whether the collection has been initialized. Pass `fully = true` to also check that all items are initialized. */
  isInitialized(fully = false): boolean {
    if (!this.#initialized || !fully) {
      return this.#initialized;
    }

    for (const item of this.#items) {
      if (!helper(item).__initialized) {
        return false;
      }
    }

    return true;
  }

  isDirty(): boolean {
    return this.#dirty;
  }

  /** Returns whether the collection was partially loaded (propagation is disabled for partial collections). */
  isPartial(): boolean {
    return this.#partial;
  }

  setDirty(dirty = true): void {
    this.#dirty = dirty;
  }

  get length(): number {
    return this.count();
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (const item of this.getItems()) {
      yield item;
    }
  }

  /**
   * @internal
   */
  takeSnapshot(forcePropagate?: boolean): void {
    this.#snapshot = [...this.#items];

    if (this.#dirty && this.#references) {
      this.#references = null;
    }

    this.#dirty = false;

    if (this.property.owner || forcePropagate) {
      this.#items.forEach(item => {
        this.propagate(item, 'takeSnapshot');
      });
    }
  }

  /**
   * @internal
   */
  getSnapshot(): T[] | undefined {
    return this.#snapshot;
  }

  /**
   * @internal The references stored in the owner, or `undefined` when they are not known.
   */
  getReferences(): T[] | undefined {
    return this.#references === undefined ? this.#snapshot : (this.#references ?? undefined);
  }

  /**
   * @internal
   */
  get property(): EntityProperty {
    // cannot be typed to `EntityProperty<O, T>` as it causes issues in assignability of `Loaded` type
    if (!this.#property) {
      const meta = wrap(this.owner, true).__meta;

      /* v8 ignore next */
      if (!meta) {
        throw MetadataError.fromUnknownEntity(
          this.owner.constructor.name,
          'Collection.property getter, maybe you just forgot to initialize the ORM?',
        );
      }

      this.#property = meta.relations.find(prop => this.owner[prop.name] === this)!;
    }

    return this.#property;
  }

  /**
   * @internal
   */
  set property(prop: EntityProperty) {
    // cannot be typed to `EntityProperty<O, T>` as it causes issues in assignability of `Loaded` type
    this.#property = prop;
  }

  protected propagate(item: T, method: 'add' | 'remove' | 'takeSnapshot', hydration?: boolean): void {
    if (this.property.owner && this.property.inversedBy) {
      this.propagateToInverseSide(item, method);
    } else if (!this.property.owner && this.property.mappedBy) {
      this.propagateToOwningSide(item, method, hydration);
    }
  }

  protected propagateToInverseSide(item: T, method: 'add' | 'remove' | 'takeSnapshot'): void {
    const collection = item[this.property.inversedBy as keyof T] as Collection<O, T>;

    if (this.shouldPropagateToCollection(collection, method)) {
      method = method === 'takeSnapshot' ? method : ((method + 'WithoutPropagation') as any);
      collection[method as 'add'](this.owner);
    }
  }

  protected propagateToOwningSide(item: T, method: 'add' | 'remove' | 'takeSnapshot', hydration?: boolean): void {
    const mappedBy = this.property.mappedBy as EntityKey<T>;
    const collection = item[mappedBy] as Collection<O, T>;

    if (this.property.kind === ReferenceKind.MANY_TO_MANY) {
      if (this.shouldPropagateToCollection(collection, method)) {
        collection[method as 'add'](this.owner);
      }
    } else if (this.property.kind === ReferenceKind.ONE_TO_MANY && method !== 'takeSnapshot') {
      const prop2 = this.property.targetMeta!.properties[mappedBy];
      const owner = prop2.mapToPk ? helper(this.owner).getPrimaryKey() : this.owner;
      const value = method === 'add' ? owner : null;

      if (this.property.orphanRemoval && method === 'remove') {
        // cache the PK before we propagate, as its value might be needed when flushing
        helper(item).__pk = helper(item).getPrimaryKey()!;
      }

      if (!prop2.nullable && prop2.deleteRule !== 'cascade' && method === 'remove') {
        if (!this.property.orphanRemoval) {
          throw ValidationError.cannotRemoveFromCollectionWithoutOrphanRemoval(this.owner, this.property);
        }

        return;
      }

      // skip if already propagated
      if (Reference.unwrapReference(item[mappedBy] as object) !== value) {
        item[mappedBy] = value as EntityValue<T>;

        // propagation of a loaded relation is not a change, the FK goes straight to the snapshot
        if (hydration && !prop2.mapToPk) {
          EntityHelper.syncSnapshot(item, prop2, this.owner);
        }
      }
    }
  }

  protected shouldPropagateToCollection(
    collection: Collection<O, T>,
    method: 'add' | 'remove' | 'takeSnapshot',
  ): boolean {
    if (!collection) {
      return false;
    }

    switch (method) {
      case 'add':
        return !collection.contains(this.owner, false);
      case 'remove':
        return collection.isInitialized() && collection.contains(this.owner, false);
      case 'takeSnapshot':
        return collection.isDirty();
    }
  }

  protected incrementCount(value: number) {
    if (typeof this.#count === 'number' && this.#initialized) {
      this.#count += value;
    }
  }

  /** @ignore */
  [Symbol.for('nodejs.util.inspect.custom')](depth = 2): string {
    const object = { ...this } as Dictionary;
    delete object.owner;
    object.initialized = this.#initialized;
    object.dirty = this.#dirty;
    const ret = inspect(object, { depth });
    const name = `${this.constructor.name}<${this.property?.type ?? 'unknown'}>`;

    return ret === '[Object]' ? `[${name}]` : name + ' ' + ret;
  }
}

Object.defineProperties(Collection.prototype, {
  [collectionSymbol]: { value: true },
  $: {
    get() {
      return this;
    },
  },
  get: {
    get() {
      return () => this;
    },
  },
});

/** Options for initializing a collection via `init()` or `load()`. */
export interface InitCollectionOptions<
  T,
  P extends string = never,
  F extends string = never,
  E extends string = never,
> extends EntityLoaderOptions<T, F, E> {
  /** Whether to use the dataloader for batching collection loads. */
  dataloader?: boolean;
  /** Relations to populate on the loaded items. */
  populate?: Populate<T, P>;
  /** Populate only references (without loading full entities). Works only with M:N collections that use pivot table. */
  ref?: boolean;
}

/** Options for the `Collection.loadCount()` method. */
export interface LoadCountOptions<T extends object> extends CountOptions<T, '*'> {
  /** Whether to reload the count from the database even if it is already cached. */
  refresh?: boolean;
  /** Additional filtering conditions for the count query. */
  where?: FilterQuery<T>;
  /** Whether to use the dataloader for batching count operations. */
  dataloader?: boolean;
}
