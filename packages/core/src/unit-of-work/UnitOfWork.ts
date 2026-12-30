import type {
  AnyEntity,
  Dictionary,
  EntityClass,
  EntityData,
  EntityDataValue,
  EntityDictionary,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  EntityValue,
  FilterQuery,
  IPrimaryKeyValue,
  Primary,
} from '../typings.js';
import { Collection } from '../entity/Collection.js';
import { EntityHelper } from '../entity/EntityHelper.js';
import { helper } from '../entity/wrap.js';
import { Reference } from '../entity/Reference.js';
import { EntityIdentifier } from '../entity/EntityIdentifier.js';
import { PolymorphicRef } from '../entity/PolymorphicRef.js';
import { ChangeSet, ChangeSetType } from './ChangeSet.js';
import { ChangeSetComputer } from './ChangeSetComputer.js';
import { ChangeSetPersister } from './ChangeSetPersister.js';
import { CommitOrderCalculator } from './CommitOrderCalculator.js';
import { clone } from '../utils/clone.js';
import { Utils } from '../utils/Utils.js';
import { QueryHelper } from '../utils/QueryHelper.js';
import type { EntityManager } from '../EntityManager.js';
import { Cascade, DeferMode, EventType, LockMode, ReferenceKind } from '../enums.js';
import { OptimisticLockError, ValidationError } from '../errors.js';
import type { AbortQueryOptions, Transaction } from '../connections/Connection.js';
import { type EventManager } from '../events/EventManager.js';
import { TransactionEventBroadcaster } from '../events/TransactionEventBroadcaster.js';
import { IdentityMap } from './IdentityMap.js';
import type { LockOptions } from '../drivers/IDatabaseDriver.js';
import { createAsyncContext } from '../utils/AsyncContext.js';
import type { EntityComparator } from '../utils/EntityComparator.js';
import type { MetadataStorage } from '../metadata/MetadataStorage.js';
import type { Platform } from '../platforms/Platform.js';

// to deal with validation for flush inside flush hooks and `Promise.all`
const insideFlush = createAsyncContext<boolean>();

/** State of the upcoming flush, created on first use, as forks that only read never need it. */
class PendingChanges {
  readonly persistStack = new Set<AnyEntity>();
  readonly removeStack = new Set<AnyEntity>();
  readonly orphanRemoveStack = new Set<AnyEntity>();
  readonly changeSets = new Map<AnyEntity, ChangeSet<any>>();
  readonly collectionUpdates = new Set<Collection<AnyEntity>>();
  readonly extraUpdates = new Set<
    [
      AnyEntity,
      string | string[],
      AnyEntity | AnyEntity[] | Reference<any> | Collection<any>,
      ChangeSet<any> | undefined,
      ChangeSetType,
    ]
  >();
  readonly queuedActions = new Set<EntityClass>();
  readonly changeSetComputer: ChangeSetComputer;

  constructor(em: EntityManager) {
    this.changeSetComputer = new ChangeSetComputer(em, this.collectionUpdates);
  }
}

/** Implements the Unit of Work pattern: tracks entity changes, computes change sets, and flushes them to the database. */
export class UnitOfWork {
  /** map of references to managed entities */
  readonly #identityMap: IdentityMap;

  readonly #metadata: MetadataStorage;
  readonly #platform: Platform;
  readonly #eventManager: EventManager;
  readonly #comparator: EntityComparator;
  #pendingChanges?: PendingChanges;
  readonly #changeSetPersister: ChangeSetPersister;
  readonly #loadedEntities = new Set<AnyEntity>();
  readonly #flushQueue: { run: () => Promise<void>; reject: (error: unknown) => void }[] = [];
  #working = false;
  #reindexQueue?: Set<Collection<AnyEntity>>;

  readonly #em: EntityManager;

  /**
   * UoW lives in `@mikro-orm/core` alongside `EntityManager` and reaches `getAbortOptions`
   * (TS-protected) via cast — TS has no `friend` keyword, so this is the documented escape hatch.
   */
  get #abortOptions(): AbortQueryOptions | undefined {
    return (this.#em as unknown as { getAbortOptions(): AbortQueryOptions | undefined }).getAbortOptions();
  }

  get #pending(): PendingChanges {
    return (this.#pendingChanges ??= new PendingChanges(this.#em));
  }

  constructor(em: EntityManager) {
    this.#em = em;
    this.#metadata = this.#em.getMetadata();
    this.#platform = this.#em.getPlatform();
    this.#identityMap = new IdentityMap(this.#platform.getDefaultSchemaName());
    this.#eventManager = this.#em.getEventManager();
    this.#comparator = this.#em.getComparator();
    this.#changeSetPersister = new ChangeSetPersister(this.#em);
  }

  /** Merges an entity into the identity map, taking a snapshot of its current state. */
  merge<T extends object>(entity: T, visited?: Set<AnyEntity>): void {
    const wrapped = helper(entity);
    wrapped.__em = this.#em;

    if (!wrapped.hasPrimaryKey()) {
      return;
    }

    // skip new entities that could be linked from already persisted entity
    // that is being re-fetched (but allow calling `merge(e)` explicitly for those)
    if (!wrapped.__managed && visited) {
      return;
    }

    this.#identityMap.store(entity);
    wrapped.__managed = true;

    // if visited is available, we are cascading, and need to be careful when resetting the entity data
    // as there can be some entity with already changed state that is not yet flushed
    if (wrapped.__initialized && (!visited || !wrapped.__originalEntityData)) {
      wrapped.__originalEntityData = this.#comparator.prepareEntity(entity);
    }

    this.cascade(entity, Cascade.MERGE, visited ?? new Set<AnyEntity>());
  }

  /**
   * Entity data can wary in its shape, e.g. we might get a deep relation graph with joined strategy, but for diffing,
   * we need to normalize the shape, so relation values are only raw FKs. This method handles that.
   * @internal
   */
  normalizeEntityData<T extends object>(meta: EntityMetadata<T>, data: EntityData<T>): void {
    const forceUndefined = meta.forceUndefined ?? this.#em.config.get('forceUndefined');

    for (const key of Utils.keys(data)) {
      const prop = meta.properties[key];

      if (!prop) {
        continue;
      }

      if (
        [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
        Utils.isPlainObject(data[prop.name])
      ) {
        // Skip polymorphic relations - they use PolymorphicRef wrapper
        if (!prop.polymorphic) {
          // with `targetKey`, the FK holds that value instead of the PK
          data[prop.name] = prop.targetKey
            ? (data[prop.name] as Dictionary)[prop.targetKey]
            : Utils.getPrimaryKeyValues(data[prop.name], prop.targetMeta!, true);
        }
      } else if (
        [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
        prop.polymorphic &&
        Utils.isObject<Dictionary>(data[prop.name]) &&
        Object.hasOwn(data[prop.name] as Dictionary, 'constructor')
      ) {
        // a joined polymorphic row carries its target class in an own `constructor` property
        const row = data[prop.name] as Dictionary;
        const discriminator = QueryHelper.findDiscriminatorValue(prop.discriminatorMap!, row.constructor)!;
        const id = prop.targetKey
          ? row[prop.targetKey]
          : Utils.getPrimaryKeyValues(row, this.#metadata.get(row.constructor), true);
        data[prop.name] = new PolymorphicRef(discriminator, id) as EntityDataValue<T>;
      } else if (prop.kind === ReferenceKind.EMBEDDED && !prop.object && Utils.isPlainObject(data[prop.name])) {
        for (const p of prop.targetMeta!.props) {
          /* v8 ignore next */
          const prefix = prop.prefix === false ? '' : prop.prefix === true ? prop.name + '_' : prop.prefix;
          data[(prefix + p.name) as EntityKey] = data[prop.name as EntityKey][p.name];
        }

        data[prop.name] = Utils.getPrimaryKeyValues(data[prop.name], prop.targetMeta!, true);
      }

      if (prop.hydrate === false && prop.customType?.ensureComparable(meta, prop)) {
        const converted = prop.customType.convertToJSValue(data[key], this.#platform, {
          key,
          mode: 'hydration',
          force: true,
        });
        data[key] = prop.customType.convertToDatabaseValue(converted, this.#platform, { key, mode: 'hydration' });
      }

      // the hydrator assigns this very instance to the entity, an in-place mutation would otherwise go unnoticed
      if (data[key] instanceof Date) {
        data[key] = new Date(data[key]) as EntityDataValue<T>;
      } else if (prop.kind === ReferenceKind.EMBEDDED && prop.object) {
        // the same goes for dates and JSON values nested in object embeddables
        data[key] = clone(data[key]);
      }

      if (forceUndefined) {
        if (data[key] === null) {
          data[key] = undefined;
        }
      }
    }
  }

  /**
   * @internal
   */
  register<T extends object>(entity: T, data?: EntityData<T>, options?: RegisterOptions): T {
    this.#identityMap.store(entity);
    EntityHelper.ensurePropagation(entity);

    if (options?.newEntity) {
      return entity;
    }

    const wrapped = helper(entity);

    if (options?.loaded && wrapped.__initialized && !wrapped.__onLoadFired) {
      this.#loadedEntities.add(entity as AnyEntity);
    }

    wrapped.__em ??= this.#em;
    wrapped.__managed = true;

    if (data && (options?.refresh || !wrapped.__originalEntityData)) {
      this.normalizeEntityData(wrapped.__meta, data);

      for (const key of Utils.keys(data)) {
        const prop = wrapped.__meta.properties[key];

        if (prop) {
          wrapped.__loadedProperties.add(key);
        }
      }

      // a partial refresh must keep the snapshot of properties it did not reload
      wrapped.__originalEntityData =
        options?.refresh && wrapped.__originalEntityData ? { ...wrapped.__originalEntityData, ...data } : data;
    }

    return entity;
  }

  /**
   * @internal
   */
  async dispatchOnLoadEvent(): Promise<void> {
    for (const entity of this.#loadedEntities) {
      if (this.#eventManager.hasListeners(EventType.onLoad, entity.__meta)) {
        await this.#eventManager.dispatchEvent(EventType.onLoad, { entity, meta: entity.__meta, em: this.#em });
        helper(entity).__onLoadFired = true;
      }
    }

    this.#loadedEntities.clear();
  }

  /**
   * @internal
   */
  unmarkAsLoaded(entity: AnyEntity): void {
    this.#loadedEntities.delete(entity);
  }

  /**
   * Returns entity from the identity map. For composite keys, you need to pass an array of PKs in the same order as they are defined in `meta.primaryKeys`.
   */
  getById<T extends object>(
    entityName: EntityName<T>,
    id: Primary<T> | Primary<T>[],
    schema?: string,
    convertCustomTypes?: boolean,
  ): T | undefined {
    if (id == null || (Array.isArray(id) && id.length === 0)) {
      return undefined;
    }

    const meta = this.#metadata.find(entityName)!.root;
    let hash: string;

    if (meta.simplePK) {
      hash = '' + id;
    } else {
      let keys = Array.isArray(id) ? Utils.flatten(id as string[][]) : [id as string];
      keys = meta.getPrimaryProps(true).map((p, i) => {
        if (!convertCustomTypes && p.customType) {
          return p.customType.convertToDatabaseValue(keys[i], this.#platform, {
            key: p.name,
            mode: 'hydration',
          });
        }

        return keys[i];
      });
      hash = Utils.getPrimaryKeyHash(keys);
    }

    schema ??= meta.schema ?? this.#em.config.getSchema();

    if (schema) {
      hash = `${schema}:${hash}`;
    }

    return this.#identityMap.getByHash(meta, hash);
  }

  /**
   * Returns entity from the identity map by an alternate key (non-PK property).
   * @param convertCustomTypes - If true, the value is in database format and will be converted to JS format for lookup.
   *                             If false (default), the value is assumed to be in JS format already.
   */
  getByKey<T extends object>(
    entityName: EntityName<T>,
    key: string,
    value: unknown,
    schema?: string,
    convertCustomTypes?: boolean,
  ): T | undefined {
    const meta = this.#metadata.find(entityName)!.root;
    schema ??= meta.schema ?? this.#em.config.getSchema();
    const prop = meta.properties[key as EntityKey<T>];

    // Convert from DB format to JS format if needed
    if (convertCustomTypes && prop?.customType) {
      value = prop.customType.convertToJSValue(value, this.#platform, { mode: 'hydration' });
    }

    const hash = this.#identityMap.getKeyHash(key, '' + value, schema);
    const entity = this.#identityMap.getByHash(meta, hash) as Dictionary | undefined;

    // the entry is stale when the key changed via refresh or merge, unless only the unflushed value differs
    if (entity && '' + entity[key] !== '' + value) {
      // the snapshot holds the database value
      const dbValue = prop?.customType
        ? prop.customType.convertToDatabaseValue(value, this.#platform, { mode: 'serialization' })
        : value;

      if ('' + helper(entity).__originalEntityData?.[key] !== '' + dbValue) {
        return undefined;
      }
    }

    return entity as T | undefined;
  }

  /**
   * Stores an entity in the identity map under an alternate key (non-PK property).
   * Also sets the property value on the entity.
   * @param convertCustomTypes - If true, the value is in database format and will be converted to JS format.
   *                             If false (default), the value is assumed to be in JS format already.
   */
  storeByKey<T extends object>(
    entity: T,
    key: string,
    value: unknown,
    schema?: string,
    convertCustomTypes?: boolean,
  ): void {
    const meta = (entity as AnyEntity).__meta!.root;
    schema ??= meta.schema ?? this.#em.config.getSchema();
    const prop = meta.properties[key as EntityKey<T>];

    // Convert from DB format to JS format if needed
    if (convertCustomTypes && prop?.customType) {
      value = prop.customType.convertToJSValue(value, this.#platform, { mode: 'hydration' });
    }

    // Set the property on the entity
    (entity as Record<string, unknown>)[key] = value;

    this.#identityMap.storeByKey(entity, key, '' + value, schema);
  }

  /** Attempts to extract a primary key from the where condition and look up the entity in the identity map. */
  tryGetById<T extends object>(
    entityName: EntityName<T>,
    where: FilterQuery<T>,
    schema?: string,
    strict = true,
    convertCustomTypes?: boolean,
  ): T | null {
    const pk = Utils.extractPK(where, this.#metadata.find<T>(entityName), strict);

    if (pk == null) {
      return null;
    }

    return this.getById<T>(entityName, pk as Primary<T>, schema, convertCustomTypes)!;
  }

  /**
   * Returns map of all managed entities.
   */
  getIdentityMap(): IdentityMap {
    return this.#identityMap;
  }

  /**
   * Returns stored snapshot of entity state that is used for change set computation.
   */
  getOriginalEntityData<T extends object>(entity: T): EntityData<T> | undefined {
    return helper(entity).__originalEntityData;
  }

  /** Returns the set of entities scheduled for persistence. */
  getPersistStack(): Set<AnyEntity> {
    return this.#pending.persistStack;
  }

  /** Returns the set of entities scheduled for removal. */
  getRemoveStack(): Set<AnyEntity> {
    return this.#pending.removeStack;
  }

  /** Returns all computed change sets for the current flush. */
  getChangeSets(): ChangeSet<AnyEntity>[] {
    return [...this.#pending.changeSets.values()];
  }

  /** Returns all M:N collections that need synchronization. */
  getCollectionUpdates(): Collection<AnyEntity>[] {
    return [...this.#pending.collectionUpdates];
  }

  /** Returns extra updates needed for relations that could not be resolved in the initial pass. */
  getExtraUpdates(): Set<
    [
      AnyEntity,
      string | string[],
      AnyEntity | AnyEntity[] | Reference<any> | Collection<any>,
      ChangeSet<any> | undefined,
      ChangeSetType,
    ]
  > {
    return this.#pending.extraUpdates;
  }

  /** @internal */
  isInsideFlush(): boolean {
    return !!insideFlush.getStore();
  }

  /** Checks whether an auto-flush is needed before querying the given entity type. */
  shouldAutoFlush<T extends object>(meta: EntityMetadata<T>): boolean {
    const queuedActions = this.#pendingChanges?.queuedActions;

    if (!queuedActions?.size || insideFlush.getStore()) {
      return false;
    }

    if (queuedActions.has(meta.class) || queuedActions.has(meta.root.class)) {
      return true;
    }

    if (meta.discriminatorMap && Object.values(meta.discriminatorMap).some(v => queuedActions.has(v))) {
      return true;
    }

    return false;
  }

  /** @internal Schedules the pending entities of the given unit of work in this one. */
  copyPendingChanges(from: UnitOfWork): void {
    // read the field directly, the getter would create the state in the source just to find it empty
    const pending = from.#pendingChanges;

    pending?.persistStack.forEach(entity => this.persist(entity));
    pending?.orphanRemoveStack.forEach(entity => this.#pending.orphanRemoveStack.add(entity));
  }

  /** Clears the queue of entity types that triggered auto-flush detection. */
  clearActionsQueue(): void {
    this.#pendingChanges?.queuedActions.clear();
  }

  /** Computes and registers a change set for the given entity. */
  computeChangeSet<T extends object>(entity: T, type?: ChangeSetType): void {
    const wrapped = helper(entity);

    if (type === ChangeSetType.DELETE || type === ChangeSetType.DELETE_EARLY) {
      this.#pending.changeSets.set(entity, new ChangeSet(entity, type, {}, wrapped.__meta));
      return;
    }

    const cs = this.#pending.changeSetComputer.computeChangeSet(entity);

    if (!cs || this.checkUniqueProps(cs)) {
      return;
    }

    /* v8 ignore next */
    if (type) {
      cs.type = type;
    }

    this.initIdentifier(entity);

    const isTPT = wrapped.__meta.inheritanceType === 'tpt' && wrapped.__meta.tptParent;
    const leafCs = isTPT ? this.createTPTChangeSets(entity, cs) : cs;

    if (leafCs) {
      this.#pending.changeSets.set(entity, leafCs);
    }

    this.#pending.persistStack.delete(entity);
    wrapped.__originalEntityData = this.#comparator.prepareEntity(entity);
  }

  /** Recomputes and merges the change set for an already-tracked entity. */
  recomputeSingleChangeSet<T extends object>(entity: T): void {
    const changeSet = this.#pending.changeSets.get(entity);

    if (!changeSet) {
      return;
    }

    const cs = this.#pending.changeSetComputer.computeChangeSet(entity);

    if (cs && !this.checkUniqueProps(cs)) {
      const wrapped = helper(entity);

      // For TPT entities, update only each table's own properties so parent
      // columns don't leak into the leaf table's INSERT/UPDATE (GH #7455).
      if (wrapped.__meta.inheritanceType === 'tpt' && wrapped.__meta.tptParent) {
        for (const prop of wrapped.__meta.ownProps!) {
          if (prop.name in cs.payload) {
            (changeSet.payload as Dictionary)[prop.name] = (cs.payload as Dictionary)[prop.name];
          }
        }

        changeSet.tptChangeSets ??= [];
        let current: EntityMetadata | undefined = wrapped.__meta.tptParent;
        let idx = 0;

        while (current) {
          let parentCs = changeSet.tptChangeSets.find(pc => pc.meta === current);

          if (!parentCs) {
            parentCs = new ChangeSet(entity, changeSet.type, {} as EntityDictionary<T>, current as EntityMetadata<T>);
            parentCs.originalEntity = changeSet.originalEntity;
            changeSet.tptChangeSets.splice(idx, 0, parentCs);
          }

          idx++;

          for (const prop of current.ownProps!) {
            if (prop.name in cs.payload) {
              (parentCs.payload as Dictionary)[prop.name] = (cs.payload as Dictionary)[prop.name];
            }
          }

          current = current.tptParent;
        }
      } else {
        Object.assign(changeSet.payload, cs.payload);
      }

      wrapped.__originalEntityData = this.#comparator.prepareEntity(entity);
    }
  }

  /** Marks an entity for persistence, cascading to related entities. */
  persist<T extends object>(
    entity: T,
    visited?: Set<AnyEntity>,
    options: { checkRemoveStack?: boolean; cascade?: boolean } = {},
  ): void {
    EntityHelper.ensurePropagation(entity);

    if (options.checkRemoveStack && this.#pending.removeStack.has(entity)) {
      return;
    }

    const wrapped = helper(entity);
    this.#pending.persistStack.add(entity);
    this.#pending.queuedActions.add(wrapped.__meta.class);
    this.#pending.removeStack.delete(entity);

    if (!wrapped.__managed && wrapped.hasPrimaryKey()) {
      this.#identityMap.store(entity);
    }

    if (options.cascade ?? true) {
      this.cascade(entity, Cascade.PERSIST, visited, options);
    }
  }

  /** Marks an entity for removal, cascading to related entities. */
  remove<T extends object>(entity: T, visited?: Set<AnyEntity>, options: { cascade?: boolean } = {}): void {
    // a reference known only by its `targetKey` has no PK, so the delete would match nothing
    if (!helper(entity).__initialized && !helper(entity).hasPrimaryKey()) {
      throw ValidationError.referenceWithoutPK(entity);
    }

    // allow removing not managed entities if they are not part of the persist stack
    if (helper(entity).__managed || !this.#pending.persistStack.has(entity)) {
      this.#pending.removeStack.add(entity);
      this.#pending.queuedActions.add(helper(entity).__meta.class);
    } else {
      this.#pending.persistStack.delete(entity);
      this.#identityMap.delete(entity);
    }

    // unlink loaded inverse-side items only when the FK is `set null`, other delete rules are left to the database
    const entityMeta = helper(entity).__meta;
    for (const prop of entityMeta.bidirectionalRelations) {
      const inverseProp = prop.mappedBy || prop.inversedBy;
      const relation = Reference.unwrapReference(entity[prop.name] as T);
      const prop2 = prop.targetMeta!.properties[inverseProp];

      // skip relations that this entity's class can't actually participate in.
      // happens with STI: a child meta picks up a sibling's inverse-side relation via the root,
      // but the owning side targets the sibling — no collection can reference this entity.
      const inverseTarget = prop2.targetMeta!;
      if (
        inverseTarget.abstract
          ? inverseTarget.root.class !== entityMeta.root.class
          : inverseTarget.class !== entityMeta.class
      ) {
        continue;
      }

      if (
        prop.kind === ReferenceKind.ONE_TO_MANY &&
        prop2.deleteRule === 'set null' &&
        Utils.isCollection<AnyEntity>(relation)
      ) {
        for (const item of relation.getItems(false)) {
          delete item[inverseProp];
        }

        continue;
      }

      // inlined pivot M:N: scrub the deleted entity from each owning-side document's array;
      // the owner's collection update rides along inside its UPDATE changeset in the same flush
      if (
        prop.kind === ReferenceKind.MANY_TO_MANY &&
        prop.mappedBy &&
        !this.#platform.usesPivotTable() &&
        Utils.isCollection<AnyEntity>(relation)
      ) {
        if (!relation.isInitialized(true)) {
          throw ValidationError.cannotModifyInverseCollection(entity as AnyEntity, prop);
        }

        for (const owner of relation.getItems(false)) {
          const ownerColl = (owner as Dictionary)[inverseProp];

          if (Utils.isCollection(ownerColl)) {
            this.removeFromCollection(ownerColl, entity);
          }
        }

        continue;
      }

      const target = relation?.[inverseProp as keyof typeof relation] as unknown;

      if (relation && Utils.isCollection(target)) {
        this.removeFromCollection(target, entity);
      }
    }

    if (options.cascade ?? true) {
      this.cascade(entity, Cascade.REMOVE, visited);
    }
  }

  /**
   * Runs `cb` and updates the array indexes of the collections that `remove()` changed only once at the end,
   * so removing many items of one loaded collection stays linear.
   * @internal
   */
  batchRemovals(cb: () => void): void {
    const queue = (this.#reindexQueue = new Set());

    try {
      cb();
    } finally {
      this.#reindexQueue = undefined;
      queue.forEach(coll => coll.reindex());
    }
  }

  private removeFromCollection(coll: Collection<AnyEntity>, entity: AnyEntity): void {
    if (coll.removeWithoutPropagation(entity, !this.#reindexQueue)) {
      this.#reindexQueue?.add(coll);
    }
  }

  /** Flushes all pending changes to the database within a transaction. */
  async commit(): Promise<void> {
    if (this.#working) {
      if (insideFlush.getStore()) {
        throw ValidationError.cannotCommit();
      }

      return new Promise<void>((resolve, reject) => {
        this.#flushQueue.push({
          run: () => insideFlush.run(true, () => this.doCommit().then(resolve, reject)),
          reject,
        });
      });
    }

    try {
      this.#working = true;
      await insideFlush.run(true, () => this.doCommit());

      while (this.#flushQueue.length) {
        await this.#flushQueue.shift()!.run();
      }
    } catch (error) {
      // the cleanup below discards the pending changes, so the queued flushes have nothing left to persist
      this.#flushQueue.splice(0).forEach(flush => flush.reject(error));
      throw error;
    } finally {
      this.postCommitCleanup();
      this.#working = false;
    }
  }

  private async doCommit(): Promise<void> {
    const oldTx = this.#em.getTransactionContext();

    try {
      await this.#eventManager.dispatchEvent(EventType.beforeFlush, { em: this.#em, uow: this });
      this.computeChangeSets();

      for (const cs of this.#pending.changeSets.values()) {
        cs.entity.__helper.__processing = true;
      }

      await this.#eventManager.dispatchEvent(EventType.onFlush, { em: this.#em, uow: this });
      this.filterCollectionUpdates();

      // nothing to do, do not start transaction
      if (
        this.#pending.changeSets.size === 0 &&
        this.#pending.collectionUpdates.size === 0 &&
        this.#pending.extraUpdates.size === 0
      ) {
        await this.#eventManager.dispatchEvent(EventType.afterFlush, { em: this.#em, uow: this });
        return;
      }

      const groups = this.getChangeSetGroups();
      const platform = this.#em.getPlatform();
      const runInTransaction =
        !this.#em.isInTransaction() &&
        !this.#em.isTransactionDisabled() &&
        platform.supportsTransactions() &&
        this.#em.config.get('implicitTransactions');

      if (runInTransaction) {
        const loggerContext = Utils.merge(
          { id: this.#em._id },
          this.#em.getLoggerContext({ disableContextResolution: true }),
        );
        await this.#em.getConnection('write').transactional(trx => this.persistToDatabase(groups, trx), {
          ctx: oldTx,
          sessionContext: this.#em.getTransactionSessionContext(),
          eventBroadcaster: new TransactionEventBroadcaster(this.#em),
          loggerContext,
        });
      } else {
        await this.persistToDatabase(groups, this.#em.getTransactionContext());
      }
      this.resetTransaction(oldTx);

      for (const cs of this.#pending.changeSets.values()) {
        cs.entity.__helper.__processing = false;
      }

      await this.#eventManager.dispatchEvent(EventType.afterFlush, { em: this.#em, uow: this });
    } finally {
      this.resetTransaction(oldTx);
    }
  }

  async lock<T extends object>(entity: T, options: LockOptions): Promise<void> {
    if (!this.getById((entity as Dictionary).constructor, helper(entity).__primaryKeys, helper(entity).__schema)) {
      throw ValidationError.entityNotManaged(entity);
    }

    const meta = this.#metadata.find<T>((entity as Dictionary).constructor)!;

    if (options.lockMode === LockMode.OPTIMISTIC) {
      await this.lockOptimistic(entity, meta, options.lockVersion!);
    } else if (options.lockMode != null && options.lockMode !== LockMode.NONE) {
      await this.lockPessimistic(entity, options);
    }
  }

  clear(): void {
    this.#identityMap.clear();
    this.#loadedEntities.clear();
    this.postCommitCleanup();
  }

  unsetIdentity(entity: AnyEntity): void {
    this.#identityMap.delete(entity);
    this.#pendingChanges?.persistStack.delete(entity);
    this.#pendingChanges?.removeStack.delete(entity);
    this.#pendingChanges?.orphanRemoveStack.delete(entity);
    const wrapped = helper(entity);
    const serializedPK = wrapped.getSerializedPrimaryKey();

    // remove references of this entity in all managed entities, otherwise flushing could reinsert the entity
    for (const { meta, prop } of wrapped.__meta.referencingProperties) {
      for (const referrer of this.#identityMap.getStore(meta.root).values()) {
        if (!(referrer instanceof meta.class)) {
          continue;
        }

        const rel = Reference.unwrapReference(referrer[prop.name] as object);

        if (Utils.isCollection(rel)) {
          rel.removeWithoutPropagation(entity);
        } else if (
          rel &&
          (prop.mapToPk
            ? helper(this.#em.getReference(prop.targetMeta!.class, rel)).getSerializedPrimaryKey() === serializedPK
            : rel === entity)
        ) {
          if (prop.formula) {
            delete referrer[prop.name];
          } else if (prop.primary) {
            // the referrer's primary key contains the removed entity, so its identity cannot survive the removal
            this.unsetIdentity(referrer);
          } else if ((prop.inversedBy || prop.mappedBy) && !prop.mapToPk) {
            // relations with an inverse side are backed by `__data` to allow propagation
            delete helper(referrer).__data[prop.name];
          } else {
            delete referrer[prop.name];
          }
        }
      }
    }

    // `delete` would switch the wrapper to dictionary mode
    wrapped.__identifier = undefined;
    wrapped.__originalEntityData = undefined;
    wrapped.__managed = false;
  }

  computeChangeSets(): void {
    const pending = this.#pending;
    pending.changeSets.clear();
    const visited = new Set<AnyEntity>();

    if (pending.removeStack.size > 0) {
      this.batchRemovals(() => {
        for (const entity of pending.removeStack) {
          this.cascade(entity, Cascade.REMOVE, visited);
        }
      });
    }

    visited.clear();
    const persistOptions = { checkRemoveStack: true };

    for (const entity of this.#identityMap) {
      if (
        !pending.removeStack.has(entity) &&
        !pending.persistStack.has(entity) &&
        !pending.orphanRemoveStack.has(entity)
      ) {
        this.cascade(entity, Cascade.PERSIST, visited, persistOptions);
      }
    }

    for (const entity of pending.persistStack) {
      this.cascade(entity, Cascade.PERSIST, visited, persistOptions);
    }

    visited.clear();
    // perf: every traversal starts with an empty `processed` set, reuse one instead of allocating it per entity
    const processed = new Set<AnyEntity>();

    for (const entity of pending.persistStack) {
      processed.clear();
      this.findNewEntities(entity, visited, 0, processed);
    }

    for (const entity of pending.orphanRemoveStack) {
      if (!helper(entity).__processing) {
        pending.removeStack.add(entity);
      }
    }

    // Check insert stack if there are any entities matching something from delete stack. This can happen when recreating entities.
    const inserts: Dictionary<ChangeSet<any>[]> = {};

    for (const cs of pending.changeSets.values()) {
      if (cs.type === ChangeSetType.CREATE) {
        inserts[cs.meta.uniqueName] ??= [];
        inserts[cs.meta.uniqueName].push(cs);
      }
    }

    for (const cs of pending.changeSets.values()) {
      if (cs.type === ChangeSetType.UPDATE) {
        this.findEarlyUpdates(cs, inserts[cs.meta.uniqueName]);
      }
    }

    // hashes of the inserts' PKs and unique values per type, built lazily, so matching a removed entity is a set lookup
    const insertHashes: Dictionary<Set<string | null>> = {};
    let hasEarlyDeletes = false;

    for (const entity of pending.removeStack) {
      const wrapped = helper(entity);

      /* v8 ignore next */
      if (wrapped.__processing) {
        continue;
      }

      const uniqueName = wrapped.__meta.uniqueName;
      let hashes = insertHashes[uniqueName];

      if (!hashes) {
        hashes = insertHashes[uniqueName] = new Set();

        for (const cs of inserts[uniqueName] ?? []) {
          hashes.add(cs.getSerializedPrimaryKey());

          for (const hash of this.expandUniqueProps(cs.entity)) {
            hashes.add(hash);
          }
        }
      }

      // without inserts of this type (the common case), there is nothing to match the removed entity against
      const early =
        hashes.size > 0 &&
        [wrapped.getSerializedPrimaryKey(), ...this.expandUniqueProps(entity)].some(hash => hashes.has(hash));
      const type = early ? ChangeSetType.DELETE_EARLY : ChangeSetType.DELETE;

      this.computeChangeSet(entity, type);
      hasEarlyDeletes ||= early;
    }

    // other removed rows can block the early deletes via FK, so they need to go early too, repeat to cover deeper levels
    while (hasEarlyDeletes) {
      hasEarlyDeletes = false;

      for (const cs of pending.changeSets.values()) {
        const isBlocking = (prop: EntityProperty) =>
          (prop.kind === ReferenceKind.MANY_TO_ONE || prop.owner) &&
          prop.createForeignKeyConstraint &&
          prop.deleteRule !== 'set null' &&
          prop.deferMode !== DeferMode.INITIALLY_DEFERRED &&
          pending.changeSets.get(Reference.unwrapReference(cs.entity[prop.name]))?.type === ChangeSetType.DELETE_EARLY;

        if (cs.type === ChangeSetType.DELETE && cs.meta.relations.some(isBlocking)) {
          cs.type = ChangeSetType.DELETE_EARLY;
          hasEarlyDeletes = true;
        }
      }
    }
  }

  scheduleExtraUpdate<T extends object>(changeSet: ChangeSet<T>, props: EntityProperty<T>[]): void {
    if (props.length === 0) {
      return;
    }

    let conflicts = false;
    let type = ChangeSetType.UPDATE;

    if (!props.some(prop => prop.name in changeSet.payload)) {
      return;
    }

    const check = (cs: ChangeSet<any>) => {
      for (const prop of props) {
        if (prop.name in cs.payload && cs.rootMeta === changeSet.rootMeta && cs.type === changeSet.type) {
          conflicts = true;

          if (changeSet.payload[prop.name] == null) {
            type = ChangeSetType.UPDATE_EARLY;
          }
        }
      }
    };

    for (const cs of this.#pending.changeSets.values()) {
      check(cs);
      // TPT parent table change sets are not in the map, only attached to the leaf one
      cs.tptChangeSets?.forEach(check);
    }

    if (!conflicts) {
      return;
    }

    this.#pending.extraUpdates.add([
      changeSet.entity,
      props.map(p => p.name),
      props.map(p => changeSet.entity[p.name]),
      changeSet,
      type,
    ]);

    for (const p of props) {
      delete changeSet.entity[p.name];
      delete changeSet.payload[p.name];
    }
  }

  scheduleOrphanRemoval(entity?: AnyEntity, visited?: Set<AnyEntity>): void {
    if (entity) {
      const wrapped = helper(entity);
      wrapped.__em = this.#em;
      this.#pending.orphanRemoveStack.add(entity);
      this.#pending.queuedActions.add(wrapped.__meta.class);
      this.cascade(entity, Cascade.SCHEDULE_ORPHAN_REMOVAL, visited);
    }
  }

  cancelOrphanRemoval(entity: AnyEntity, visited?: Set<AnyEntity>): void {
    this.#pendingChanges?.orphanRemoveStack.delete(entity);
    this.cascade(entity, Cascade.CANCEL_ORPHAN_REMOVAL, visited);
  }

  getOrphanRemoveStack(): Set<AnyEntity> {
    return this.#pending.orphanRemoveStack;
  }

  getChangeSetPersister(): ChangeSetPersister {
    return this.#changeSetPersister;
  }

  private findNewEntities<T extends object>(
    entity: T,
    visited: Set<AnyEntity>,
    idx: number,
    processed: Set<AnyEntity>,
  ): void {
    if (visited.has(entity)) {
      return;
    }

    visited.add(entity);
    processed.add(entity);
    const wrapped = helper(entity);

    if (wrapped.__processing || this.#pending.removeStack.has(entity) || this.#pending.orphanRemoveStack.has(entity)) {
      return;
    }

    // Set entityManager default schema
    wrapped.__schema ??= this.#em.schema;
    this.initIdentifier(entity);

    for (const prop of wrapped.__meta.relations) {
      // perf: a relation outside of embeddables has a single target, so skip the allocations of `unwrapProperty`
      if (!prop.object && !prop.array && !prop.embedded) {
        if (entity[prop.name] != null) {
          this.processReference(
            entity,
            prop,
            Reference.unwrapReference(entity[prop.name] as object),
            visited,
            processed,
            idx,
          );
        }

        continue;
      }

      const targets = Utils.unwrapProperty(entity, wrapped.__meta, prop);
      for (const [target] of targets) {
        const kind = Reference.unwrapReference(target as object);
        this.processReference(entity, prop, kind, visited, processed, idx);
      }
    }

    const changeSet = this.#pending.changeSetComputer.computeChangeSet(entity);

    if (changeSet && !this.checkUniqueProps(changeSet)) {
      // For TPT child entities, create changesets for each table in hierarchy
      const isTPT = wrapped.__meta.inheritanceType === 'tpt' && wrapped.__meta.tptParent;
      const leafCs = isTPT ? this.createTPTChangeSets(entity, changeSet) : changeSet;

      if (leafCs) {
        this.#pending.changeSets.set(entity, leafCs);
      }
    }
  }

  /**
   * For TPT inheritance, creates separate changesets for each table in the hierarchy.
   * Uses the same entity instance for all changesets - only the metadata and payload differ.
   */
  private createTPTChangeSets<T extends object>(entity: T, originalChangeSet: ChangeSet<T>): ChangeSet<T> | undefined {
    const meta = helper(entity).__meta;
    const isCreate = originalChangeSet.type === ChangeSetType.CREATE;
    let current: EntityMetadata | undefined = meta;
    let leafCs: ChangeSet<T> | undefined;
    const parentChangeSets: ChangeSet<T>[] = [];

    while (current) {
      const isRoot = !current.tptParent;
      const payload: Dictionary = {};

      for (const prop of current.ownProps!) {
        if (prop.name in originalChangeSet.payload) {
          payload[prop.name] = (originalChangeSet.payload as Dictionary)[prop.name];
        }
      }

      // For CREATE on non-root tables, include the PK (EntityIdentifier for deferred resolution)
      if (isCreate && !isRoot) {
        const wrapped = helper(entity);
        const identifier = wrapped.__identifier;
        const identifiers = Array.isArray(identifier) ? identifier : [identifier];
        for (let i = 0; i < current.primaryKeys.length; i++) {
          const pk = current.primaryKeys[i];
          payload[pk] = identifiers[i] ?? (originalChangeSet.payload as Dictionary)[pk];
        }
      }

      // the table declaring the version property or a concurrency check still needs its bump and lock check
      if (!isCreate && Object.keys(payload).length === 0 && !current.hasOptimisticLock()) {
        current = current.tptParent;
        continue;
      }

      const cs = new ChangeSet(
        entity,
        originalChangeSet.type,
        payload as EntityDictionary<T>,
        current as EntityMetadata<T>,
      );
      cs.originalEntity = originalChangeSet.originalEntity;

      if (current === meta) {
        leafCs = cs;
      } else {
        parentChangeSets.push(cs);
      }

      current = current.tptParent;
    }

    // When only parent properties changed (UPDATE), leaf payload is empty—create a stub anchor
    if (!leafCs && parentChangeSets.length > 0) {
      leafCs = new ChangeSet(entity, originalChangeSet.type, {} as EntityDictionary<T>, meta);
      leafCs.originalEntity = originalChangeSet.originalEntity;
    }

    // parent table change sets are not registered on their own, only attached to the leaf one
    if (leafCs && parentChangeSets.length > 0) {
      leafCs.tptChangeSets = parentChangeSets;
    }

    return leafCs;
  }

  /**
   * Returns `true` when the change set should be skipped as it will be empty after the extra update.
   */
  private checkUniqueProps<T extends object>(changeSet: ChangeSet<T>): boolean {
    if (changeSet.type !== ChangeSetType.UPDATE) {
      return false;
    }

    // when changing a unique nullable property (or a 1:1 relation), we can't do it in a single
    // query as it would cause unique constraint violations
    const uniqueProps = changeSet.meta.uniqueProps.filter(prop => {
      return prop.nullable || changeSet.type !== ChangeSetType.CREATE;
    });
    this.scheduleExtraUpdate(changeSet, uniqueProps);

    return changeSet.type === ChangeSetType.UPDATE && !Utils.hasObjectKeys(changeSet.payload);
  }

  private expandUniqueProps<T extends object>(entity: T): string[] {
    const wrapped = helper(entity);

    if (!wrapped.__meta.hasUniqueProps) {
      return [];
    }

    const simpleUniqueHashes = wrapped.__meta.uniqueProps
      .map(prop => {
        if (entity[prop.name] != null) {
          return prop.kind === ReferenceKind.SCALAR || prop.mapToPk
            ? entity[prop.name]
            : helper(entity[prop.name]!).getSerializedPrimaryKey();
        }

        if (wrapped.__originalEntityData?.[prop.name] != null) {
          return Utils.getPrimaryKeyHash(Utils.asArray(wrapped.__originalEntityData[prop.name] as string));
        }

        return undefined;
      })
      .filter(i => i) as string[];

    const compoundUniqueHashes = wrapped.__meta.uniques
      .map(unique => {
        const props = Utils.asArray<EntityKey<T>>(unique.properties);

        if (props.every(prop => entity[prop] != null)) {
          return Utils.getPrimaryKeyHash(
            props.map(p => {
              const prop = wrapped.__meta.properties[p];
              return prop.kind === ReferenceKind.SCALAR || prop.mapToPk
                ? entity[prop.name]
                : helper(entity[prop.name as EntityKey]).getSerializedPrimaryKey();
            }) as any,
          );
        }

        return undefined;
      })
      .filter(i => i) as string[];

    return simpleUniqueHashes.concat(compoundUniqueHashes);
  }

  private initIdentifier<T extends object>(entity: T): void {
    const wrapped = entity && helper(entity);

    if (!wrapped || wrapped.__identifier || wrapped.hasPrimaryKey()) {
      return;
    }

    const pks = wrapped.__meta.getPrimaryProps();
    const idents: EntityIdentifier[] = [];

    for (const pk of pks) {
      if (pk.kind === ReferenceKind.SCALAR) {
        idents.push(new EntityIdentifier(entity[pk.name] as IPrimaryKeyValue));
      } else if (entity[pk.name]) {
        this.initIdentifier(entity[pk.name] as object);
        idents.push(helper(entity[pk.name] as AnyEntity)?.__identifier as EntityIdentifier);
      }
    }

    if (pks.length === 1) {
      wrapped.__identifier = idents[0];
    } else {
      wrapped.__identifier = idents;
    }
  }

  private processReference<T extends object>(
    parent: T,
    prop: EntityProperty<T>,
    kind: any,
    visited: Set<AnyEntity>,
    processed: Set<AnyEntity>,
    idx: number,
  ): void {
    const isToOne = prop.kind === ReferenceKind.MANY_TO_ONE || prop.kind === ReferenceKind.ONE_TO_ONE;

    if (isToOne && Utils.isEntity(kind)) {
      return this.processToOneReference(kind, visited, processed, idx);
    }

    if (Utils.isCollection<any>(kind)) {
      for (const item of kind.getItems(false)) {
        // propagate schema from parent
        if (!item.__helper!.__originalEntityData) {
          item.__helper!.__schema ??= helper(parent).__schema;
        }
      }

      if (prop.kind === ReferenceKind.MANY_TO_MANY && kind.isDirty()) {
        this.processToManyReference(kind, visited, processed, parent, prop);
      }
    }
  }

  private processToOneReference(kind: any, visited: Set<AnyEntity>, processed: Set<AnyEntity>, idx: number): void {
    if (!kind.__helper!.__managed) {
      this.findNewEntities(kind, visited, idx, processed);
    }
  }

  private processToManyReference<T extends object>(
    collection: Collection<AnyEntity>,
    visited: Set<AnyEntity>,
    processed: Set<AnyEntity>,
    parent: T,
    prop: EntityProperty<T>,
  ): void {
    if (this.isCollectionSelfReferenced(collection, processed)) {
      this.#pending.extraUpdates.add([parent, prop.name, collection, undefined, ChangeSetType.UPDATE]);
      const coll = new Collection<AnyEntity, T>(parent);
      coll.property = prop as EntityProperty;
      parent[prop.name as keyof T] = coll as unknown as T[keyof T];

      return;
    }

    collection
      .getItems(false)
      .filter(item => !item.__helper!.__originalEntityData)
      .forEach(item => this.findNewEntities(item, visited, 0, processed));
  }

  private async runHooks<T extends object>(type: EventType, changeSet: ChangeSet<T>, sync = false): Promise<void> {
    const meta = changeSet.meta;

    if (!this.#eventManager.hasListeners(type, meta)) {
      return;
    }

    if (!sync) {
      await this.#eventManager.dispatchEvent(type, { entity: changeSet.entity, meta, em: this.#em, changeSet });
      return;
    }

    const copy = this.#comparator.prepareEntity(changeSet.entity) as T;
    await this.#eventManager.dispatchEvent(type, { entity: changeSet.entity, meta, em: this.#em, changeSet });
    const current = this.#comparator.prepareEntity(changeSet.entity) as T;
    const diff = this.#comparator.diffEntities<T>(changeSet.meta.class, copy, current);
    Object.assign(changeSet.payload, diff);
    const wrapped = helper(changeSet.entity);

    if (wrapped.__identifier) {
      const idents = Utils.asArray(wrapped.__identifier);
      let i = 0;

      for (const pk of wrapped.__meta.primaryKeys) {
        if (diff[pk]) {
          idents[i].setValue(diff[pk] as IPrimaryKeyValue);
        }

        i++;
      }
    }
  }

  private postCommitCleanup(): void {
    const pending = this.#pendingChanges;
    this.#working = false;

    if (!pending) {
      return;
    }

    for (const cs of pending.changeSets.values()) {
      const wrapped = helper(cs.entity);
      wrapped.__processing = false;
      // `delete` would switch the wrapper to dictionary mode for the rest of the entity's life
      wrapped.__pk = undefined;
    }

    pending.persistStack.clear();
    pending.removeStack.clear();
    pending.orphanRemoveStack.clear();
    pending.changeSets.clear();
    pending.collectionUpdates.clear();
    pending.extraUpdates.clear();
    pending.queuedActions.clear();
  }

  private cascade<T extends object>(
    entity: T,
    type: Cascade,
    visited = new Set<AnyEntity>(),
    options: { checkRemoveStack?: boolean; cascade?: boolean } = {},
  ): void {
    if (visited.has(entity)) {
      return;
    }

    visited.add(entity);

    switch (type) {
      case Cascade.PERSIST:
        this.persist(entity, visited, options);
        break;
      case Cascade.MERGE:
        this.merge(entity, visited);
        break;
      case Cascade.REMOVE:
        this.remove(entity, visited, options);
        break;
      case Cascade.SCHEDULE_ORPHAN_REMOVAL:
        this.scheduleOrphanRemoval(entity, visited);
        break;
      case Cascade.CANCEL_ORPHAN_REMOVAL:
        this.cancelOrphanRemoval(entity, visited);
        break;
    }

    for (const prop of helper(entity).__meta.relations) {
      this.cascadeReference<T>(entity, prop, type, visited, options);
    }
  }

  private cascadeReference<T extends object>(
    entity: T,
    prop: EntityProperty<T>,
    type: Cascade,
    visited: Set<AnyEntity>,
    options: { checkRemoveStack?: boolean },
  ): void {
    this.fixMissingReference(entity, prop);

    if (!this.shouldCascade(prop, type)) {
      return;
    }

    const kind = Reference.unwrapReference(entity[prop.name] as object) as T | Collection<AnyEntity>;

    if ((prop.kind === ReferenceKind.MANY_TO_ONE || prop.kind === ReferenceKind.ONE_TO_ONE) && Utils.isEntity(kind)) {
      return this.cascade(kind as T, type, visited, options);
    }

    const collection = kind as Collection<AnyEntity>;

    if ((prop.kind === ReferenceKind.ONE_TO_MANY || prop.kind === ReferenceKind.MANY_TO_MANY) && collection) {
      for (const item of collection.getItems(false)) {
        this.cascade(item, type, visited, options);
      }
    }
  }

  private isCollectionSelfReferenced(collection: Collection<AnyEntity>, processed: Set<AnyEntity>): boolean {
    const filtered = collection.getItems(false).filter(item => !helper(item).__originalEntityData);
    return filtered.some(items => processed.has(items));
  }

  private shouldCascade(prop: EntityProperty, type: Cascade): boolean {
    if (
      prop.orphanRemoval &&
      (type === Cascade.REMOVE ||
        type === Cascade.SCHEDULE_ORPHAN_REMOVAL ||
        type === Cascade.CANCEL_ORPHAN_REMOVAL ||
        type === Cascade.ALL)
    ) {
      return true;
    }

    // ignore user settings for merge, it is kept only for back compatibility, this should have never been configurable
    if (type === Cascade.MERGE) {
      return true;
    }

    return prop.cascade && (prop.cascade.includes(type) || prop.cascade.includes(Cascade.ALL));
  }

  private async lockPessimistic<T extends object>(entity: T, options: LockOptions): Promise<void> {
    if (!this.#em.isInTransaction()) {
      throw ValidationError.transactionRequired();
    }

    await this.#em.getDriver().lockPessimistic(entity, { ctx: this.#em.getTransactionContext(), ...options });
  }

  private async lockOptimistic<T extends object>(
    entity: T,
    meta: EntityMetadata<T>,
    version: number | Date,
  ): Promise<void> {
    if (!meta.versionProperty) {
      throw OptimisticLockError.notVersioned(meta);
    }

    if (typeof version === 'undefined') {
      return;
    }

    const wrapped = helper(entity);

    if (!wrapped.__initialized) {
      await wrapped.init();
    }

    const previousVersion = entity[meta.versionProperty] as unknown as Date | number;

    if (previousVersion !== version) {
      throw OptimisticLockError.lockFailedVersionMismatch(entity, version, previousVersion);
    }
  }

  private fixMissingReference<T extends object>(entity: T, prop: EntityProperty<T>): void {
    const reference = entity[prop.name] as object;
    const target = Reference.unwrapReference(reference);

    if (
      (prop.kind === ReferenceKind.MANY_TO_ONE || prop.kind === ReferenceKind.ONE_TO_ONE) &&
      target &&
      !prop.mapToPk
    ) {
      if (!Utils.isEntity(target)) {
        entity[prop.name] = this.#em.getReference(prop.targetMeta!.class, target, {
          wrapped: !!prop.ref,
        }) as EntityValue<T>;
      } else if (!helper(target).__initialized && !helper(target).__em) {
        const pk = helper(target).getPrimaryKey();
        entity[prop.name] = this.#em.getReference(prop.targetMeta!.class, pk, {
          wrapped: !!prop.ref,
        }) as EntityValue<T>;
      }
    }

    // perf: set the `Collection._property` to skip the getter, as it can be slow when there are a lot of relations
    if (Utils.isCollection<AnyEntity, T>(target)) {
      target.property = prop as EntityProperty;
    }

    const isCollection = prop.kind === ReferenceKind.ONE_TO_MANY || prop.kind === ReferenceKind.MANY_TO_MANY;

    if (isCollection && Array.isArray(target)) {
      const collection = new Collection<AnyEntity>(entity);
      collection.property = prop as EntityProperty;
      entity[prop.name as keyof T] = collection as unknown as T[keyof T];
      collection.set(target as AnyEntity[]);
    }
  }

  private async persistToDatabase(
    groups: { [K in ChangeSetType]: Map<number, ChangeSet<any>[]> },
    ctx?: Transaction,
  ): Promise<void> {
    if (ctx) {
      this.#em.setTransactionContext(ctx);
    }

    const commitOrder = this.getCommitOrder();
    const commitOrderReversed = [...commitOrder].reverse();

    // early delete - when we recreate entity in the same UoW, we need to issue those delete queries before inserts
    for (const meta of commitOrderReversed) {
      await this.commitDeleteChangeSets(groups[ChangeSetType.DELETE_EARLY].get(meta._id) ?? [], ctx);
    }

    // early update - when we recreate entity in the same UoW, we need to issue those delete queries before inserts
    for (const meta of commitOrder) {
      await this.commitUpdateChangeSets(groups[ChangeSetType.UPDATE_EARLY].get(meta._id) ?? [], ctx);
    }

    // extra updates
    await this.commitExtraUpdates(ChangeSetType.UPDATE_EARLY, ctx);

    // create
    for (const meta of commitOrder) {
      await this.commitCreateChangeSets(groups[ChangeSetType.CREATE].get(meta._id) ?? [], ctx);
    }

    // update
    for (const meta of commitOrder) {
      await this.commitUpdateChangeSets(groups[ChangeSetType.UPDATE].get(meta._id) ?? [], ctx);
    }

    // extra updates
    await this.commitExtraUpdates(ChangeSetType.UPDATE, ctx);

    // collection updates
    await this.commitCollectionUpdates(ctx);

    // delete - entity deletions need to be in reverse commit order
    for (const meta of commitOrderReversed) {
      await this.commitDeleteChangeSets(groups[ChangeSetType.DELETE].get(meta._id) ?? [], ctx);
    }

    // take snapshots of all persisted collections
    const visited = new Set<object>();

    for (const changeSet of this.#pending.changeSets.values()) {
      this.takeCollectionSnapshots(changeSet.entity, visited);
    }
  }

  private async commitCreateChangeSets<T extends object>(changeSets: ChangeSet<T>[], ctx?: Transaction): Promise<void> {
    if (changeSets.length === 0) {
      return;
    }

    const props = changeSets[0].meta.root.relations.filter(prop => {
      return (
        (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner) ||
        prop.kind === ReferenceKind.MANY_TO_ONE ||
        (prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner && !this.#platform.usesPivotTable())
      );
    });

    for (const changeSet of changeSets) {
      this.findExtraUpdates(changeSet, props);
      await this.runHooks(EventType.beforeCreate, changeSet, true);
    }

    await this.#changeSetPersister.executeInserts(changeSets, { ctx, ...this.#abortOptions });

    for (const changeSet of changeSets) {
      // For TPT entities, use the full entity snapshot instead of the partial changeset payload,
      // since each table's changeset only contains its own properties. Without this, the snapshot
      // would only have the last table's properties, causing spurious UPDATEs on next flush (GH #7454).
      const data =
        changeSet.meta.inheritanceType === 'tpt'
          ? (this.#comparator.prepareEntity(changeSet.entity) as EntityData<T>)
          : changeSet.payload;
      this.register<T>(changeSet.entity, data, { refresh: true });
      await this.runHooks(EventType.afterCreate, changeSet);
    }
  }

  private findExtraUpdates<T extends object>(changeSet: ChangeSet<T>, props: EntityProperty<T>[]): void {
    for (const prop of props) {
      const ref = changeSet.entity[prop.name];

      if (!ref || prop.deferMode === DeferMode.INITIALLY_DEFERRED) {
        continue;
      }

      if (Utils.isCollection(ref)) {
        ref.getItems(false).some(item => {
          const cs = this.#pending.changeSets.get(Reference.unwrapReference(item));
          const isScheduledForInsert = cs?.type === ChangeSetType.CREATE && !cs.persisted;

          if (isScheduledForInsert) {
            this.scheduleExtraUpdate(changeSet, [prop]);
            return true;
          }

          return false;
        });
        continue;
      }

      const refEntity = Reference.unwrapReference(ref);

      // For mapToPk properties, the value is a primitive (string/array), not an entity
      if (!Utils.isEntity(refEntity)) {
        continue;
      }

      // For TPT entities, check if the ROOT table's changeset has been persisted
      // (since the FK is to the root table, not the concrete entity's table)
      let cs = this.#pending.changeSets.get(refEntity);

      if (cs?.tptChangeSets?.length) {
        // Root table changeset is the last one (ordered immediate parent → root)
        cs = cs.tptChangeSets[cs.tptChangeSets.length - 1];
      }

      const isScheduledForInsert = cs?.type === ChangeSetType.CREATE && !cs.persisted;

      if (isScheduledForInsert) {
        this.scheduleExtraUpdate(changeSet, [prop]);
      }
    }
  }

  private findEarlyUpdates<T extends object>(changeSet: ChangeSet<T>, inserts: ChangeSet<T>[] = []): void {
    const props = changeSet.meta.uniqueProps;

    for (const prop of props) {
      const propEmpty = changeSet.payload[prop.name] === null || changeSet.payload[prop.name] === undefined;

      if (
        prop.name in changeSet.payload &&
        // We only want to update early if the unique property on the changeset is going to be empty, so that
        // the previous unique value can be set on a different entity without constraint issues
        propEmpty &&
        // scanning the inserts goes last, as most of the updates do not empty a unique property
        inserts.some(c => Utils.equals(c.payload[prop.name], changeSet.originalEntity![prop.name]))
      ) {
        changeSet.type = ChangeSetType.UPDATE_EARLY;
      }
    }
  }

  private async commitUpdateChangeSets<T extends object>(
    changeSets: ChangeSet<T>[],
    ctx?: Transaction,
    batched = true,
  ): Promise<void> {
    if (changeSets.length === 0) {
      return;
    }

    for (const changeSet of changeSets) {
      await this.runHooks(EventType.beforeUpdate, changeSet, true);
    }

    await this.#changeSetPersister.executeUpdates(changeSets, batched, { ctx, ...this.#abortOptions });

    for (const changeSet of changeSets) {
      const wrapped = helper(changeSet.entity);
      wrapped.__originalEntityData = this.#comparator.prepareEntity(changeSet.entity);

      // re-index so the entity is found by its new `targetKey` values instead of the old ones
      if (changeSet.meta.root.targetKeys?.some(key => key in changeSet.payload)) {
        this.#identityMap.delete(changeSet.entity);
        this.#identityMap.store(changeSet.entity);
      }

      if (!wrapped.__initialized) {
        for (const prop of changeSet.meta.relations) {
          if (
            [ReferenceKind.MANY_TO_MANY, ReferenceKind.ONE_TO_MANY].includes(prop.kind) &&
            changeSet.entity[prop.name] == null
          ) {
            changeSet.entity[prop.name] = Collection.create(
              changeSet.entity,
              prop.name,
              undefined,
              wrapped.isInitialized(),
            ) as EntityValue<T>;
          }
        }

        wrapped.__initialized = true;
      }

      await this.runHooks(EventType.afterUpdate, changeSet);
    }
  }

  private async commitDeleteChangeSets<T extends object>(changeSets: ChangeSet<T>[], ctx?: Transaction): Promise<void> {
    if (changeSets.length === 0) {
      return;
    }

    for (const changeSet of changeSets) {
      await this.runHooks(EventType.beforeDelete, changeSet, true);
    }

    await this.#changeSetPersister.executeDeletes(changeSets, { ctx, ...this.#abortOptions });

    for (const changeSet of changeSets) {
      this.unsetIdentity(changeSet.entity);
      await this.runHooks(EventType.afterDelete, changeSet);
    }
  }

  private async commitExtraUpdates(
    type: ChangeSetType.UPDATE | ChangeSetType.UPDATE_EARLY,
    ctx?: Transaction,
  ): Promise<void> {
    const extraUpdates: [ChangeSet<any>, ChangeSet<any> | undefined][] = [];

    for (const extraUpdate of this.#pending.extraUpdates) {
      if (extraUpdate[4] !== type) {
        continue;
      }

      if (Array.isArray(extraUpdate[1])) {
        extraUpdate[1].forEach((p, i) => (extraUpdate[0][p] = (extraUpdate[2] as unknown[])[i]));
      } else {
        extraUpdate[0][extraUpdate[1]] = extraUpdate[2];
      }

      const changeSet = this.#pending.changeSetComputer.computeChangeSet(extraUpdate[0])!;

      if (!changeSet) {
        continue;
      }

      const isTPT = changeSet.meta.inheritanceType === 'tpt' && changeSet.meta.tptParent;
      const leafCs = isTPT ? this.createTPTChangeSets(extraUpdate[0], changeSet)! : changeSet;

      for (const cs of [leafCs, ...(leafCs.tptChangeSets ?? [])]) {
        if (Utils.hasObjectKeys(cs.payload) || cs.meta.hasOptimisticLock()) {
          extraUpdates.push([cs, extraUpdate[3]]);
        }
      }
    }

    await this.commitUpdateChangeSets(
      extraUpdates.map(u => u[0]),
      ctx,
      false,
    );

    // propagate the new values to the original changeset
    for (const extraUpdate of extraUpdates) {
      if (extraUpdate[1]) {
        Object.assign(extraUpdate[1].payload, extraUpdate[0].payload);
      }
    }
  }

  private async commitCollectionUpdates(ctx?: Transaction): Promise<void> {
    this.filterCollectionUpdates();
    const loggerContext = Utils.merge(
      { id: this.#em._id },
      this.#em.getLoggerContext({ disableContextResolution: true }),
    );
    await this.#em.getDriver().syncCollections(this.#pending.collectionUpdates, {
      ctx,
      schema: this.#em.schema,
      loggerContext,
      ...this.#abortOptions,
    });

    for (const coll of this.#pending.collectionUpdates) {
      coll.takeSnapshot();
    }
  }

  private filterCollectionUpdates(): void {
    for (const coll of this.#pending.collectionUpdates) {
      let skip = true;

      if (coll.property.owner || coll.getItems(false).filter(item => !item.__helper!.__initialized).length > 0) {
        if (this.#platform.usesPivotTable()) {
          skip = false;
        }
      } else if (coll.property.kind === ReferenceKind.ONE_TO_MANY && coll.getSnapshot() === undefined) {
        skip = false;
      } else if (coll.property.kind === ReferenceKind.MANY_TO_MANY && !coll.property.owner) {
        skip = false;
      }

      if (skip) {
        this.#pending.collectionUpdates.delete(coll);
      }
    }
  }

  /**
   * Orders change sets so FK constrains are maintained, ensures stable order (needed for node < 11)
   */
  private getChangeSetGroups(): { [K in ChangeSetType]: Map<number, ChangeSet<any>[]> } {
    const groups = {
      [ChangeSetType.CREATE]: new Map<number, ChangeSet<any>[]>(),
      [ChangeSetType.UPDATE]: new Map<number, ChangeSet<any>[]>(),
      [ChangeSetType.DELETE]: new Map<number, ChangeSet<any>[]>(),
      [ChangeSetType.UPDATE_EARLY]: new Map<number, ChangeSet<any>[]>(),
      [ChangeSetType.DELETE_EARLY]: new Map<number, ChangeSet<any>[]>(),
    };

    const addToGroup = (cs: ChangeSet<any>) => {
      // Skip stub TPT changesets with empty payload (e.g. leaf with no own-property changes on UPDATE)
      if (
        (cs.type === ChangeSetType.UPDATE || cs.type === ChangeSetType.UPDATE_EARLY) &&
        !Utils.hasObjectKeys(cs.payload) &&
        !cs.meta.hasOptimisticLock()
      ) {
        return;
      }

      const group = groups[cs.type];
      // keyed by `_id` so the groups share keys with `getCommitOrder()`, which dedupes by `_id`;
      // two `EntityMetadata` instances with the same `_id` (shared metadata cache) must not split
      // a group between them, or the lookup in `persistToDatabase()` misses and drops it (GH #7903)
      const groupKey = cs.meta.inheritanceType === 'tpt' ? cs.meta._id : cs.rootMeta._id;
      const classGroup = group.get(groupKey) ?? [];
      classGroup.push(cs);

      if (!group.has(groupKey)) {
        group.set(groupKey, classGroup);
      }
    };

    for (const cs of this.#pending.changeSets.values()) {
      addToGroup(cs);

      for (const parentCs of cs.tptChangeSets ?? []) {
        addToGroup(parentCs);
      }
    }

    return groups;
  }

  private getCommitOrder(): EntityMetadata[] {
    const calc = new CommitOrderCalculator();
    // keyed by `_id` so we return the SAME instances as the change set groups (GH #7511)
    const metaById = new Map<number, EntityMetadata>();

    this.#pending.changeSets.forEach(cs => {
      if (cs.meta.inheritanceType === 'tpt') {
        metaById.set(cs.meta._id, cs.meta);

        for (const parentCs of cs.tptChangeSets ?? []) {
          metaById.set(parentCs.meta._id, parentCs.meta);
        }
      } else {
        metaById.set(cs.rootMeta._id, cs.rootMeta);
      }
    });

    metaById.forEach(meta => calc.addNode(meta._id));

    for (const meta of metaById.values()) {
      for (const prop of meta.relations) {
        if (prop.polymorphTargets) {
          for (const targetMeta of prop.polymorphTargets) {
            calc.discoverProperty({ ...prop, targetMeta }, meta._id);
          }
        } else if (prop.targetMeta?.inheritanceType === 'tpt') {
          calc.discoverProperty(prop, meta._id);

          // a TPT subclass delete has only a leaf change set that also removes the target row; weak edge so it can't break insert order
          for (const targetMeta of this.#metadata.find(prop.targetMeta.class)!.allTPTDescendants ?? []) {
            calc.discoverProperty({ ...prop, targetMeta, nullable: true }, meta._id);
          }
        } else {
          calc.discoverProperty(prop, meta._id);
        }
      }

      // For TPT, parent table must be inserted BEFORE child tables
      if (meta.inheritanceType === 'tpt' && meta.tptParent && metaById.has(meta.tptParent._id)) {
        calc.addDependency(meta.tptParent._id, meta._id, 1);
      }
    }

    return calc.sort().map(id => metaById.get(id)!);
  }

  private resetTransaction(oldTx?: Transaction): void {
    if (oldTx) {
      this.#em.setTransactionContext(oldTx);
    } else {
      this.#em.resetTransactionContext();
    }
  }

  /**
   * Takes snapshots of all processed collections
   */
  private takeCollectionSnapshots<T extends object>(entity: T, visited: Set<unknown>) {
    if (visited.has(entity)) {
      return;
    }

    visited.add(entity);
    helper(entity)?.__meta.relations.forEach(prop => {
      const value = entity[prop.name];

      if (Utils.isCollection(value)) {
        value.takeSnapshot();
      }

      // cascade to m:1 relations as we need to snapshot the 1:m inverse side (for `removeAll()` with orphan removal)
      if (prop.kind === ReferenceKind.MANY_TO_ONE && value) {
        this.takeCollectionSnapshots(Reference.unwrapReference(value), visited);
      }
    });
  }
}

export interface RegisterOptions {
  refresh?: boolean;
  newEntity?: boolean;
  loaded?: boolean;
}
