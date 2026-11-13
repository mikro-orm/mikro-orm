import { type Configuration } from './utils/Configuration.js';
import {
  getOnConflictReturningFields,
  getOnCreateGeneratedFields,
  getRawConflictFieldsHint,
  getWhereCondition,
  resetUntouchedCollections,
} from './utils/upsert-utils.js';
import { computeRemovedRlsVariables, computeRlsFilterVariables, findRlsFilterDefs } from './utils/rls-utils.js';
import { Utils } from './utils/Utils.js';
import { Cursor } from './utils/Cursor.js';
import { QueryHelper } from './utils/QueryHelper.js';
import { inspect } from './logging/inspect.js';
import {
  captureOptions,
  clonePopulate,
  CompiledQueryCache,
  CompiledQueryRecording,
  type CompiledQueryKind,
  type CompiledQueryLookup,
  type ReplayedFilterCond,
  type QueryCompilation,
} from './utils/CompiledQueryCache.js';
import { TransactionContext } from './utils/TransactionContext.js';
import { isRaw, Raw } from './utils/RawQueryFragment.js';
import { EntityFactory } from './entity/EntityFactory.js';
import { type AssignOptions, EntityAssigner } from './entity/EntityAssigner.js';
import {
  validateEmptyWhere,
  validatePaginationValue,
  validateParams,
  validatePrimaryKey,
  validateProperty,
} from './entity/validators.js';
import { type EntityRepository } from './entity/EntityRepository.js';
import { EntityLoader, type EntityLoaderOptions } from './entity/EntityLoader.js';
import { Reference } from './entity/Reference.js';
import { helper } from './entity/wrap.js';
import { ChangeSet, ChangeSetType } from './unit-of-work/ChangeSet.js';
import { UnitOfWork } from './unit-of-work/UnitOfWork.js';
import type {
  CountByOptions,
  CountOptions,
  DeleteOptions,
  EntityField,
  FilterOptions,
  FindAllOptions,
  FindByCursorOptions,
  FindOneOptions,
  FindOneOrFailOptions,
  FindOptions,
  GetReferenceOptions,
  IDatabaseDriver,
  LockOptions,
  NativeDeleteOptions,
  NativeInsertUpdateOptions,
  StreamOptions,
  UpdateOptions,
  UpsertManyOptions,
  UpsertOptions,
} from './drivers/IDatabaseDriver.js';
import type {
  AnyString,
  ArrayElement,
  AutoPath,
  ConnectionType,
  Constructor,
  Dictionary,
  EntityClass,
  EntityData,
  EntityDictionary,
  EntityDTO,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  FilterDef,
  FilterQuery,
  FromEntityType,
  GetRepository,
  IHydrator,
  IsSubset,
  Loaded,
  MergeLoaded,
  MergeSelected,
  ObjectQuery,
  PopulateHintOptions,
  PopulateOptions,
  Primary,
  Ref,
  RequiredEntityData,
  RoutineArgs,
  RoutineReturn,
  SessionContext,
  UnboxArray,
  IndexFilterQuery,
  WithUsingOptions,
} from './typings.js';
import type { Routine } from './metadata/Routine.js';
import {
  EventType,
  FlushMode,
  LoadStrategy,
  LockMode,
  PopulateHint,
  PopulatePath,
  QueryFlag,
  ReferenceKind,
  SCALAR_TYPES,
  type TransactionOptions,
} from './enums.js';
import type { MetadataStorage } from './metadata/MetadataStorage.js';
import type {
  AbortQueryOptions,
  Connection,
  InflightQueryAbortStrategy,
  Transaction,
} from './connections/Connection.js';
import { EventManager } from './events/EventManager.js';
import { TransactionEventBroadcaster } from './events/TransactionEventBroadcaster.js';
import type { EntityComparator } from './utils/EntityComparator.js';
import { MetadataError, OptimisticLockError, ValidationError } from './errors.js';
import type { CacheAdapter } from './cache/CacheAdapter.js';
import { applyPopulateHints, getLoadingStrategy } from './entity/utils.js';
import { TransactionManager } from './utils/TransactionManager.js';
import { getFunctionId, scopeCacheKey, stringifyCacheKey } from './cache/cache-key.js';

/**
 * The EntityManager is the central access point to ORM functionality. It is a facade to all different ORM subsystems
 * such as UnitOfWork, Query Language, and Repository API.
 * @template {IDatabaseDriver} Driver current driver type
 */
export class EntityManager<Driver extends IDatabaseDriver = IDatabaseDriver> {
  /** @internal */
  declare readonly '~entities'?: unknown;

  static #counter = 1;
  /** @internal */
  readonly _id: number = EntityManager.#counter++;
  /** Whether this is the global (root) EntityManager instance. */
  readonly global = false;
  /** The context name of this EntityManager, derived from the ORM configuration. */
  readonly name: string;
  readonly #loaders: Partial<
    Record<'ref' | '1:m' | 'm:n' | 'count', { load: (...args: unknown[]) => Promise<unknown> }>
  > = {};
  readonly #repositoryMap = new Map<EntityMetadata, EntityRepository<any>>();
  readonly #entityLoader: EntityLoader;
  readonly #comparator: EntityComparator;
  readonly #entityFactory: EntityFactory;
  readonly #unitOfWork: UnitOfWork;
  readonly #resultCache: CacheAdapter;
  #filters: Dictionary<FilterDef> = {};
  #filterParams: Dictionary<Dictionary> = {};
  #filtersKey?: string;
  #compilation?: QueryCompilation;
  #sessionContext?: SessionContext;
  protected loggerContext?: Dictionary;
  #transactionContext?: Transaction;
  #disableTransactions: boolean;
  #flushMode?: FlushMode;
  #schema?: string;
  /** @internal */
  protected signal?: AbortSignal;
  /** @internal */
  protected inflightQueryAbortStrategy?: InflightQueryAbortStrategy;
  readonly #useContext: boolean;

  /**
   * @internal
   */
  constructor(
    readonly config: Configuration,
    protected readonly driver: Driver,
    protected readonly metadata: MetadataStorage,
    useContext = true,
    protected readonly eventManager: EventManager = new EventManager(config.get('subscribers')),
  ) {
    this.#useContext = useContext;
    this.#entityLoader = new EntityLoader(this);
    this.name = this.config.get('contextName');
    this.#comparator = this.config.getComparator(this.metadata);
    this.#resultCache = this.config.getResultCacheAdapter();
    this.#disableTransactions = this.config.get('disableTransactions');
    this.#entityFactory = new EntityFactory(this);
    this.#unitOfWork = new UnitOfWork(this);
  }

  /**
   * Gets the Driver instance used by this EntityManager.
   * Driver is singleton, for one MikroORM instance, only one driver is created.
   */
  getDriver(): Driver {
    return this.driver;
  }

  /**
   * Gets the Connection instance, by default returns write connection
   */
  getConnection(type?: ConnectionType): ReturnType<Driver['getConnection']> {
    return this.driver.getConnection(type) as ReturnType<Driver['getConnection']>;
  }

  /**
   * Gets the platform instance. Just like the driver, platform is singleton, one for a MikroORM instance.
   */
  getPlatform(): ReturnType<Driver['getPlatform']> {
    return this.driver.getPlatform() as ReturnType<Driver['getPlatform']>;
  }

  /**
   * Gets repository for given entity. You can pass either string name or entity class reference.
   */
  getRepository<Entity extends object, Repository extends EntityRepository<Entity> = EntityRepository<Entity>>(
    entityName: EntityName<Entity>,
  ): GetRepository<Entity, Repository> {
    const meta = this.metadata.get(entityName);

    if (!this.#repositoryMap.has(meta)) {
      const RepositoryClass = this.config.getRepositoryClass(meta.repository) as Constructor<EntityRepository<any>>;
      this.#repositoryMap.set(meta, new RepositoryClass(this, entityName));
    }

    return this.#repositoryMap.get(meta) as GetRepository<Entity, Repository>;
  }

  /**
   * Shortcut for `em.getRepository()`.
   */
  repo<Entity extends object, Repository extends EntityRepository<Entity> = EntityRepository<Entity>>(
    entityName: EntityName<Entity>,
  ): GetRepository<Entity, Repository> {
    return this.getRepository(entityName);
  }

  /**
   * Finds all entities matching your `where` query. You can pass additional options via the `options` parameter.
   */
  async find<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: NoInfer<[Using] extends [never] ? FilterQuery<Entity> : IndexFilterQuery<Entity, Using>>,
    options?: FindOptions<Entity, Hint, Fields, Excludes> & { using?: Using | Using[] },
  ): Promise<Loaded<Entity, Hint, Fields, Excludes>[]>;

  async find<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    options: FindOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<Loaded<Entity, Hint, Fields, Excludes>[]> {
    if (options.disableIdentityMap ?? this.config.get('disableIdentityMap')) {
      const em = this.getContext(false);
      const fork = em.fork({ keepTransactionContext: true });
      const ret = await fork.find(entityName, where as any, { ...options, disableIdentityMap: false });
      fork.clear();

      return ret;
    }

    const em = this.getContext();
    options = em.prepareOptions(options);
    const meta = this.metadata.get<Entity>(entityName);
    em.validateIndexUsage(meta, where, options);

    if (!(options as Dictionary)._compile) {
      await em.tryFlush(entityName, options);
    }

    const lookup = em.lookupCompiledQuery(this, 'find', meta, where, options);

    if (lookup) {
      where = lookup.where as typeof where;

      if (lookup.query?.filterCalls) {
        await em.replayFilterCalls(lookup, options);
      }
    }

    let cached: { data?: Loaded<Entity, Hint, Fields, Excludes>[] | null; key: string } | undefined;
    let internal: Dictionary | undefined;

    if (lookup?.params) {
      options = em.useCompiledQuery(lookup, options);
      internal = { _compiled: lookup };

      if (lookup.query!.joinedFilters) {
        // the replayed callbacks already returned the conditions, do not invoke them again
        options.populateFilter = await this.getJoinedFilters(meta, {
          ...options,
          _filterConds: lookup.filterConds,
        } as typeof options);
      }

      if (lookup.verify) {
        await em.verifyCompiledQuery('find', entityName, lookup);
      }
    } else {
      where = await em.processWhere(entityName, where, options, 'read');
      validateParams(where);
      if (meta.orderBy) {
        options.orderBy = QueryHelper.mergeOrderBy(options.orderBy, meta.orderBy);
      } else {
        options.orderBy ??= {};
      }
      options.populate = (await em.preparePopulate(entityName, options)) as any;
      const cacheKey = em.cacheKey(entityName, options, 'em.find', where);
      cached = await em.tryCache<Entity, Loaded<Entity, Hint, Fields, Excludes>[]>(
        entityName,
        options.cache,
        cacheKey,
        options.refresh,
        true,
        options.schema,
      );

      if (cached?.data) {
        await em.#entityLoader.populate<Entity>(
          entityName,
          cached.data as Entity[],
          options.populate as unknown as PopulateOptions<Entity>[],
          {
            ...(options as Dictionary),
            ...em.getPopulateWhere(where as ObjectQuery<Entity>, options),
            orderBy: options.populateOrderBy ?? options.orderBy,
            ignoreLazyScalarProperties: true,
            lookup: false,
          },
        );

        return cached.data;
      }

      options = { ...options };
      // save the original hint value so we know it was infer/all
      (options as Dictionary)._populateWhere = options.populateWhere ?? this.config.get('populateWhere');
      options.populateWhere = this.createPopulateWhere({ ...where } as ObjectQuery<Entity>, options);
      options.populateFilter = await this.getJoinedFilters(meta, options);

      await em.processUnionWhere(entityName, options, 'read');
      internal = em.startCompilation(lookup, options);
    }

    const populate = options.populate as unknown as PopulateOptions<Entity>[];
    const results = await em.driver.find(entityName, where, {
      ctx: em.#transactionContext,
      em,
      ...options,
      ...internal,
    });

    if (lookup?.recording) {
      await em.finishCompilation('find', entityName, lookup);
    }

    if (results.length === 0) {
      await em.storeCache(options.cache, cached!, []);
      return [];
    }

    const ret: Loaded<Entity, Hint, Fields, Excludes>[] = [];

    for (const data of results) {
      const entity = em.#entityFactory.create(entityName, data as EntityData<Entity>, {
        merge: true,
        refresh: options.refresh,
        schema: options.schema,
        convertCustomTypes: true,
      }) as Loaded<Entity, Hint, Fields, Excludes>;

      ret.push(entity);
    }

    const unique = Utils.unique(ret);
    await em.#entityLoader.populate<Entity, Fields>(entityName, unique as Entity[], populate, {
      ...(options as Dictionary),
      ...em.getPopulateWhere(where as ObjectQuery<Entity>, options),
      orderBy: options.populateOrderBy ?? options.orderBy,
      ignoreLazyScalarProperties: true,
      lookup: false,
    });
    await em.#unitOfWork.dispatchOnLoadEvent();

    if (meta.virtual) {
      await em.storeCache(options.cache, cached!, () => ret);
    } else {
      await em.storeCache(options.cache, cached!, () => unique.map(e => helper(e).toPOJO()));
    }

    return unique;
  }

  /**
   * Finds all entities and returns an async iterable (async generator) that yields results one by one.
   * The results are merged and mapped to entity instances, without adding them to the identity map.
   * You can disable merging by passing the options `{ mergeResults: false }`.
   * With `mergeResults` disabled, to-many collections will contain at most one item, and you will get duplicate
   * root entities when there are multiple items in the populated collection.
   * This is useful for processing large datasets without loading everything into memory at once.
   *
   * ```ts
   * const stream = em.stream(Book, { populate: ['author'] });
   *
   * for await (const book of stream) {
   *   // book is an instance of Book entity
   *   console.log(book.title, book.author.name);
   * }
   * ```
   */
  async *stream<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    options: WithUsingOptions<StreamOptions<Entity, Hint, Fields, Excludes>, NoInfer<Entity>, Using> = {} as any,
  ): AsyncIterableIterator<Loaded<Entity, Hint, Fields, Excludes>> {
    const em = this.getContext();

    // a stream never opens the implicit session-context transaction, so under the 'transaction' strategy the staged
    // context would silently never apply outside an ambient transaction and other tenants' rows would leak — fail closed
    if (!options.ctx && !em.#transactionContext && em.getTransactionSessionContext()) {
      throw ValidationError.sessionContextStreamRequiresTransaction();
    }

    options = em.prepareOptions(options);
    (options as Dictionary).strategy = 'joined';
    await em.tryFlush(entityName, options);
    const where = (await em.processWhere(
      entityName,
      options.where ?? ({} as any),
      options,
      'read',
    )) as FilterQuery<Entity>;
    validateParams(where);
    const meta = this.metadata.get<Entity>(entityName);

    if (meta.orderBy) {
      options.orderBy = QueryHelper.mergeOrderBy(options.orderBy, meta.orderBy);
    } else {
      options.orderBy ??= {};
    }

    options.populate = (await em.preparePopulate(entityName, options)) as any;
    em.validateIndexUsage(meta, options.where ?? {}, options);
    options = { ...options };
    // save the original hint value so we know it was infer/all
    (options as Dictionary)._populateWhere = options.populateWhere ?? this.config.get('populateWhere');
    options.populateWhere = this.createPopulateWhere({ ...where } as ObjectQuery<Entity>, options);
    options.populateFilter = await this.getJoinedFilters(meta, options);
    const stream = em.driver.stream(entityName, where, {
      ctx: em.#transactionContext,
      em,
      mapResults: false,
      ...options,
    } as StreamOptions<Entity>);

    for await (const data of stream) {
      const fork = em.fork();
      const entity = fork.#entityFactory.create(entityName, data as EntityData<Entity>, {
        refresh: options.refresh,
        schema: options.schema,
        convertCustomTypes: true,
      }) as Loaded<Entity, Hint, Fields, Excludes>;
      helper(entity).setSerializationContext({
        populate: options.populate,
        fields: options.fields,
        exclude: options.exclude,
      } as any);
      await fork.#unitOfWork.dispatchOnLoadEvent();
      fork.clear();
      yield entity;
    }
  }

  /**
   * Finds all entities of given type, optionally matching the `where` condition provided in the `options` parameter.
   */
  async findAll<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    options?: WithUsingOptions<FindAllOptions<Entity, Hint, Fields, Excludes>, NoInfer<Entity>, Using>,
  ): Promise<Loaded<Entity, Hint, Fields, Excludes>[]> {
    return this.find(entityName, options?.where ?? ({} as any), options as any);
  }

  private getPopulateWhere<Entity extends object, Hint extends string = never>(
    where: ObjectQuery<Entity>,
    options: Pick<FindOptions<Entity, Hint>, 'populateWhere' | 'strategy'>,
  ): { where: ObjectQuery<Entity>; populateWhere?: PopulateHint | `${PopulateHint}` } {
    if (options.populateWhere === undefined) {
      options.populateWhere = this.config.get('populateWhere');
    }

    if (options.populateWhere === PopulateHint.ALL) {
      return { where: {} as ObjectQuery<Entity>, populateWhere: options.populateWhere as 'all' };
    }

    /* v8 ignore next */
    if (options.populateWhere === PopulateHint.INFER) {
      return { where, populateWhere: options.populateWhere as 'infer' };
    }

    return { where: options.populateWhere };
  }

  /**
   * Registers global filter to this entity manager. Global filters are enabled by default (unless disabled via last parameter).
   */
  addFilter<T extends EntityName | readonly EntityName[]>(options: Omit<FilterDef<T>, 'rls'>): void {
    options = { ...options };

    if (options.entity) {
      options.entity = Utils.asArray(options.entity).map(n => Utils.classOrName(n)) as any;
    }

    // runtime-registered filters are never part of entity metadata, so no policy can be generated for them — whether or
    // not an `entity` was scoped, `rls` is only valid on filters declared in metadata via `@Filter()`. `rls` is excluded
    // from the type above so TS users fail at compile time; the runtime guard still covers JS callers using `as any`
    if ((options as FilterDef<T>).rls) {
      throw options.entity
        ? MetadataError.rlsFilterCannotBeRegisteredAtRuntime(options.name)
        : MetadataError.rlsFilterMustBeEntityScoped(options.name);
    }

    options.default ??= true;
    const em = this.getContext(false);
    em.#filters[options.name] = options as any;
    em.#filtersKey = undefined;
  }

  /**
   * Sets filter parameter values globally inside context defined by this entity manager.
   * If you want to set shared value for all contexts, be sure to use the root entity manager.
   */
  setFilterParams(name: string, args: Dictionary): void {
    const em = this.getContext();

    // `rls` filters mirror their params as session variables, so the matching DB policies see the same values;
    // the same filter name can be declared on multiple entities, so stage the union across all `rls`-flagged defs
    const filters = findRlsFilterDefs(em.metadata, name);

    if (filters.length === 0) {
      em.#filterParams[name] = args;
      return;
    }

    // fail before storing the params and pruning stale variables below, so an invalid staging attempt leaves both
    // the filter params and the session context untouched
    em.validateSessionContextStaging();

    const variables = computeRlsFilterVariables(filters, args);
    const previousArgs = em.#filterParams[name];
    em.#filterParams[name] = args;

    // this call replaces the filter's params, so drop the exact variables a previous call for this filter staged but
    // this one no longer sets (unless another filter's current params still stage them)
    const staged = em.#sessionContext?.variables;

    if (staged && previousArgs) {
      for (const key of computeRemovedRlsVariables(
        em.metadata,
        name,
        filters,
        previousArgs,
        variables,
        em.#filterParams,
      )) {
        delete staged[key];
      }

      // pruning may have emptied the whole context — drop it, so it does not keep forcing the implicit
      // transaction wrap (and a distinct cache key) while carrying no variables
      if (Object.keys(staged).length === 0 && !em.#sessionContext!.role) {
        em.#sessionContext = undefined;
      }
    }

    // an empty context would still switch on the implicit transaction wrapping
    if (Object.keys(variables).length > 0) {
      em.mergeSessionContext({ variables });
    }
  }

  /**
   * Returns filter parameters for given filter set in this context.
   */
  getFilterParams<T extends Dictionary = Dictionary>(name: string): T {
    return this.getContext().#filterParams[name] as T;
  }

  /**
   * Sets the database session context (row level security) for this entity manager. Session variables are merged
   * with any previously set ones, while the role is replaced when one is provided. The variables are applied via `set_config()` and are
   * typically referenced by RLS policies through `current_setting()`.
   */
  setSessionContext(context: SessionContext): void {
    // validate the global context like `setFilterParams` — a tenant context set on the global EM
    // would be silently inherited by every later fork
    this.getContext().mergeSessionContext(context);
  }

  private validateSessionContextStaging(): void {
    if (!this.getPlatform().supportsRowLevelSecurity()) {
      throw ValidationError.sessionContextNotSupported();
    }

    // staging inside an open transaction is inert under both strategies (the 'transaction' context is only emitted at
    // top-level begin; the 'connection' context was applied when the pinned connection was reserved), while
    // `getSessionContext()` would still claim it is set — fail closed regardless of strategy
    if (this.#transactionContext) {
      throw ValidationError.sessionContextInsideTransaction();
    }

    if (this.config.get('sessionContext') === 'transaction') {
      // the context is applied on transaction begin, so without implicit transactions writes run untransacted and
      // silently bypass the policies — fail closed instead of leaking a base-role write
      if (this.config.get('implicitTransactions') === false) {
        throw ValidationError.sessionContextRequiresImplicitTransactions();
      }

      // same rationale for disabled transactions (config or fork option): the UoW flush would run untransacted
      // and skip the context while reads still get the per-statement wrap — fail closed on the asymmetry
      if (this.#disableTransactions) {
        throw ValidationError.sessionContextWithDisabledTransactions();
      }
    }
  }

  /** Merges into this exact instance — `fork()` must bypass context resolution to target the new fork. */
  private mergeSessionContext(context: SessionContext): void {
    this.validateSessionContextStaging();

    const current = this.#sessionContext;
    const merged: SessionContext = {
      variables: { ...current?.variables, ...context.variables },
      role: context.role ?? current?.role,
    };
    // normalize an empty context away — it would still force the implicit transaction wrap and a distinct cache key
    this.#sessionContext = Object.keys(merged.variables!).length > 0 || merged.role ? merged : undefined;
  }

  /**
   * Returns the database session context (row level security) set for this entity manager, or `undefined` if none.
   */
  getSessionContext(): SessionContext | undefined {
    return this.getContext(false).#sessionContext;
  }

  /**
   * Clears the database session context, since `setSessionContext()` only ever merges variables and updates the role.
   */
  clearSessionContext(): void {
    const em = this.getContext(false);

    // clearing inside an open transaction would be as inert (and cache-poisoning) as staging there — fail closed too,
    // under both strategies (the 'connection' pinned connection was already reserved with the previous context)
    if (em.#sessionContext && em.#transactionContext) {
      throw ValidationError.sessionContextInsideTransaction('clear');
    }

    em.#sessionContext = undefined;
  }

  /** @internal session context to apply on `begin()` under the `'transaction'` strategy (`undefined` otherwise). */
  getTransactionSessionContext(): SessionContext | undefined {
    const em = this.getContext(false);

    if (!em.#sessionContext || em.config.get('sessionContext') !== 'transaction') {
      return undefined;
    }

    return em.#sessionContext;
  }

  /**
   * Wraps a driver call in a short implicit transaction when the session context needs to apply, so `set local`
   * takes effect. Resolves to a plain call when already inside a transaction or when no session context is set.
   *
   * @internal
   */
  async withSessionContext<T>(
    ctx: Transaction | undefined,
    cb: (ctx?: Transaction) => Promise<T>,
    connection?: Connection,
  ): Promise<T> {
    const em = this.getContext(false);
    const sessionContext = ctx ? undefined : em.getTransactionSessionContext();

    if (!sessionContext) {
      return cb(ctx);
    }

    return (connection ?? em.getConnection('write')).transactional(trx => cb(trx), {
      sessionContext,
      loggerContext: em.loggerContext,
    });
  }

  /**
   * Sets logger context for this entity manager.
   */
  setLoggerContext(context: Dictionary): void {
    this.getContext().loggerContext = context;
  }

  /**
   * Gets logger context for this entity manager.
   */
  getLoggerContext<T extends Dictionary = Dictionary>(options?: { disableContextResolution?: boolean }): T {
    const em = options?.disableContextResolution ? this : this.getContext();
    em.loggerContext ??= {};

    return em.loggerContext as T;
  }

  /** Sets the flush mode for this EntityManager. Pass `undefined` to reset to the global default. */
  setFlushMode(flushMode?: FlushMode | `${FlushMode}`): void {
    this.getContext(false).#flushMode = flushMode as FlushMode;
  }

  protected async processWhere<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: FilterQuery<Entity>,
    options: FindOptions<Entity, Hint, Fields, Excludes> | FindOneOptions<Entity, Hint, Fields, Excludes>,
    type: 'read' | 'update' | 'delete',
  ): Promise<FilterQuery<Entity>> {
    where = QueryHelper.processWhere({
      where,
      entityName,
      metadata: this.metadata,
      platform: this.driver.getPlatform(),
      convertCustomTypes: options.convertCustomTypes,
      aliased: type === 'read',
    });
    where = (await this.applyFilters(entityName, where, options.filters ?? {}, type, options))!;
    where = this.applyDiscriminatorCondition(entityName, where);

    return where;
  }

  protected async processUnionWhere<Entity extends object, Hint extends string = never>(
    entityName: EntityName<Entity>,
    options:
      | FindOptions<Entity, Hint, any, any>
      | CountOptions<Entity, Hint>
      | UpdateOptions<Entity>
      | DeleteOptions<Entity>,
    type: 'read' | 'update' | 'delete',
  ): Promise<void> {
    if (options.unionWhere?.length) {
      if (!this.driver.getPlatform().supportsUnionWhere()) {
        throw new Error(`unionWhere is only supported on SQL drivers`);
      }

      options.unionWhere = (await Promise.all(
        options.unionWhere.map(branch =>
          this.processWhere(
            entityName,
            branch as FilterQuery<NoInfer<Entity>>,
            options as FindOptions<Entity, Hint>,
            type,
          ),
        ),
      )) as ObjectQuery<Entity>[];
    }
  }

  // this method only handles the problem for mongo driver, SQL drivers have their implementation inside QueryBuilder
  protected applyDiscriminatorCondition<Entity extends object>(
    entityName: EntityName<Entity>,
    where: FilterQuery<Entity>,
  ): FilterQuery<Entity> {
    const meta = this.metadata.find<Entity>(entityName);

    if (meta?.root.inheritanceType !== 'sti' || !meta?.discriminatorValue) {
      return where;
    }

    const types = Object.values(meta.root.discriminatorMap!).map(cls => this.metadata.get(cls));
    const children: EntityMetadata[] = [];
    const lookUpChildren = (ret: EntityMetadata[], parent: EntityMetadata) => {
      const children = types.filter(meta2 => meta2.extends && this.metadata.find(meta2.extends) === parent);
      children.forEach(m => lookUpChildren(ret, m));
      ret.push(...children.filter(c => c.discriminatorValue));

      return children;
    };
    lookUpChildren(children, meta);
    /* v8 ignore next */
    (where as Dictionary)[meta.root.discriminatorColumn!] =
      children.length > 0
        ? { $in: [meta.discriminatorValue, ...children.map(c => c.discriminatorValue)] }
        : meta.discriminatorValue;

    return where;
  }

  protected createPopulateWhere<Entity extends object>(
    cond: ObjectQuery<Entity>,
    options: FindOptions<Entity, any, any, any> | FindOneOptions<Entity, any, any, any> | CountOptions<Entity, any>,
  ): ObjectQuery<Entity> {
    const ret = {} as ObjectQuery<Entity>;
    const populateWhere = options.populateWhere ?? this.config.get('populateWhere');

    if (populateWhere === PopulateHint.INFER) {
      Utils.merge(ret, cond);
    } else if (typeof populateWhere === 'object') {
      Utils.merge(ret, populateWhere);
    }

    return ret;
  }

  protected async getJoinedFilters<Entity extends object>(
    meta: EntityMetadata<Entity>,
    options: FindOptions<Entity, any, any, any> | FindOneOptions<Entity, any, any, any>,
  ): Promise<ObjectQuery<Entity> | undefined> {
    // If user provided populateFilter, merge it with computed filters
    const userFilter = options.populateFilter;

    if (!this.config.get('filtersOnRelations') || !options.populate) {
      return userFilter;
    }

    const ret = {} as ObjectQuery<Entity>;
    const populate = options.populate as unknown as PopulateOptions<Entity>[];

    for (const hint of populate) {
      const field = hint.field.split(':')[0] as EntityKey<Entity>;
      const prop = meta.properties[field];
      const strategy = getLoadingStrategy(
        prop.strategy || hint.strategy || options.strategy || this.config.get('loadStrategy'),
        prop.kind,
      );
      const joined =
        (strategy === LoadStrategy.JOINED || (prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner)) &&
        prop.kind !== ReferenceKind.SCALAR;

      if (!joined && !hint.filter) {
        continue;
      }

      // Polymorphic to-one relations are already filtered via per-target LEFT JOINs created
      // for the `:ref filter` hint; emitting a populate-filter entry here would auto-join only
      // the first target meta and either drop rows pointing to other targets or reference
      // parent-table-only columns on the child sub-table alias for TPT children.
      if (prop.polymorphic && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
        continue;
      }

      const filters = QueryHelper.mergePropertyFilters(prop.filters, options.filters);
      const where = await this.applyFilters<Entity>(prop.targetMeta!.class, {}, filters, 'read', {
        ...options,
        populate: hint.children,
      });
      const where2 = await this.getJoinedFilters<Entity>(prop.targetMeta!, {
        ...options,
        filters,
        populate: hint.children as any,
        populateWhere: PopulateHint.ALL,
        populateFilter: undefined,
      });

      if (Utils.hasObjectKeys(where!)) {
        // a repeated hint for the same field (e.g. the auto-joined `:ref` one) yields the same condition
        ret[field] ??= where as any;
      }

      if (where2 && Utils.hasObjectKeys(where2)) {
        if (ret[field]) {
          Utils.merge(ret[field], where2);
        } else {
          ret[field] = where2 as any;
        }
      }
    }

    // Merge user-provided populateFilter with computed filters
    if (userFilter) {
      Utils.merge(ret, userFilter);
    }

    for (const hint of populate) {
      const [field, ref] = hint.field.split(':') as [EntityKey<Entity>, string | undefined];

      // Filtered M:N refs need the target join and its PKs (unless a plain hint for the field already provides them).
      if (
        ref &&
        meta.properties[field].kind === ReferenceKind.MANY_TO_MANY &&
        ret[field] &&
        !populate.some(other => other.field === field)
      ) {
        hint.filter = true;
      }
    }

    return Utils.hasObjectKeys(ret) ? ret : undefined;
  }

  /**
   * When filters are active on M:1 or 1:1 relations, we need to ref join them eagerly as they might affect the FK value.
   */
  protected async autoJoinRefsForFilters<T extends object>(
    meta: EntityMetadata<T>,
    options: FindOptions<T, any, any, any> | FindOneOptions<T, any, any, any>,
    parent?: { class: EntityClass; propName: string },
  ): Promise<void> {
    if (!meta || !this.config.get('autoJoinRefsForFilters') || options.filters === false) {
      return;
    }

    const ret = options.populate as PopulateOptions<T>[];
    const hasGlobalFilters = Utils.hasObjectKeys(this.config.get('filters')) || Utils.hasObjectKeys(this.#filters);

    for (const prop of meta.relations) {
      if (
        prop.object ||
        ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) ||
        !(
          (options.fields?.length ?? 0) === 0 ||
          options.fields?.some(f => prop.name === f || prop.name.startsWith(`${String(f)}.`))
        ) ||
        (parent?.class === prop.targetMeta!.root.class && parent.propName === prop.inversedBy)
      ) {
        continue;
      }

      const propOptions = { ...options, filters: QueryHelper.mergePropertyFilters(prop.filters, options.filters) };

      // For polymorphic relations, check all targets for filters (not just the first targetMeta)
      const targets = prop.polymorphic && prop.polymorphTargets?.length ? prop.polymorphTargets : [prop.targetMeta!];

      // `applyFilters()` can only return a condition when some filter is registered globally or on the target
      if (!hasGlobalFilters && !targets.some(t => Utils.hasObjectKeys(t.filters))) {
        continue;
      }

      let hasActiveFilter = false;

      for (const targetMeta of targets) {
        const cond = await this.applyFilters(targetMeta.class, {}, propOptions.filters, 'read', propOptions);

        if (!Utils.isEmpty(cond)) {
          hasActiveFilter = true;
          break;
        }
      }

      if (hasActiveFilter) {
        const populated = (options.populate as PopulateOptions<T>[]).filter(
          ({ field }) => field.split(':')[0] === prop.name,
        );
        let found = false;

        for (const hint of populated) {
          const strategy = getLoadingStrategy(
            prop.strategy || hint.strategy || options.strategy || this.config.get('loadStrategy'),
            prop.kind,
          );
          // inverse 1:1 always produces a JOIN (forced by `joinedProps()`), regardless of strategy
          const willJoin = strategy === LoadStrategy.JOINED || (prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner);

          if (!hint.all || willJoin) {
            hint.filter = true;
          }

          if (hint.field === `${prop.name}:ref` || (hint.filter && willJoin)) {
            found = true;
          }
        }

        if (!found) {
          ret.push({ field: `${prop.name}:ref` as any, strategy: LoadStrategy.JOINED, filter: true });
        }
      }
    }

    for (const hint of ret) {
      const [field, ref] = hint.field.split(':') as [EntityKey<T>, string];
      const prop = meta?.properties[field];

      if (prop && !ref) {
        hint.children ??= [];
        const targets = prop.polymorphic && prop.polymorphTargets?.length ? prop.polymorphTargets : [prop.targetMeta!];

        for (const targetMeta of targets) {
          const before = hint.children.length;
          await this.autoJoinRefsForFilters(
            targetMeta,
            {
              ...options,
              populate: hint.children,
              filters: QueryHelper.mergePropertyFilters(prop.filters, options.filters),
            },
            { class: meta.root.class, propName: prop.name },
          );

          // For polymorphic relations, `hint.children` is applied to every polymorph target during
          // population, so drop any auto-added hint whose field does not exist on every target —
          // otherwise the shared `:ref` would crash when applied to a target lacking it (GH #7722).
          if (targets.length > 1 && hint.children.length > before) {
            const added = hint.children.splice(before);

            for (const h of added) {
              const f = h.field.split(':')[0];

              if (targets.every(t => f in t.properties)) {
                hint.children.push(h);
              }
            }
          }
        }
      }
    }
  }

  /**
   * @internal
   */
  async applyFilters<Entity extends object>(
    entityName: EntityName<Entity>,
    where: FilterQuery<Entity> | undefined,
    options: FilterOptions | undefined,
    type: 'read' | 'update' | 'delete',
    findOptions?: FindOptions<any, any, any, any> | FindOneOptions<any, any, any, any>,
  ): Promise<FilterQuery<Entity> | undefined> {
    const meta = this.metadata.get(entityName);
    const filters: FilterDef[] = [];
    const ret: Dictionary[] = [];
    const active = new Set<string>();
    const push = (source: Dictionary<FilterDef>) => {
      const activeFilters = QueryHelper.getActiveFilters(meta, options, source).filter(f => !active.has(f.name));
      filters.push(...activeFilters);
      activeFilters.forEach(f => active.add(f.name));
    };
    push(this.config.get('filters'));
    push(this.getContext(false).#filters);
    push(meta.filters);

    if (filters.length === 0) {
      return where;
    }

    for (const filter of filters) {
      let cond: Dictionary;

      const replayed = (findOptions as Dictionary | undefined)?._filterConds as ReplayedFilterCond[] | undefined;
      const idx = replayed?.findIndex(
        ({ call }) =>
          call.filter.name === filter.name && call.type === type && call.entity === Utils.className(entityName),
      );

      if (idx != null && idx >= 0) {
        cond = replayed!.splice(idx, 1)[0].cond;
      } else if (filter.cond instanceof Function) {
        const args = this.getFilterArgs(options, filter.name);

        if (!args && filter.cond.length > 0 && filter.args !== false) {
          throw new Error(`No arguments provided for filter '${filter.name}'`);
        }

        cond = await filter.cond(args as Dictionary, type, this, findOptions, Utils.className(entityName));

        if (this.#compilation) {
          cond = this.recordFilterCall(this.#compilation, filter, cond, args, type, Utils.className(entityName));
        }
      } else {
        cond = filter.cond;
      }

      cond = QueryHelper.processWhere({
        where: cond as FilterQuery<Entity>,
        entityName,
        metadata: this.metadata,
        platform: this.driver.getPlatform(),
        aliased: type === 'read',
      });

      if (filter.strict) {
        Object.defineProperty(cond, '__strict', { value: filter.strict, enumerable: false });
      }

      ret.push(cond);
    }

    const conds = [...ret, where as Dictionary].filter(
      c => Utils.hasObjectKeys(c) || Raw.hasObjectFragments(c),
    ) as FilterQuery<Entity>[];

    return conds.length > 1 ? ({ $and: conds } as FilterQuery<Entity>) : conds[0];
  }

  /**
   * Calls `em.find()` and `em.count()` with the same arguments (where applicable) and returns the results as tuple
   * where the first element is the array of entities, and the second is the count.
   */
  async findAndCount<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: NoInfer<[Using] extends [never] ? FilterQuery<Entity> : IndexFilterQuery<Entity, Using>>,
    options?: FindOptions<Entity, Hint, Fields, Excludes> & { using?: Using | Using[] },
  ): Promise<[Loaded<Entity, Hint, Fields, Excludes>[], number]>;

  async findAndCount<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    options: FindOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<[Loaded<Entity, Hint, Fields, Excludes>[], number]> {
    const em = this.getContext(false);
    await em.tryFlush(entityName, options);
    options = { ...options, flushMode: 'commit' }; // do not try to auto flush again

    return Promise.all([
      em.find(entityName, where as any, options),
      em.count(entityName, where, options as CountOptions<Entity, Hint>),
    ]);
  }

  /**
   * Calls `em.find()` and `em.count()` with the same arguments (where applicable) and returns the results as {@apilink Cursor} object.
   * Supports `before`, `after`, `first` and `last` options while disallowing `limit` and `offset`. Explicit `orderBy` option
   * is required.
   *
   * Use `first` and `after` for forward pagination, or `last` and `before` for backward pagination.
   *
   * - `first` and `last` are numbers and serve as an alternative to `offset`, those options are mutually exclusive, use only one at a time
   * - `before` and `after` specify the previous cursor value, it can be one of the:
   *     - `Cursor` instance
   *     - opaque string provided by `startCursor/endCursor` properties
   *     - POJO/entity instance
   *
   * ```ts
   * const currentCursor = await em.findByCursor(User, {
   *   first: 10,
   *   after: previousCursor, // cursor instance
   *   orderBy: { id: 'desc' },
   * });
   *
   * // to fetch next page
   * const nextCursor = await em.findByCursor(User, {
   *   first: 10,
   *   after: currentCursor.endCursor, // opaque string
   *   orderBy: { id: 'desc' },
   * });
   *
   * // to fetch next page
   * const nextCursor2 = await em.findByCursor(User, {
   *   first: 10,
   *   after: { id: lastSeenId }, // entity-like POJO
   *   orderBy: { id: 'desc' },
   * });
   * ```
   *
   * The options also support an `includeCount` (true by default) option. If set to false, the `totalCount` is not
   * returned as part of the cursor. This is useful for performance reason, when you don't care about the total number
   * of pages.
   *
   * The `Cursor` object provides the following interface:
   *
   * ```ts
   * Cursor<User> {
   *   items: [
   *     User { ... },
   *     User { ... },
   *     User { ... },
   *   ],
   *   totalCount: 50, // not included if `includeCount: false`
   *   startCursor: 'WzRd',
   *   endCursor: 'WzZd',
   *   hasPrevPage: true,
   *   hasNextPage: true,
   * }
   * ```
   */
  async findByCursor<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    IncludeCount extends boolean = true,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    options: WithUsingOptions<
      FindByCursorOptions<Entity, Hint, Fields, Excludes, IncludeCount>,
      NoInfer<Entity>,
      Using
    >,
  ): Promise<Cursor<Entity, Hint, Fields, Excludes, IncludeCount>> {
    const em = this.getContext(false);
    options = { ...options };
    options.overfetch ??= true;
    (options as any).where ??= {};

    if (Utils.isEmpty(options.orderBy) && !Raw.hasObjectFragments(options.orderBy)) {
      throw new Error('Explicit `orderBy` option required');
    }

    const meta = this.metadata.get<Entity>(entityName);

    // same merge as em.find, so the cursor and the query see the same orderBy
    if (meta.orderBy) {
      options.orderBy = QueryHelper.mergeOrderBy(options.orderBy, meta.orderBy);
    }

    const [entities, count] =
      options.includeCount !== false
        ? await em.findAndCount(entityName, options.where as any, options as any)
        : [await em.find(entityName, options.where as any, options as any)];
    return new Cursor(
      entities as any,
      count as IncludeCount extends true ? number : undefined,
      options as any,
      meta,
    ) as Cursor<Entity, Hint, Fields, Excludes, IncludeCount>;
  }

  /**
   * Refreshes the persistent state of an entity from the database, overriding any local changes that have not yet been
   * persisted. Returns the same entity instance (same object reference), but re-hydrated. If the entity is no longer
   * in database, the method throws an error just like `em.findOneOrFail()` (and respects the same config options).
   */
  async refreshOrFail<
    Entity extends object,
    Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entity: Entity,
    options: FindOneOrFailOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<MergeLoaded<Entity, Naked, Hint, Fields, Excludes, true>> {
    const ret = await this.refresh(entity, options);

    if (!ret) {
      const failHandler = options.failHandler ?? this.config.get('findOneOrFailHandler');
      const wrapped = helper(entity);
      const where = wrapped.getPrimaryKey();
      throw failHandler(wrapped.__meta.className, where);
    }

    return ret as any;
  }

  /**
   * Refreshes the persistent state of an entity from the database, overriding any local changes that have not yet been
   * persisted. Returns the same entity instance (same object reference), but re-hydrated. If the entity is no longer
   * in database, the method returns `null`.
   */
  async refresh<
    Entity extends object,
    Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entity: Entity,
    options: FindOneOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<MergeLoaded<Entity, Naked, Hint, Fields, Excludes, true> | null> {
    const fork = this.fork({ keepTransactionContext: true });
    const wrapped = helper(entity);
    const reloaded = await fork.findOne(wrapped.__meta.class, entity, {
      schema: wrapped.__schema,
      ...options,
      flushMode: FlushMode.COMMIT,
    });

    const em = this.getContext();

    if (!reloaded) {
      em.#unitOfWork.unsetIdentity(entity);
      return null;
    }

    // `serialize()` applies `Type.toJSON()` and `serializedName`, take only relations and embeddables from it, scalars from the entity
    const getData = (
      e: Dictionary,
      data: Dictionary = helper(e).serialize({
        ignoreSerializers: true,
        includeHidden: true,
        convertCustomTypes: false,
      }),
    ) => {
      for (const prop of helper(e).__meta.props) {
        if (prop.kind === ReferenceKind.SCALAR && !prop.ref) {
          if (helper(e).__initialized || prop.primary) {
            data[prop.name] = e[prop.name];
          }

          continue;
        }

        if (prop.serializedName && prop.serializedName in data) {
          data[prop.name] = data[prop.serializedName];
        }

        if (prop.kind === ReferenceKind.EMBEDDED && e[prop.name] != null) {
          Utils.asArray(e[prop.name]).forEach((item, i) =>
            getData(item, prop.array ? data[prop.name][i] : data[prop.name]),
          );
        }
      }

      return data;
    };
    const hydrate = (target: object, source: object) => {
      // a reference known only by its root class takes the class of the reloaded entity
      if (!(target instanceof helper(source).__meta.class)) {
        Object.setPrototypeOf(target, helper(source).__meta.prototype);
      }

      em.config
        .getHydrator(this.metadata)
        .hydrate(target, helper(target).__meta, getData(source), em.#entityFactory, 'full', false, false);
      Utils.merge(helper(target).__originalEntityData, this.#comparator.prepareEntity(source));
      helper(target).__initialized ||= helper(source).__initialized && !options.fields && !options.exclude;
    };
    let found = false;

    for (const e of fork.#unitOfWork.getIdentityMap()) {
      const ref = em.getReference(e.constructor, helper(e).getPrimaryKey());
      hydrate(ref, e);
      // index a refreshed `targetKey` value, `getByKey` ignores the old one as stale
      if (helper(ref).__meta.root.targetKeys) {
        em.#unitOfWork.getIdentityMap().store(ref);
      }
      found ||= ref === entity;
    }

    if (!found) {
      hydrate(entity, reloaded);
    }

    return entity as any;
  }

  /**
   * Finds first entity matching your `where` query.
   */
  async findOne<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: NoInfer<[Using] extends [never] ? FilterQuery<Entity> : IndexFilterQuery<Entity, Using>>,
    options?: FindOneOptions<Entity, Hint, Fields, Excludes> & { using?: Using | Using[] },
  ): Promise<Loaded<Entity, Hint, Fields, Excludes> | null>;

  async findOne<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    options: FindOneOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<Loaded<Entity, Hint, Fields, Excludes> | null> {
    if (options.disableIdentityMap ?? this.config.get('disableIdentityMap')) {
      const em = this.getContext(false);
      const fork = em.fork({ keepTransactionContext: true });
      const ret = await fork.findOne(entityName, where as any, { ...options, disableIdentityMap: false });
      fork.clear();

      return ret;
    }

    const em = this.getContext();
    options = em.prepareOptions(options);
    let entity = em.#unitOfWork.tryGetById(entityName, where, options.schema);

    // query for a not managed entity which is already in the identity map as it
    // was provided with a PK this entity does not exist in the db, there can't
    // be any relations to it, so no need to deal with the populate hint
    if (entity && !helper(entity).__managed) {
      return entity as Loaded<Entity, Hint, Fields, Excludes>;
    }

    if (!(options as Dictionary)._compile) {
      await em.tryFlush(entityName, options);
    }

    const meta = em.metadata.get<Entity>(entityName);
    em.validateIndexUsage(meta, where, options);
    const lookup = em.lookupCompiledQuery(this, 'findOne', meta, where, options);

    if (lookup) {
      where = lookup.where as typeof where;

      if (lookup.query?.filterCalls) {
        await em.replayFilterCalls(lookup, options);
      }
    }

    if (!lookup?.params) {
      where = await em.processWhere(entityName, where, options, 'read');
      validateEmptyWhere(where);
    }

    em.checkLockRequirements(options.lockMode, meta);
    const isOptimisticLocking =
      options.lockMode == null || options.lockMode === LockMode.NONE || options.lockMode === LockMode.OPTIMISTIC;

    if (entity && !em.shouldRefresh(meta, entity, options) && isOptimisticLocking) {
      return em.lockAndPopulate(meta, entity, where, options);
    }

    let cached: { data?: Loaded<Entity, Hint, Fields, Excludes> | null; key: string } | undefined;
    let internal: Dictionary | undefined;

    if (lookup?.params) {
      options = em.useCompiledQuery(lookup, options);
      internal = { _compiled: lookup };

      if (lookup.query!.joinedFilters) {
        // the replayed callbacks already returned the conditions, do not invoke them again
        options.populateFilter = await this.getJoinedFilters(meta, {
          ...options,
          _filterConds: lookup.filterConds,
        } as typeof options);
      }

      if (lookup.verify) {
        await em.verifyCompiledQuery('findOne', entityName, lookup);
      }
    } else {
      validateParams(where);

      // before the cache key so cached results share the merged orderBy
      if (meta.orderBy) {
        options.orderBy = QueryHelper.mergeOrderBy(options.orderBy, meta.orderBy);
      }

      options.populate = (await em.preparePopulate(entityName, options)) as any;
      const cacheKey = em.cacheKey(entityName, options, 'em.findOne', where);
      cached = await em.tryCache<Entity, Loaded<Entity, Hint, Fields, Excludes>>(
        entityName,
        options.cache,
        cacheKey,
        options.refresh,
        true,
        options.schema,
      );

      if (cached?.data !== undefined) {
        if (cached.data) {
          await em.#entityLoader.populate<Entity, Fields>(
            entityName,
            [cached.data as Entity],
            options.populate as unknown as PopulateOptions<Entity>[],
            {
              ...(options as Dictionary),
              ...em.getPopulateWhere(where as ObjectQuery<Entity>, options),
              ignoreLazyScalarProperties: true,
              lookup: false,
            },
          );
        }

        return cached.data;
      }

      options = { ...options };
      // save the original hint value so we know it was infer/all
      (options as Dictionary)._populateWhere = options.populateWhere ?? this.config.get('populateWhere');
      options.populateWhere = this.createPopulateWhere({ ...where } as ObjectQuery<Entity>, options);
      options.populateFilter = await this.getJoinedFilters(meta, options);
      await em.processUnionWhere(entityName, options, 'read');
      internal = em.startCompilation(lookup, options);
    }

    const data = await em.driver.findOne(entityName, where, {
      ctx: em.#transactionContext,
      em,
      ...options,
      ...internal,
    });

    if (lookup?.recording) {
      await em.finishCompilation('findOne', entityName, lookup);
    }

    if (!data) {
      await em.storeCache(options.cache, cached!, null);
      return null;
    }

    entity = em.#entityFactory.create<Entity>(entityName, data as EntityData<Entity>, {
      merge: true,
      refresh: options.refresh,
      schema: options.schema,
      convertCustomTypes: true,
    });

    await em.lockAndPopulate(meta, entity, where, options);
    await em.#unitOfWork.dispatchOnLoadEvent();
    await em.storeCache(options.cache, cached!, () => helper(entity).toPOJO());

    return entity as Loaded<Entity, Hint, Fields, Excludes>;
  }

  /**
   * Finds first entity matching your `where` query. If nothing found, it will throw an error.
   * If the `strict` option is specified and nothing is found or more than one matching entity is found, it will throw an error.
   * You can override the factory for creating this method via `options.failHandler` locally
   * or via `Configuration.findOneOrFailHandler` (`findExactlyOneOrFailHandler` when specifying `strict`) globally.
   */
  async findOneOrFail<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: NoInfer<[Using] extends [never] ? FilterQuery<Entity> : IndexFilterQuery<Entity, Using>>,
    options?: FindOneOrFailOptions<Entity, Hint, Fields, Excludes> & { using?: Using | Using[] },
  ): Promise<Loaded<Entity, Hint, Fields, Excludes>>;

  async findOneOrFail<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    options: FindOneOrFailOptions<Entity, Hint, Fields, Excludes> = {},
  ): Promise<Loaded<Entity, Hint, Fields, Excludes>> {
    let entity: Loaded<Entity, Hint, Fields, Excludes> | null;
    let isStrictViolation = false;

    if (options.strict) {
      const ret = await this.find(
        entityName,
        where as any,
        { ...options, limit: 2 } as FindOptions<Entity, Hint, Fields, Excludes>,
      );
      isStrictViolation = ret.length !== 1;
      entity = ret[0];
    } else {
      entity = await this.findOne(entityName, where as any, options);
    }

    if (!entity || isStrictViolation) {
      const key = options.strict ? 'findExactlyOneOrFailHandler' : 'findOneOrFailHandler';
      const failHandler = options.failHandler ?? this.config.get(key);
      const name = Utils.className(entityName);
      /* v8 ignore next */
      where = Utils.isEntity(where) ? (helper(where).getPrimaryKey() as any) : where;
      throw failHandler(name, QueryHelper.processParams(where));
    }

    return entity;
  }

  /**
   * Creates or updates the entity, based on whether it is already present in the database.
   * This method performs an `insert on conflict merge` query ensuring the database is in sync, returning a managed
   * entity instance. The method accepts either `entityName` together with the entity `data`, or just entity instance.
   *
   * ```ts
   * // insert into "author" ("age", "email") values (33, 'foo@bar.com') on conflict ("email") do update set "age" = 41
   * const author = await em.upsert(Author, { email: 'foo@bar.com', age: 33 });
   * ```
   *
   * The entity data needs to contain either the primary key, or any other unique property. Let's consider the following example, where `Author.email` is a unique property:
   *
   * ```ts
   * // insert into "author" ("age", "email") values (33, 'foo@bar.com') on conflict ("email") do update set "age" = 41
   * // select "id" from "author" where "email" = 'foo@bar.com'
   * const author = await em.upsert(Author, { email: 'foo@bar.com', age: 33 });
   * ```
   *
   * Depending on the driver support, this will either use a returning query, or a separate select query, to fetch the primary key if it's missing from the `data`.
   *
   * If the entity is already present in current context, there won't be any queries - instead, the entity data will be assigned and an explicit `flush` will be required for those changes to be persisted.
   */
  async upsert<Entity extends object, Fields extends string = any>(
    entityNameOrEntity: EntityName<Entity> | Entity,
    data?: EntityData<Entity> | NoInfer<Entity>,
    options: UpsertOptions<Entity, Fields> = {},
  ): Promise<Entity> {
    if (options.disableIdentityMap ?? this.config.get('disableIdentityMap')) {
      const em = this.getContext(false);
      const fork = em.fork({ keepTransactionContext: true });
      const ret = await fork.upsert(entityNameOrEntity, data, { ...options, disableIdentityMap: false });
      fork.clear();

      return ret;
    }

    const em = this.getContext(false);
    options = em.prepareOptions(options);

    let entityName: EntityName<Entity>;
    let where: FilterQuery<Entity>;
    let entity: Entity | null = null;

    if (data === undefined) {
      entityName = (entityNameOrEntity as Dictionary).constructor;
      data = entityNameOrEntity as Entity;
    } else {
      entityName = entityNameOrEntity as EntityName<Entity>;
    }

    const meta = this.metadata.get<Entity>(entityName);
    const convertCustomTypes = !Utils.isEntity(data);
    const source = data as Dictionary;
    let generatedFields: EntityKey<Entity>[] = [];

    if (Utils.isEntity(data)) {
      entity = data as Entity;

      if (helper(entity).__managed && helper(entity).__em === em && !this.config.get('upsertManaged')) {
        em.#entityFactory.mergeData(meta, entity, data, { initialized: true });
        return entity;
      }

      where = helper(entity).getPrimaryKey() as FilterQuery<Entity>;
      generatedFields = getOnCreateGeneratedFields(meta, entity);
      em.#entityFactory.assignDefaultValues(entity, meta);
      data = em.#comparator.prepareEntity(entity);
    } else {
      data = Utils.copy(QueryHelper.processParams(data, meta.properties));
      where = Utils.extractPK(data, meta) as FilterQuery<Entity>;

      if (where && !this.config.get('upsertManaged')) {
        const exists = em.#unitOfWork.getById<Entity>(entityName, where as Primary<Entity>, options.schema);

        if (exists) {
          return em.assign(exists, data as any) as any;
        }
      }

      generatedFields = getOnCreateGeneratedFields(meta, data as EntityData<Entity>);
      em.#entityFactory.assignDefaultValues(data as Entity, meta, true);

      for (const key of Object.keys(data!)) {
        const prop = meta.properties[key as EntityKey<Entity>];

        if (prop?.persist === false) {
          delete data![key as EntityKey<Entity>];
        }
      }
    }

    // `onCreate` generated values are for the insert clause only, they must not overwrite an existing row
    if (generatedFields.length > 0 && !options.onConflictMergeFields) {
      options.onConflictExcludeFields = [...(options.onConflictExcludeFields ?? []), ...generatedFields] as never[];
    }

    where = getWhereCondition(
      meta,
      options.onConflictFields,
      data as EntityData<Entity>,
      where,
      this.getPlatform(),
    ).where;
    data = QueryHelper.processObjectParams(data, meta.properties);
    validateParams(data, 'insert data');

    if (em.eventManager.hasListeners(EventType.beforeUpsert, meta)) {
      await em.eventManager.dispatchEvent(
        EventType.beforeUpsert,
        { entity: entity ?? (data as Entity), em, meta },
        meta,
      );

      if (entity) {
        data = em.#comparator.prepareEntity(entity);
      }
    }

    const ret = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeUpdate(entityName, where, em.withReferencedValues(meta, data, source, options.schema), {
        upsert: true,
        convertCustomTypes,
        ...options,
        ctx,
      }),
    );

    em.#unitOfWork.getChangeSetPersister().mapReturnedValues(entity, data, ret.row, meta, true);

    entity ??= em.#entityFactory.create(entityName, data, {
      refresh: true,
      initialized: true,
      schema: options.schema,
    });

    const uniqueFields =
      options.onConflictFields ??
      ((Utils.isPlainObject(where) ? Object.keys(where) : meta.primaryKeys) as (keyof Entity)[]);
    const platform = this.getPlatform();
    const returning = getOnConflictReturningFields(meta, data, uniqueFields, options, platform) as string[];
    if (options.onConflictWhere && !ret.row) {
      returning.push(...Object.keys(data));
    }

    if (
      options.onConflictAction === 'ignore' ||
      !helper(entity).hasPrimaryKey() ||
      (returning.length > 0 && !((platform.usesReturningStatement() || platform.usesOutputStatement()) && ret.row))
    ) {
      const where = {} as FilterQuery<Entity>;

      if (Array.isArray(uniqueFields)) {
        for (const prop of uniqueFields) {
          if (data[prop as EntityKey] != null) {
            where[prop as EntityKey] = data[prop as EntityKey];
          } else if (meta.primaryKeys.includes(prop as EntityKey) && ret.insertId != null) {
            where[prop as EntityKey] = ret.insertId as never;
          }
        }
      } else {
        Object.keys(data).forEach(prop => {
          where[prop as EntityKey] = data[prop as EntityKey];
        });

        if (meta.simplePK && ret.insertId != null) {
          where[meta.primaryKeys[0] as EntityKey] = ret.insertId as never;
        }
      }

      // a `null` unique value cannot identify the row, and as it never conflicts, the row was inserted
      if (!Utils.hasObjectKeys(where)) {
        const insertId = meta.simplePK && ret.insertId != null ? { [meta.primaryKeys[0]]: ret.insertId } : {};
        Object.assign(where, Utils.getPrimaryKeyCond(entity, meta.primaryKeys) ?? insertId);
      }

      // an empty condition would hydrate the entity from an arbitrary row, mongo still gets one for nested conflict fields
      if (!Utils.hasObjectKeys(where) && platform.usesPivotTable()) {
        throw new ValidationError(
          `Cannot find the upserted ${meta.className} row, as neither its primary key nor a unique value is known`,
        );
      }

      const data2 = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
        this.driver.findOne(meta.class, where, {
          fields: returning.concat(...((options.onConflictMergeFields ?? []) as string[])) as any[],
          ctx,
          convertCustomTypes: true,
          connectionType: 'write',
          schema: options.schema,
        }),
      );

      if (!data2) {
        throw new ValidationError(
          `Cannot find the upserted ${meta.className} row for condition ${JSON.stringify(where)}${getRawConflictFieldsHint(options.onConflictFields)}`,
        );
      }

      em.getHydrator().hydrate(entity, meta, data2, em.#entityFactory, 'full', false, true);
    }

    // recompute the data as there might be some values missing (e.g. those with db column defaults)
    resetUntouchedCollections(meta, entity);
    const snapshot = this.#comparator.prepareEntity(entity);
    em.#unitOfWork.register(entity, snapshot, { refresh: true });

    if (em.eventManager.hasListeners(EventType.afterUpsert, meta)) {
      await em.eventManager.dispatchEvent(EventType.afterUpsert, { entity, em, meta }, meta);
    }

    return entity;
  }

  /**
   * Creates or updates the entity, based on whether it is already present in the database.
   * This method performs an `insert on conflict merge` query ensuring the database is in sync, returning a managed
   * entity instance. The method accepts either `entityName` together with the entity `data`, or just entity instance.
   *
   * ```ts
   * // insert into "author" ("age", "email") values (33, 'foo@bar.com') on conflict ("email") do update set "age" = 41
   * const authors = await em.upsertMany(Author, [{ email: 'foo@bar.com', age: 33 }, ...]);
   * ```
   *
   * The entity data needs to contain either the primary key, or any other unique property. Let's consider the following example, where `Author.email` is a unique property:
   *
   * ```ts
   * // insert into "author" ("age", "email") values (33, 'foo@bar.com'), (666, 'lol@lol.lol') on conflict ("email") do update set "age" = excluded."age"
   * // select "id" from "author" where "email" = 'foo@bar.com'
   * const author = await em.upsertMany(Author, [
   *   { email: 'foo@bar.com', age: 33 },
   *   { email: 'lol@lol.lol', age: 666 },
   * ]);
   * ```
   *
   * Depending on the driver support, this will either use a returning query, or a separate select query, to fetch the primary key if it's missing from the `data`.
   *
   * If the entity is already present in current context, there won't be any queries - instead, the entity data will be assigned and an explicit `flush` will be required for those changes to be persisted.
   */
  async upsertMany<Entity extends object, Fields extends string = any>(
    entityNameOrEntity: EntityName<Entity> | Entity[],
    data?: (EntityData<Entity> | NoInfer<Entity>)[],
    options: UpsertManyOptions<Entity, Fields> = {},
  ): Promise<Entity[]> {
    if (options.disableIdentityMap ?? this.config.get('disableIdentityMap')) {
      const em = this.getContext(false);
      const fork = em.fork({ keepTransactionContext: true });
      const ret = await fork.upsertMany(entityNameOrEntity, data, { ...options, disableIdentityMap: false });
      fork.clear();

      return ret;
    }

    const em = this.getContext(false);
    options = em.prepareOptions(options);

    let entityName: EntityName<Entity>;
    let propIndex: number | false;

    if (data === undefined) {
      entityName = (entityNameOrEntity as Entity[])[0].constructor;
      data = entityNameOrEntity as Entity[];
    } else {
      entityName = entityNameOrEntity as EntityName<Entity>;
    }

    const batchSize = options.batchSize ?? this.config.get('batchSize');

    if (data.length > batchSize) {
      const ret: Entity[] = [];

      for (let i = 0; i < data.length; i += batchSize) {
        const chunk = data.slice(i, i + batchSize);
        ret.push(...(await this.upsertMany(entityName, chunk, options)));
      }

      return ret;
    }

    // merge fields are derived from the first row, rows of a different shape need their own statement
    if (!options.onConflictMergeFields && options.onConflictAction !== 'ignore') {
      const pks = this.metadata.get<Entity>(entityName).primaryKeys as string[];
      const shapes = new Map<string, number[]>();
      data.forEach((row, i) => {
        // entity instances carry their unset properties as `undefined` keys, while in plain rows those are merged as `null`
        const shape = Object.keys(row)
          .filter(key => !pks.includes(key) && !(Utils.isEntity(row) && (row as Dictionary)[key] === undefined))
          .sort()
          .join();
        const idx = shapes.get(shape) ?? [];
        shapes.set(shape, idx);
        idx.push(i);
      });

      if (shapes.size > 1) {
        const ret: Entity[] = [];

        for (const idx of shapes.values()) {
          const res = await this.upsertMany(
            entityName,
            idx.map(i => data![i]),
            options,
          );
          const seen = new Set<unknown>();
          let j = 0;

          // `res` holds every entity once, so skip the rows resolving to an entity an earlier row already took
          for (const i of idx) {
            const row = data[i];
            const entity = Utils.isEntity(row)
              ? row
              : em.#unitOfWork.tryGetById(entityName, row, options.schema, false);

            if (!seen.has(entity)) {
              seen.add((ret[i] = res[j++]));
            }
          }
        }

        // rows resolving to the same entity are returned once, as in the single statement path
        return [...new Set(ret.filter(entity => entity))];
      }
    }

    // the rows are replaced with their processed copies below, keep the caller's array intact
    const sources = data as Dictionary[];
    data = [...data];
    const meta = this.metadata.get<Entity>(entityName);
    const convertCustomTypes = !Utils.isEntity(data[0]);
    const generatedFields = new Set<EntityKey<Entity>>();
    const allData: EntityData<Entity>[] = [];
    const allWhere: FilterQuery<Entity>[] = [];
    const dataIndexes: number[] = [];
    const result: Entity[] = [];
    const entities = new Map<Entity, EntityData<Entity>>();
    const entitiesByData = new Map<EntityData<Entity>, Entity>();

    for (let i = 0; i < data.length; i++) {
      let row = data[i];
      let where: FilterQuery<Entity>;

      if (Utils.isEntity(row)) {
        const entity = row as Entity;

        if (helper(entity).__managed && helper(entity).__em === em && !this.config.get('upsertManaged')) {
          em.#entityFactory.mergeData(meta, entity, row, { initialized: true });
          result[i] = entity;
          continue;
        }

        where = helper(entity).getPrimaryKey() as FilterQuery<Entity>;
        getOnCreateGeneratedFields(meta, entity).forEach(field => generatedFields.add(field));
        em.#entityFactory.assignDefaultValues(entity, meta);
        row = em.#comparator.prepareEntity(entity);
      } else {
        row = data[i] = Utils.copy(QueryHelper.processParams(row, meta.properties));
        where = Utils.extractPK(row, meta) as FilterQuery<Entity>;

        if (where && !this.config.get('upsertManaged')) {
          const exists = em.#unitOfWork.getById<Entity>(entityName, where as Primary<Entity>, options.schema);

          if (exists) {
            em.assign(exists, row as any);
            result[i] = exists;
            continue;
          }
        }

        getOnCreateGeneratedFields(meta, row).forEach(field => generatedFields.add(field));
        em.#entityFactory.assignDefaultValues(row as Entity, meta, true);

        for (const key of Object.keys(row)) {
          const prop = meta.properties[key as EntityKey<Entity>];

          if (prop?.persist === false) {
            delete row[key as EntityKey<Entity>];
          }
        }
      }

      const unique = (options.onConflictFields as string[]) ?? meta.props.filter(p => p.unique).map(p => p.name);
      propIndex =
        !isRaw(unique) &&
        unique.findIndex(p => (data as Dictionary)[p] ?? (data as Dictionary)[p.substring(0, p.indexOf('.'))] != null);
      const tmp = getWhereCondition(meta, options.onConflictFields, row, where, this.getPlatform());
      propIndex = tmp.propIndex;

      // a partial composite PK cannot identify the row
      const partialPK =
        meta.compositePK && !Utils.isPlainObject(tmp.where) && meta.primaryKeys.some(pk => row[pk] == null);
      where = QueryHelper.processWhere({
        where: partialPK ? {} : tmp.where,
        entityName,
        metadata: this.metadata,
        platform: this.getPlatform(),
      });
      row = QueryHelper.processObjectParams(row, meta.properties);

      // hooks and the result merging need `data[i]` to be the same object as the processed row
      if (!Utils.isEntity(data[i])) {
        data[i] = row;
      }

      validateParams(row, 'insert data');
      allData.push(row);
      allWhere.push(where);
      dataIndexes.push(i);
    }

    // mongo inserts the rows with an empty condition as part of the batch and reports their ids
    const positional =
      !this.getPlatform().usesPivotTable() ||
      ((this.getPlatform().usesReturningStatement() || this.getPlatform().usesOutputStatement()) &&
        options.onConflictAction !== 'ignore' &&
        !options.onConflictWhere);
    const hasUniqueKey =
      !!options.onConflictFields || meta.uniques.length > 0 || meta.props.some(p => p.unique && !p.primary);
    // only an autoincrement PK can be derived from the `insertId` of the batch
    const autoincrement = meta.getPrimaryProps().some(p => p.autoincrement);

    // a TPT child table does not return its rows, so they are never mapped by position
    const peel = !!meta.tptParent || (!positional && (hasUniqueKey || !autoincrement));

    // a row with a `null` unique value has nothing to be reloaded by, the single row path maps its PK from the insert
    for (let idx = 0; peel && idx < allWhere.length; idx++) {
      if (!Utils.hasObjectKeys(allWhere[idx])) {
        result[dataIndexes[idx]] = await em.upsert(entityName, data[dataIndexes[idx]], options);
        allData.splice(idx, 1);
        allWhere.splice(idx, 1);
        dataIndexes.splice(idx--, 1);
      }
    }

    if (allData.length === 0) {
      return [...new Set(result)];
    }

    // `onCreate` generated values are for the insert clause only, they must not overwrite existing rows
    if (generatedFields.size > 0 && !options.onConflictMergeFields) {
      options.onConflictExcludeFields = [...(options.onConflictExcludeFields ?? []), ...generatedFields] as never[];
    }

    if (em.eventManager.hasListeners(EventType.beforeUpsert, meta)) {
      for (const index of dataIndexes) {
        const entity = data[index] as Entity;
        await em.eventManager.dispatchEvent(EventType.beforeUpsert, { entity, em, meta }, meta);
      }

      dataIndexes.forEach((index, idx) => {
        if (Utils.isEntity(data[index])) {
          allData[idx] = em.#comparator.prepareEntity(data[index] as Entity);
        }
      });
    }

    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeUpdateMany(
        entityName,
        allWhere,
        allData.map((row, idx) => em.withReferencedValues(meta, row, sources[dataIndexes[idx]], options.schema)),
        {
          upsert: true,
          convertCustomTypes,
          ...options,
          ctx,
        },
      ),
    );

    const loadPK = new Map<Entity, FilterQuery<Entity>>();

    allData.forEach((row, i) => {
      // Managed inputs skipped by the SQL batch still occupy positions in `data`.
      const index = dataIndexes[i];
      const item = data[index];
      em.#unitOfWork.getChangeSetPersister().mapReturnedValues(
        Utils.isEntity(item) ? (item as Entity) : null,
        Utils.isEntity(item) ? {} : item,
        // A suppressed conflict omits its row; positional mapping would hydrate a different entity.
        res.rows?.length === allData.length ? res.rows[i] : undefined,
        meta,
        true,
      );
      const entity = Utils.isEntity(item)
        ? (item as Entity)
        : em.#entityFactory.create(entityName, row, {
            refresh: true,
            initialized: true,
            schema: options.schema,
          });

      if (!helper(entity).hasPrimaryKey()) {
        loadPK.set(entity, allWhere[i]);
      }

      entities.set(entity, row);
      entitiesByData.set(row, entity);
      result[index] = entity;
    });

    // skip the reload only when RETURNING brought back a row for every input
    // (onConflictWhere can suppress writes, leaving some rows out)
    // oxfmt-ignore
    const getUniqueFields = (where: FilterQuery<Entity>) => options.onConflictFields ?? ((Utils.isPlainObject(where) ? Object.keys(where).flatMap(key => Utils.splitPrimaryKeys(key)) : meta.primaryKeys) as (keyof Entity)[]);
    // a row without a condition has no unique fields to derive
    const uniqueFields = getUniqueFields(allWhere.find(cond => Utils.hasObjectKeys(cond)) ?? allWhere[0]);
    // an empty condition identifies no row, it must not turn into a reload condition matching every row
    const getRowUniqueFields = (where: FilterQuery<Entity>) =>
      Utils.isPlainObject(where) && !Utils.hasObjectKeys(where) ? uniqueFields : getUniqueFields(where);
    const platform = this.getPlatform();
    const returning = getOnConflictReturningFields(meta, allData[0], uniqueFields, options, platform) as string[];
    if (options.onConflictWhere && res.rows?.length !== allData.length) {
      returning.push(...meta.comparableProps.filter(p => !p.lazy && !p.embeddable).map(p => p.name));
    }
    const reloadFields =
      returning.length > 0 &&
      !((platform.usesReturningStatement() || platform.usesOutputStatement()) && res.rows?.length === allData.length);

    if (options.onConflictAction === 'ignore' || (!res.rows?.length && loadPK.size > 0) || reloadFields) {
      const unique = meta.hydrateProps.filter(p => !p.lazy).map(p => p.name);
      const add = new Set(
        propIndex! !== false && (propIndex! as number) >= 0
          ? [unique[propIndex! as number]]
          : ([] as EntityKey<Entity>[]),
      );

      for (const cond of loadPK.values()) {
        Utils.keys(cond).forEach(key => add.add(key as EntityKey));
      }

      const where = { $or: [] as Dictionary[] };
      // a row without a condition was inserted, only the primary key reported for it can identify it
      const insertedPKs = allData.map((row, idx) =>
        Utils.hasObjectKeys(allWhere[idx]) ? null : Utils.getPrimaryKeyCond(entitiesByData.get(row)!, meta.primaryKeys),
      );

      dataIndexes.forEach((index, idx) => {
        const item = data[index];
        where.$or[idx] = { ...insertedPKs[idx] };
        // the inputs of one batch can be identified by different unique keys
        const fields = insertedPKs[idx] ? [] : getRowUniqueFields(allWhere[idx]);
        const props = Array.isArray(fields) ? fields : Object.keys(item);
        props.forEach(prop => {
          where.$or[idx][prop as string] = item[prop as EntityKey];
        });
      });

      const data2 = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
        this.driver.find(meta.class, where, {
          fields: returning
            .concat(...add)
            .concat(...((Array.isArray(uniqueFields) ? uniqueFields : []) as string[]))
            .concat(...((options.onConflictMergeFields ?? []) as string[])) as any,
          ctx,
          convertCustomTypes: true,
          connectionType: 'write',
          schema: options.schema,
        }),
      );

      if (loadPK.size > 0) {
        const comparableRows = data2.map(row => {
          const tmp: Dictionary = {};
          add.forEach(k => {
            const prop = meta.properties[k];

            if (!prop?.primary) {
              tmp[k] = prop?.customType ? prop.customType.convertToDatabaseValue(row[k], this.getPlatform()) : row[k];
            }
          });
          return tmp;
        });
        // rows carry the keys of every condition in the batch, compare only this one's
        const isMatch = (cond: Dictionary, idx: number) =>
          this.#comparator.matching<any>(
            entityName,
            cond as EntityKey,
            Object.fromEntries(Object.entries(comparableRows[idx]).filter(([k]) => k in cond)),
          );

        // When every condition key is a comparable prop checked with `!==`, a matching row has the same primitive
        // values, so rows can be grouped by those values once instead of comparing every row for every entity.
        // Props outside `comparableProps` are skipped by the comparator, so they never qualify for grouping.
        const groupableProps = new Set(meta.comparableProps.filter(prop => this.#comparator.isStrictlyCompared(prop)));
        const groups = new Map<string, Map<string, number[]>>();
        // `null` and `undefined` share a key, which can only make a group wider than what `matching` accepts
        const groupKey = (data: Dictionary, keys: string[]) =>
          keys.map(k => (data[k] == null ? 'null' : `${typeof data[k]}:${data[k]}`)).join('\0');
        const findRowIndex = (cond: Dictionary) => {
          const keys = Utils.keys(cond) as EntityKey<Entity>[];

          if (!keys.every(k => groupableProps.has(meta.properties[k]))) {
            return comparableRows.findIndex((_, idx) => isMatch(cond, idx));
          }

          const signature = keys.join('\0');

          if (!groups.has(signature)) {
            const rowsByKey = new Map<string, number[]>();
            comparableRows.forEach((tmp, idx) => {
              const rowKey = groupKey(tmp, keys);
              const indexes = rowsByKey.get(rowKey) ?? [];
              indexes.push(idx);
              rowsByKey.set(rowKey, indexes);
            });
            groups.set(signature, rowsByKey);
          }

          const group = groups.get(signature)!;
          return group.get(groupKey(cond, keys))?.find(idx => isMatch(cond, idx)) ?? -1;
        };

        for (const [entity, cond] of loadPK.entries()) {
          const row = data2[findRowIndex(cond as Dictionary)];

          if (!row) {
            throw new ValidationError(
              `Cannot find matching entity for condition ${JSON.stringify(cond)}${getRawConflictFieldsHint(options.onConflictFields)}`,
            );
          }

          em.getHydrator().hydrate(entity, meta, row, em.#entityFactory, 'full', false, true);
        }
      }

      if (loadPK.size !== data2.length && Array.isArray(uniqueFields)) {
        for (let i = 0; i < allData.length; i++) {
          const data = allData[i];
          const fields = (insertedPKs[i] ? meta.primaryKeys : getRowUniqueFields(allWhere[i])) as (keyof Entity)[];
          const cond =
            insertedPKs[i] ??
            fields.reduce((a, b) => {
              // @ts-ignore
              a[b] = data[b];
              return a;
            }, {});
          const entity = entitiesByData.get(data);
          const row = data2.find(item => {
            const pk = fields.reduce((a, b) => {
              // @ts-ignore
              a[b] = item[b];
              return a;
            }, {});
            return this.#comparator.matching(entityName, cond, pk);
          });

          /* v8 ignore next */
          if (!row) {
            throw new ValidationError(`Cannot find matching entity for condition ${JSON.stringify(cond)}`);
          }

          em.getHydrator().hydrate(entity, meta, row, em.#entityFactory, 'full');
        }
      }
    }

    for (const [entity] of entities) {
      // recompute the data as there might be some values missing (e.g. those with db column defaults)
      resetUntouchedCollections(meta, entity);
      const snapshot = this.#comparator.prepareEntity(entity);
      em.#unitOfWork.register(entity, snapshot, { refresh: true });
    }

    if (em.eventManager.hasListeners(EventType.afterUpsert, meta)) {
      for (const [entity] of entities) {
        await em.eventManager.dispatchEvent(EventType.afterUpsert, { entity, em, meta }, meta);
      }
    }

    return [...new Set(result)];
  }

  /**
   * Runs your callback wrapped inside a database transaction.
   *
   * If a transaction is already active, a new savepoint (nested transaction) will be created by default. This behavior
   * can be controlled via the `propagation` option. Use the provided EntityManager instance for all operations that
   * should be part of the transaction. You can safely use a global EntityManager instance from a DI container, as this
   * method automatically creates an async context for the transaction.
   *
   * **Concurrency note:** When running multiple transactions concurrently (e.g. in parallel requests or jobs), use the
   * `clear: true` option. This ensures the callback runs in a clear fork of the EntityManager, providing full isolation
   * between concurrent transactional handlers. Using `clear: true` is an alternative to forking explicitly and calling
   * the method on the new fork – it already provides the necessary isolation for safe concurrent usage.
   *
   * **Propagation note:** Changes made within a transaction (whether top-level or nested) are always propagated to the
   * parent context, unless the parent context is a global one. If you want to avoid that, fork the EntityManager first
   * and then call this method on the fork.
   *
   * **Example:**
   * ```ts
   * await em.transactional(async (em) => {
   *   const author = new Author('Jon');
   *   em.persist(author);
   *   // flush is called automatically at the end of the callback
   * });
   * ```
   */
  async transactional<T>(cb: (em: this) => T | Promise<T>, options: TransactionOptions = {}): Promise<T> {
    const em = this.getContext(false);

    if (this.#disableTransactions || em.#disableTransactions) {
      return cb(em);
    }

    const manager = new TransactionManager(this);
    return manager.handle(cb as (em: EntityManager) => T | Promise<T>, options);
  }

  /**
   * Starts new transaction bound to this EntityManager. Use `ctx` parameter to provide the parent when nesting transactions.
   */
  async begin(options: Omit<TransactionOptions, 'ignoreNestedTransactions'> = {}): Promise<void> {
    if (this.#disableTransactions) {
      return;
    }

    const em = this.getContext(false);
    em.#transactionContext = await em.getConnection('write').begin({
      sessionContext: em.getTransactionSessionContext(),
      ...options,
      eventBroadcaster: new TransactionEventBroadcaster(em, { topLevelTransaction: !options.ctx }),
    });
  }

  /**
   * Commits the transaction bound to this EntityManager. Flushes before doing the actual commit query.
   */
  async commit(): Promise<void> {
    const em = this.getContext(false);

    if (this.#disableTransactions) {
      await em.flush();
      return;
    }

    if (!em.#transactionContext) {
      throw ValidationError.transactionRequired();
    }

    await em.flush();
    await em.getConnection('write').commit(em.#transactionContext, new TransactionEventBroadcaster(em));
    em.#transactionContext = undefined;
  }

  /**
   * Rollbacks the transaction bound to this EntityManager.
   */
  async rollback(): Promise<void> {
    if (this.#disableTransactions) {
      return;
    }

    const em = this.getContext(false);

    if (!em.#transactionContext) {
      throw ValidationError.transactionRequired();
    }

    await em.getConnection('write').rollback(em.#transactionContext, new TransactionEventBroadcaster(em));
    em.#transactionContext = undefined;
    em.#unitOfWork.clearActionsQueue();
  }

  /**
   * Runs your callback wrapped inside a database transaction.
   */
  async lock<T extends object>(
    entity: T,
    lockMode: LockMode,
    options: LockOptions | number | Date = {},
  ): Promise<void> {
    options = Utils.isPlainObject(options) ? (options as LockOptions) : { lockVersion: options };
    options = this.getContext(false).prepareOptions(options as FindOptions<any, any, any, any>);
    await this.getUnitOfWork().lock(entity, { lockMode, ...options });
  }

  /** The data as sent to the driver, a target given only by its PK is looked up in the identity map. */
  private withReferencedValues<Entity extends object>(
    meta: EntityMetadata<Entity>,
    data: EntityData<Entity>,
    source: Dictionary | undefined,
    schema?: string,
  ): EntityData<Entity> {
    return QueryHelper.withReferencedValues(meta, data, source, this.getPlatform(), (prop, pk) =>
      this.#unitOfWork.getById(prop.targetMeta!.class, pk as Primary<object>, schema),
    );
  }

  /**
   * Fires native insert query. Calling this has no side effects on the context (identity map).
   */
  async insert<Entity extends object>(
    entityNameOrEntity: EntityName<Entity> | Entity,
    data?: NoInfer<RequiredEntityData<Entity> | Entity>,
    options: NativeInsertUpdateOptions<Entity> = {},
  ): Promise<Primary<Entity>> {
    const em = this.getContext(false);
    options = em.prepareOptions(options);

    let entityName: EntityName<Entity>;

    if (data === undefined) {
      entityName = (entityNameOrEntity as Dictionary).constructor;
      data = entityNameOrEntity as Entity;
    } else {
      entityName = entityNameOrEntity as EntityName<Entity>;
    }

    if (Utils.isEntity<Entity>(data)) {
      if (options.schema && helper(data).getSchema() == null) {
        helper(data).setSchema(options.schema);
      }

      if (!helper(data).__managed) {
        em.#unitOfWork.unsetIdentity(data);
      }

      const meta = helper(data).__meta;
      const payload = em.#comparator.prepareEntity(data);
      const cs = new ChangeSet(data, ChangeSetType.CREATE, payload, meta);
      await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
        em.#unitOfWork.getChangeSetPersister().executeInserts([cs], { ...options, ctx }),
      );

      return cs.getPrimaryKey()!;
    }

    const source = data as Dictionary;
    const meta = em.metadata.get(entityName);
    data = QueryHelper.processObjectParams(data, meta.properties);
    validateParams(data, 'insert data');
    const insertData = em.withReferencedValues(meta, data as EntityData<Entity>, source, options.schema);
    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeInsert<Entity>(entityName, insertData, { ...options, ctx }),
    );

    return res.insertId!;
  }

  /**
   * Clones rows matching the condition at the database level via INSERT...SELECT.
   * Automatically excludes auto-increment PKs, generated columns, and resets version properties.
   * Returns the cloned entity, registered in the identity map.
   *
   * @example
   * ```ts
   * // Clone by entity class + where + overrides
   * const cloned = await em.clone(Author, { id: 1 }, { email: 'new@email.com' });
   *
   * // Pure clone (all non-PK fields copied)
   * const cloned = await em.clone(Author, { id: 1 });
   *
   * // Clone a loaded entity
   * const author = await em.findOneOrFail(Author, 1);
   * const cloned = await em.clone(author, { email: 'new@email.com' });
   * ```
   */
  async clone<Entity extends object>(
    entityNameOrEntity: EntityName<Entity> | Entity,
    whereOrOverrides?: FilterQuery<NoInfer<Entity>> | EntityData<Entity>,
    overridesOrOptions?: EntityData<Entity> | NativeInsertUpdateOptions<Entity>,
    options?: NativeInsertUpdateOptions<Entity>,
  ): Promise<Entity> {
    const em = this.getContext(false);
    let entityName: EntityName<Entity>;
    let where: FilterQuery<Entity>;
    let overrides: EntityData<Entity> | undefined;

    if (Utils.isEntity(entityNameOrEntity)) {
      // clone(entity, overrides?, options?)
      entityName = (entityNameOrEntity as Dictionary).constructor;
      where = helper(entityNameOrEntity).getPrimaryKey() as FilterQuery<Entity>;
      overrides = whereOrOverrides as EntityData<Entity>;
      options = overridesOrOptions as NativeInsertUpdateOptions<Entity>;
    } else {
      // clone(EntityClass, where, overrides?, options?)
      entityName = entityNameOrEntity;
      where = whereOrOverrides as FilterQuery<Entity>;
      overrides = overridesOrOptions as EntityData<Entity>;
    }

    options ??= {};
    options = em.prepareOptions(options);
    where = await em.processWhere(entityName, where, options as FindOptions<Entity>, 'read');

    const meta = em.metadata.get<Entity>(entityName);
    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeClone<Entity>(entityName, where, overrides, { em, ...options, ctx }),
    );

    const pk = res.insertId ?? res.row?.[meta.primaryKeys[0]];

    return em.findOneOrFail<Entity, any>(entityName, pk as any, {
      schema: options.schema,
      filters: false,
    });
  }

  /**
   * Fires native multi-insert query. Calling this has no side effects on the context (identity map).
   */
  async insertMany<Entity extends object>(
    entityNameOrEntities: EntityName<Entity> | Entity[],
    data?: NoInfer<RequiredEntityData<Entity>[] | Entity[]>,
    options: NativeInsertUpdateOptions<Entity> = {},
  ): Promise<Primary<Entity>[]> {
    const em = this.getContext(false);
    options = em.prepareOptions(options);

    let entityName: EntityName<Entity>;

    if (data === undefined) {
      entityName = ((entityNameOrEntities as Entity[])[0] as Dictionary).constructor;
      data = entityNameOrEntities as Entity[];
    } else {
      entityName = entityNameOrEntities as EntityName<Entity>;
    }

    if (data.length === 0) {
      return [];
    }

    if (Utils.isEntity<Entity>(data[0])) {
      const meta = helper<Entity>(data[0]).__meta;
      const css = data.map(row => {
        if (options.schema && helper(row).getSchema() == null) {
          helper(row).setSchema(options.schema);
        }

        if (!helper(row).__managed) {
          em.#unitOfWork.unsetIdentity(row);
        }

        const payload = em.#comparator.prepareEntity(row) as EntityData<Entity>;
        return new ChangeSet<Entity>(row as Entity, ChangeSetType.CREATE, payload, meta);
      });
      await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
        em.#unitOfWork.getChangeSetPersister().executeInserts(css, { ...options, ctx }),
      );

      return css.map(cs => cs.getPrimaryKey()!);
    }

    const sources = data as Dictionary[];
    const meta = em.metadata.get(entityName);
    data = data.map(row => QueryHelper.processObjectParams(row, meta.properties));
    data.forEach(row => validateParams(row, 'insert data'));
    const insertData = (data as EntityData<Entity>[]).map((row, idx) =>
      em.withReferencedValues(meta, row, sources[idx], options.schema),
    );
    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeInsertMany<Entity>(entityName, insertData, { ...options, ctx }),
    );

    if (res.insertedIds) {
      return res.insertedIds;
    }

    return [res.insertId];
  }

  /**
   * Fires native update query. Calling this has no side effects on the context (identity map).
   */
  async nativeUpdate<Entity extends object>(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    data: EntityData<Entity>,
    options: UpdateOptions<Entity> = {},
  ): Promise<number> {
    const em = this.getContext(false);
    options = em.prepareOptions(options);

    await em.processUnionWhere(entityName, options, 'update');

    const source = data as Dictionary;
    const meta = em.metadata.get(entityName);
    data = QueryHelper.processObjectParams(data, meta.properties);
    where = await em.processWhere(
      entityName,
      where,
      { ...options, convertCustomTypes: false } as FindOptions<Entity>,
      'update',
    );
    validateParams(data, 'update data');
    validateParams(where, 'update condition');
    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeUpdate(entityName, where, em.withReferencedValues(meta, data, source, options.schema), {
        em,
        ...options,
        ctx,
      } as NativeInsertUpdateOptions<Entity>),
    );

    return res.affectedRows;
  }

  /**
   * Invokes a stored procedure or function declared via the {@link Routine} class. Arg and return
   * types are inferred from the literal config; use {@link Routine.create} to refine when needed.
   *
   * Procedures emitting result sets (MySQL `SELECT`s, PG/Oracle refcursor OUT params) return
   * `Dictionary[][]`; MSSQL multi-result procs aren't exposed here, use `em.getConnection().execute()`.
   *
   * Mongo throws. SQLite bridges `bodyJs` functions via better-sqlite3 UDFs (procedures and
   * function-without-bodyJs throw); libSQL throws unconditionally. Oracle calls run on their own
   * pool connection with `autoCommit: true`, so wrapping in `em.transactional(...)` throws.
   *
   * @example
   * ```ts
   * const hash = await em.callRoutine(HashUser, { name: 'jon', salt: 'pepper' });
   *
   * const hashRef = new ScalarReference<string>();
   * await em.callRoutine(AddRecord, { p_name: 'jon', p_age: 30, p_hash: hashRef });
   *
   * const TwoCursors = Routine.create<Record<string, never>, unknown[][]>({ ... });
   * const [users, books] = await em.transactional(em => em.callRoutine(TwoCursors, {}));
   * ```
   */
  async callRoutine<R extends Routine>(routine: R, args: RoutineArgs<R>): Promise<RoutineReturn<R>> {
    const em = this.getContext(false);

    // Identity by reference so the user-held import survives bundling and tree-shakes unused routines.
    if (!em.config.hasRoutine(routine)) {
      throw new Error(`Routine '${routine.name}' is not registered in the 'routines' config option.`);
    }

    const conn = em.driver.getConnection('write');
    return em.withSessionContext(em.#transactionContext, ctx => conn.callRoutine(routine, args, ctx));
  }

  /**
   * Fires native delete query. Calling this has no side effects on the context (identity map).
   */
  async nativeDelete<Entity extends object>(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>>,
    options: DeleteOptions<Entity> = {},
  ): Promise<number> {
    const em = this.getContext(false);
    options = em.prepareOptions(options);

    await em.processUnionWhere(entityName, options, 'delete');

    where = (await em.processWhere(
      entityName,
      where as FilterQuery<Entity>,
      options as FindOptions<Entity>,
      'delete',
    )) as typeof where;
    validateParams(where, 'delete condition');
    const res = await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
      em.driver.nativeDelete(entityName, where, {
        em,
        ...options,
        ctx,
      } as NativeDeleteOptions<Entity>),
    );

    return res.affectedRows;
  }

  /**
   * Maps raw database result to an entity and merges it to this EntityManager by default.
   * Use `disableIdentityMap` to return an isolated entity without affecting the current context.
   */
  map<Entity extends object>(
    entityName: EntityName<Entity>,
    result: EntityDictionary<Entity>,
    options: MapOptions = {},
  ): Entity {
    if (options.disableIdentityMap ?? this.config.get('disableIdentityMap')) {
      const em = this.getContext(false);
      const fork = em.fork({ keepTransactionContext: true });
      const ret = fork.map(entityName, result, { ...options, disableIdentityMap: false });
      fork.clear();

      return ret;
    }

    const { mapped, disableIdentityMap, ...rest } = options;
    const meta = this.metadata.get(entityName);
    const data = (mapped ? result : this.driver.mapResult(result, meta)) as Dictionary;

    for (const k of Object.keys(data)) {
      const prop = meta.properties[k as EntityKey<Entity>];

      if (
        prop?.kind === ReferenceKind.SCALAR &&
        SCALAR_TYPES.has(prop.runtimeType) &&
        !prop.customType &&
        (prop.setter || !prop.getter)
      ) {
        validateProperty(prop, data[k], data);
      }
    }

    return this.mergeData<Entity>(
      entityName,
      data as EntityData<Entity>,
      { convertCustomTypes: true, refresh: true, validate: false, ...rest },
      true,
    );
  }

  /**
   * Merges given entity to this EntityManager so it becomes managed. You can force refreshing of existing entities
   * via second parameter. By default, it will return already loaded entities without modifying them.
   */
  merge<Entity extends object>(entity: Entity, options?: MergeOptions): Entity;

  /**
   * Merges given entity to this EntityManager so it becomes managed. You can force refreshing of existing entities
   * via second parameter. By default, it will return already loaded entities without modifying them.
   */
  merge<Entity extends object>(
    entityName: EntityName<Entity>,
    data: EntityData<Entity> | EntityDTO<Entity>,
    options?: MergeOptions,
  ): Entity;

  /**
   * Merges given entity to this EntityManager so it becomes managed. You can force refreshing of existing entities
   * via second parameter. By default, it will return already loaded entities without modifying them.
   */
  merge<Entity extends object>(
    entityName: EntityName<Entity> | Entity,
    data?: EntityData<Entity> | EntityDTO<Entity> | MergeOptions,
    options: MergeOptions = {},
  ): Entity {
    if (Utils.isEntity(entityName)) {
      return this.merge(
        (entityName as Dictionary).constructor,
        entityName as unknown as EntityData<Entity>,
        data as MergeOptions,
      );
    }

    return this.mergeData(entityName, data as EntityData<Entity> | EntityDTO<Entity>, options, false);
  }

  private mergeData<Entity extends object>(
    entityName: EntityName<Entity>,
    data: EntityData<Entity> | EntityDTO<Entity>,
    options: MergeOptions,
    driverData: boolean,
  ): Entity {
    const em = options.disableContextResolution ? this : this.getContext();
    options = { ...options };
    options.schema ??= em.#schema;
    options.validate ??= true;
    options.cascade ??= true;
    validatePrimaryKey(data as EntityData<Entity>, em.metadata.get(entityName));

    let entity = em.#unitOfWork.tryGetById<Entity>(
      entityName,
      data as FilterQuery<Entity>,
      options.schema,
      false,
      options.convertCustomTypes,
    );

    if (entity && helper(entity).__managed && helper(entity).__initialized && !options.refresh) {
      return entity;
    }

    const dataIsEntity = Utils.isEntity<Entity>(data);
    // the factory snapshots a new entity from driver data like `em.find()` does, an empty `visited` skips the re-snapshot
    const snapshotted = driverData && !entity;
    entity = dataIsEntity
      ? data
      : em.#entityFactory.create<Entity>(entityName, data as EntityData<Entity>, { merge: true, ...options });
    const visited = options.cascade ? (snapshotted ? new Set<Entity>() : undefined) : new Set([entity]);

    // with `visited` set, the unit of work would skip the explicitly merged entity as if it was a cascaded one
    if (!options.cascade) {
      helper(entity).__managed = true;
    }

    // the factory already registered it with everything it hydrated, and `em.find()` does not cascade a merge either
    if (!(snapshotted && helper(entity).__managed)) {
      em.#unitOfWork.merge(entity, visited);
    }

    return entity;
  }

  /**
   * Creates new instance of given entity and populates it with given data.
   * The entity constructor will be used unless you provide `{ managed: true }` in the `options` parameter.
   * The constructor will be given parameters based on the defined constructor of the entity. If the constructor
   * parameter matches a property name, its value will be extracted from `data`. If no matching property exists,
   * the whole `data` parameter will be passed. This means we can also define `constructor(data: Partial<T>)` and
   * `em.create()` will pass the data into it (unless we have a property named `data` too).
   *
   * The parameters are strictly checked, you need to provide all required properties. You can use `OptionalProps`
   * symbol to omit some properties from this check without making them optional. Alternatively, use `partial: true`
   * in the options to disable the strict checks for required properties. This option has no effect on runtime.
   *
   * The newly created entity will be automatically marked for persistence via `em.persist` unless you disable this
   * behavior, either locally via `persist: false` option, or globally via `persistOnCreate` ORM config option.
   */
  create<
    Entity extends object,
    Convert extends boolean = false,
    Data extends RequiredEntityData<Entity, never, Convert> = RequiredEntityData<Entity, never, Convert>,
  >(
    entityName: EntityName<Entity>,
    data: Data & IsSubset<RequiredEntityData<Entity, never, Convert>, Data>,
    options?: CreateOptions<Convert>,
  ): Entity;

  /**
   * Creates new instance of given entity and populates it with given data.
   * The entity constructor will be used unless you provide `{ managed: true }` in the `options` parameter.
   * The constructor will be given parameters based on the defined constructor of the entity. If the constructor
   * parameter matches a property name, its value will be extracted from `data`. If no matching property exists,
   * the whole `data` parameter will be passed. This means we can also define `constructor(data: Partial<T>)` and
   * `em.create()` will pass the data into it (unless we have a property named `data` too).
   *
   * The parameters are strictly checked, you need to provide all required properties. You can use `OptionalProps`
   * symbol to omit some properties from this check without making them optional. Alternatively, use `partial: true`
   * in the options to disable the strict checks for required properties. This option has no effect on runtime.
   *
   * The newly created entity will be automatically marked for persistence via `em.persist` unless you disable this
   * behavior, either locally via `persist: false` option, or globally via `persistOnCreate` ORM config option.
   */
  create<
    Entity extends object,
    Convert extends boolean = false,
    Data extends EntityData<Entity, Convert> = EntityData<Entity, Convert>,
  >(
    entityName: EntityName<Entity>,
    data: Data & IsSubset<EntityData<Entity, Convert>, Data>,
    options: CreateOptions<Convert> & { partial: true },
  ): Entity;

  /**
   * Creates new instance of given entity and populates it with given data.
   * The entity constructor will be used unless you provide `{ managed: true }` in the `options` parameter.
   * The constructor will be given parameters based on the defined constructor of the entity. If the constructor
   * parameter matches a property name, its value will be extracted from `data`. If no matching property exists,
   * the whole `data` parameter will be passed. This means we can also define `constructor(data: Partial<T>)` and
   * `em.create()` will pass the data into it (unless we have a property named `data` too).
   *
   * The parameters are strictly checked, you need to provide all required properties. You can use `OptionalProps`
   * symbol to omit some properties from this check without making them optional. Alternatively, use `partial: true`
   * in the options to disable the strict checks for required properties. This option has no effect on runtime.
   *
   * The newly created entity will be automatically marked for persistence via `em.persist` unless you disable this
   * behavior, either locally via `persist: false` option, or globally via `persistOnCreate` ORM config option.
   */
  create<Entity extends object, Convert extends boolean = false>(
    entityName: EntityName<Entity>,
    data: RequiredEntityData<Entity, never, Convert>,
    options: CreateOptions<Convert> = {},
  ): Entity {
    const em = this.getContext();
    options = { ...options };
    options.schema ??= em.#schema;
    const entity = em.#entityFactory.create(entityName, data as EntityData<Entity>, {
      ...options,
      newEntity: !options.managed,
      merge: options.managed,
      normalizeAccessors: true,
    });
    options.persist ??= em.config.get('persistOnCreate');

    if (options.persist && !this.getMetadata(entityName).embeddable) {
      em.persist(entity);
    }

    return entity;
  }

  /**
   * Shortcut for `wrap(entity).assign(data, { em })`
   */
  assign<
    Entity extends object,
    Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
    Convert extends boolean = false,
    Data extends EntityData<Naked, Convert> | Partial<EntityDTO<Naked>> =
      | EntityData<Naked, Convert>
      | Partial<EntityDTO<Naked>>,
  >(
    entity: Entity | Partial<Entity>,
    data: Data & IsSubset<EntityData<Naked, Convert>, Data>,
    options: AssignOptions<Convert> = {},
  ): MergeSelected<Entity, Naked, keyof Data & string> {
    return EntityAssigner.assign(entity, data as any, { em: this.getContext(), ...options }) as any;
  }

  /**
   * Gets a reference to the entity identified by the given type and alternate key property without actually loading it.
   * The key option specifies which property to use for identity map lookup instead of the primary key.
   */
  getReference<Entity extends object, K extends string & keyof Entity>(
    entityName: EntityName<Entity>,
    id: Entity[K],
    options: Omit<GetReferenceOptions, 'key' | 'wrapped'> & { key: K; wrapped: true },
  ): Ref<Entity>;

  /**
   * Gets a reference to the entity identified by the given type and alternate key property without actually loading it.
   * The key option specifies which property to use for identity map lookup instead of the primary key.
   */
  getReference<Entity extends object, K extends string & keyof Entity>(
    entityName: EntityName<Entity>,
    id: Entity[K],
    options: Omit<GetReferenceOptions, 'key'> & { key: K; wrapped?: false },
  ): Entity;

  /**
   * Gets a reference to the entity identified by the given type and identifier without actually loading it, if the entity is not yet loaded
   */
  getReference<Entity extends object>(
    entityName: EntityName<Entity>,
    id: Primary<Entity>,
    options: Omit<GetReferenceOptions, 'wrapped' | 'key'> & { wrapped: true },
  ): Ref<Entity>;

  /**
   * Gets a reference to the entity identified by the given type and identifier without actually loading it, if the entity is not yet loaded
   */
  getReference<Entity extends object>(entityName: EntityName<Entity>, id: Primary<Entity> | Primary<Entity>[]): Entity;

  /**
   * Gets a reference to the entity identified by the given type and identifier without actually loading it, if the entity is not yet loaded
   */
  getReference<Entity extends object>(
    entityName: EntityName<Entity>,
    id: Primary<Entity>,
    options: Omit<GetReferenceOptions, 'wrapped' | 'key'> & { wrapped: false },
  ): Entity;

  /**
   * Gets a reference to the entity identified by the given type and identifier without actually loading it, if the entity is not yet loaded
   */
  getReference<Entity extends object>(
    entityName: EntityName<Entity>,
    id: Primary<Entity>,
    options?: GetReferenceOptions,
  ): Entity | Reference<Entity>;

  /**
   * Gets a reference to the entity identified by the given type and identifier without actually loading it, if the entity is not yet loaded
   */
  getReference<Entity extends object>(
    entityName: EntityName<Entity>,
    id: Primary<Entity>,
    options: GetReferenceOptions = {},
  ): Entity | Ref<Entity> | Reference<Entity> {
    options = { ...options };
    options.schema ??= this.schema;
    options.convertCustomTypes ??= false;
    const meta = this.metadata.get(entityName);

    if (Utils.isPrimaryKey(id)) {
      if (meta.compositePK) {
        throw ValidationError.invalidCompositeIdentifier(meta);
      }

      id = [id] as Primary<Entity>;
    }

    const entity = this.getEntityFactory().createReference<Entity>(entityName, id, { merge: true, ...options });

    if (options.wrapped) {
      return Reference.create(entity);
    }

    return entity;
  }

  /**
   * Returns total number of entities matching your `where` query.
   */
  async count<Entity extends object, Hint extends string = never>(
    entityName: EntityName<Entity>,
    where: FilterQuery<NoInfer<Entity>> = {},
    options: CountOptions<Entity, Hint> = {},
  ): Promise<number> {
    const em = this.getContext(false);

    options = em.prepareOptions(options);

    if (!(options as Dictionary)._compile) {
      await em.tryFlush(entityName, options);
    }

    const meta = em.metadata.find(entityName)!;
    const lookup = em.lookupCompiledQuery(this, 'count', meta, where, options);

    if (lookup) {
      where = lookup.where as typeof where;

      if (lookup.query?.filterCalls) {
        await em.replayFilterCalls(lookup, options);
      }
    }

    let cached: { data?: unknown; key: string } | undefined;
    let internal: Dictionary | undefined;

    if (lookup?.params) {
      options = em.useCompiledQuery(lookup, options);
      internal = { _compiled: lookup };
      delete (options as FindOptions<Entity>).orderBy;

      if (lookup.verify) {
        await em.verifyCompiledQuery('count', entityName, lookup);
      }
    } else {
      where = await em.processWhere(entityName, where, options as FindOptions<Entity, Hint>, 'read');
      options.populate = (await em.preparePopulate(entityName, options as FindOptions<Entity, Hint>)) as any;
      // save the original hint value so we know it was infer/all
      (options as Dictionary)._populateWhere = options.populateWhere ?? this.config.get('populateWhere');
      options.populateWhere = this.createPopulateWhere({ ...where } as ObjectQuery<Entity>, options);
      options.populateFilter = await this.getJoinedFilters(meta, options as FindOptions<Entity>);
      validateParams(where);
      em.validateIndexUsage(meta, where, options);
      delete (options as FindOptions<Entity>).orderBy;

      await em.processUnionWhere(entityName, options as FindOptions<Entity, Hint>, 'read');

      const cacheKey = em.cacheKey(entityName, options, 'em.count', where);
      cached = await em.tryCache(entityName, options.cache, cacheKey);

      if (cached?.data !== undefined) {
        return cached.data as number;
      }

      internal = em.startCompilation(lookup, options);
    }

    // a dry run only compiles the query, so it must not open the implicit session context transaction
    const count = (options as Dictionary)._compile
      ? await em.driver.count(entityName, where, { em, ...options })
      : await em.withSessionContext(options.ctx ?? em.#transactionContext, ctx =>
          em.driver.count(entityName, where, { em, ...options, ...internal, ctx }),
        );

    if (lookup?.recording) {
      await em.finishCompilation('count', entityName, lookup);
    }
    await em.storeCache(options.cache, cached!, () => +count);

    return +count;
  }

  /**
   * Counts entities grouped by one or more properties. Returns a dictionary keyed by the grouped
   * field value(s), with counts as values. For composite `groupBy`, keys are joined with `~~~`.
   *
   * SQL drivers issue a single `GROUP BY` query; MongoDB uses an aggregation pipeline.
   *
   * @example
   * ```ts
   * // Count books per author
   * const counts = await em.countBy(Book, 'author');
   * // { '1': 2, '2': 1, '3': 3 }
   *
   * // Count with a filter
   * const counts = await em.countBy(Book, 'author', { where: { active: true } });
   *
   * // Composite groupBy — keys joined with ~~~
   * const counts = await em.countBy(Order, ['status', 'country']);
   * // { 'pending~~~US': 5, 'shipped~~~DE': 3 }
   * ```
   */
  async countBy<Entity extends object>(
    entityName: EntityName<Entity>,
    groupBy: EntityKey<Entity> | readonly EntityKey<Entity>[],
    options?: CountByOptions<Entity>,
  ): Promise<Dictionary<number>> {
    throw new Error(`${this.constructor.name}.countBy() is not supported by the current driver`);
  }

  /**
   * Tells the EntityManager to make an instance managed and persistent.
   * The entity will be entered into the database at or before transaction commit or as a result of the flush operation.
   */
  persist<Entity extends object>(entity: Entity | Reference<Entity> | Iterable<Entity | Reference<Entity>>): this {
    const em = this.getContext();

    if (Utils.isEntity(entity)) {
      // do not cascade just yet, cascading of entities in persist stack is done when flushing
      em.#unitOfWork.persist(entity, undefined, { cascade: false });
      return em;
    }

    const entities = Utils.asArray(entity);

    for (const ent of entities) {
      if (!Utils.isEntity(ent, true)) {
        /* v8 ignore next */
        const meta = typeof ent === 'object' ? em.metadata.find((ent as Dictionary).constructor) : undefined;
        throw ValidationError.notDiscoveredEntity(ent, meta);
      }

      // do not cascade just yet, cascading of entities in persist stack is done when flushing
      em.#unitOfWork.persist(Reference.unwrapReference(ent), undefined, { cascade: false });
    }

    return this;
  }

  /**
   * Marks entity for removal.
   * A removed entity will be removed from the database at or before transaction commit or as a result of the flush operation.
   *
   * To remove entities by condition, use `em.nativeDelete()`.
   */
  remove<Entity extends object>(entity: Entity | Reference<Entity> | Iterable<Entity | Reference<Entity>>): this {
    const em = this.getContext();

    if (Utils.isEntity<Entity>(entity)) {
      // do not cascade just yet, cascading of entities in persist stack is done when flushing
      em.#unitOfWork.remove(entity, undefined, { cascade: false });
      return em;
    }

    const entities = Utils.asArray(entity, true);

    em.#unitOfWork.batchRemovals(() => {
      for (const ent of entities) {
        if (!Utils.isEntity(ent, true)) {
          throw new Error(
            `You need to pass entity instance or reference to 'em.remove()'. To remove entities by condition, use 'em.nativeDelete()'.`,
          );
        }

        // do not cascade just yet, cascading of entities in remove stack is done when flushing
        em.#unitOfWork.remove(Reference.unwrapReference(ent), undefined, { cascade: false });
      }
    });

    return em;
  }

  /**
   * Flushes all changes to objects that have been queued up to now to the database.
   * This effectively synchronizes the in-memory state of managed objects with the database.
   */
  async flush(): Promise<void> {
    await this.getUnitOfWork().commit();
  }

  /**
   * @internal
   */
  async tryFlush<Entity extends object>(
    entityName: EntityName<Entity>,
    options: { flushMode?: FlushMode | AnyString },
  ): Promise<void> {
    const em = this.getContext();
    const flushMode = options.flushMode ?? em.#flushMode ?? em.config.get('flushMode');
    const meta = em.metadata.get(entityName);

    if (flushMode === FlushMode.COMMIT) {
      return;
    }

    if (flushMode === FlushMode.ALWAYS || em.getUnitOfWork().shouldAutoFlush(meta)) {
      await em.flush();
    }
  }

  /**
   * Clears the EntityManager. All entities that are currently managed by this EntityManager become detached.
   */
  clear(): void {
    this.getContext().#unitOfWork.clear();
  }

  /**
   * Checks whether given property can be populated on the entity.
   */
  canPopulate<Entity extends object>(entityName: EntityName<Entity>, property: string): boolean {
    // eslint-disable-next-line prefer-const
    let [p, ...parts] = property.split('.');
    const meta = this.metadata.find(entityName);

    if (!meta) {
      return true;
    }

    if (p.includes(':')) {
      p = p.split(':', 2)[0];
    }

    // For TPT inheritance, check the entity's own properties, not just the root's
    // For STI, meta.properties includes all properties anyway
    // use an own-property check so inherited `Object.prototype` members (e.g. `__proto__`, `constructor`) are not treated as populatable
    const ret = Object.hasOwn(meta.properties, p);

    if (ret && parts.length > 0) {
      return this.canPopulate(meta.properties[p as EntityKey<Entity>].targetMeta!.class, parts.join('.'));
    }

    return ret;
  }

  /**
   * Loads specified relations in batch. This will execute one query for each relation, that will populate it on all the specified entities.
   */
  async populate<
    Entity extends object,
    Naked extends FromEntityType<UnboxArray<Entity>> = FromEntityType<UnboxArray<Entity>>,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
  >(
    entities: Entity,
    populate: readonly AutoPath<Naked, Hint, PopulatePath.ALL>[] | false,
    options: EntityLoaderOptions<Naked, Fields, Excludes> = {},
  ): Promise<
    Entity extends object[]
      ? MergeLoaded<ArrayElement<Entity>, Naked, Hint, Fields, Excludes>[]
      : MergeLoaded<Entity, Naked, Hint, Fields, Excludes>
  > {
    const arr = Utils.asArray(entities);

    if (arr.length === 0) {
      return entities as any;
    }

    const em = this.getContext();
    options = em.prepareOptions(options);
    const entityName = arr[0].constructor;
    const preparedPopulate = await em.preparePopulate<Entity>(
      entityName,
      { populate: populate as any, filters: options.filters, populateHints: options.populateHints },
      options.validate,
    );
    await em.#entityLoader.populate(entityName, arr, preparedPopulate, options as any);

    return entities as any;
  }

  /**
   * Returns new EntityManager instance with its own identity map
   */
  fork(options: ForkOptions = {}): this {
    const em = options.disableContextResolution ? this : this.getContext(false);
    options = { ...options };
    options.clear ??= true;
    options.useContext ??= false;
    options.freshEventManager ??= false;
    options.cloneEventManager ??= false;

    const eventManager = options.freshEventManager
      ? new EventManager(em.config.get('subscribers'))
      : options.cloneEventManager
        ? em.eventManager.clone()
        : em.eventManager;

    // forking from global EM is fine; toggled directly as `config.set()` also re-syncs env/logger state (hot path)
    const configOptions = em.config.getAll();
    const allowGlobalContext = configOptions.allowGlobalContext;
    configOptions.allowGlobalContext = true;
    const fork = new (em.constructor as typeof EntityManager)(
      em.config,
      em.driver,
      em.metadata,
      options.useContext,
      eventManager,
    );
    fork.setFlushMode(options.flushMode ?? em.#flushMode);
    fork.#disableTransactions =
      options.disableTransactions ?? this.#disableTransactions ?? this.config.get('disableTransactions');
    configOptions.allowGlobalContext = allowGlobalContext;

    if (options.keepTransactionContext) {
      fork.#transactionContext = em.#transactionContext;
    }

    fork.#filters = { ...em.#filters };
    fork.#filtersKey = em.#filtersKey;
    fork.#compilation = em.#compilation;
    fork.#filterParams = Utils.hasObjectKeys(em.#filterParams) ? Utils.copy(em.#filterParams) : {};

    if (options.session) {
      // the fork's session replaces the parent context, but the copied `rls` filter params must stay consistent with
      // it — re-stage their variables underneath the explicit `session.variables`, which win on any conflict
      const variables: Dictionary<string | number | boolean | Date> = {};

      for (const name of Object.keys(fork.#filterParams)) {
        Object.assign(
          variables,
          computeRlsFilterVariables(findRlsFilterDefs(fork.metadata, name), fork.#filterParams[name]),
        );
      }

      fork.mergeSessionContext({ ...options.session, variables: { ...variables, ...options.session.variables } });
    } else if (em.#sessionContext) {
      fork.#sessionContext = Utils.copy(em.#sessionContext);
    }

    fork.loggerContext =
      em.loggerContext || options.loggerContext ? Utils.merge({}, em.loggerContext, options.loggerContext) : {};
    fork.#schema = options.schema ?? em.#schema;
    fork.signal = options.signal ?? em.signal;
    fork.inflightQueryAbortStrategy = options.inflightQueryAbortStrategy ?? em.inflightQueryAbortStrategy;

    if (!options.clear) {
      for (const entity of em.#unitOfWork.getIdentityMap()) {
        fork.#unitOfWork.register(entity);
      }

      for (const entity of em.#unitOfWork.getPersistStack()) {
        fork.#unitOfWork.persist(entity);
      }

      for (const entity of em.#unitOfWork.getOrphanRemoveStack()) {
        fork.#unitOfWork.getOrphanRemoveStack().add(entity);
      }
    }

    return fork as this;
  }

  /**
   * Gets the UnitOfWork used by the EntityManager to coordinate operations.
   */
  getUnitOfWork(useContext = true): UnitOfWork {
    if (!useContext) {
      return this.#unitOfWork;
    }

    return this.getContext().#unitOfWork;
  }

  /**
   * Gets the EntityFactory used by the EntityManager.
   */
  getEntityFactory(): EntityFactory {
    return this.getContext().#entityFactory;
  }

  /**
   * @internal use `em.populate()` as the user facing API, this is exposed only for internal usage
   */
  getEntityLoader(): EntityLoader {
    return this.getContext().#entityLoader;
  }

  /**
   * Gets the Hydrator used by the EntityManager.
   */
  getHydrator(): IHydrator {
    return this.config.getHydrator(this.getMetadata());
  }

  /**
   * Gets the EntityManager based on current transaction/request context.
   * @internal
   */
  getContext(validate = true): this {
    if (!this.#useContext) {
      return this;
    }

    let em = TransactionContext.getEntityManager(this.name) as this; // prefer the tx context

    if (em) {
      return em;
    }

    // no explicit tx started
    em = (this.config.get('context')(this.name) as this) ?? this;

    if (validate && !this.config.get('allowGlobalContext') && em.global) {
      throw ValidationError.cannotUseGlobalContext();
    }

    return em;
  }

  /** Gets the EventManager instance used by this EntityManager. */
  getEventManager(): EventManager {
    return this.eventManager;
  }

  /**
   * Checks whether this EntityManager is currently operating inside a database transaction.
   */
  isInTransaction(): boolean {
    return !!this.getContext(false).#transactionContext;
  }

  /**
   * Checks whether transactions are disabled for this EntityManager.
   * @internal
   */
  isTransactionDisabled(): boolean {
    return !!this.getContext(false).#disableTransactions;
  }

  /**
   * Gets the transaction context (driver dependent object used to make sure queries are executed on same connection).
   */
  getTransactionContext<T extends Transaction = Transaction>(): T | undefined {
    return this.getContext(false).#transactionContext as T;
  }

  /**
   * Returns the cancellation defaults configured on this EntityManager (via `em.fork({ signal })`
   * or inherited from a transactional fork). Returns `undefined` when no signal is set.
   *
   * @internal — exposed for subclass drivers and `UnitOfWork`; not part of the public API.
   */
  protected getAbortOptions(): AbortQueryOptions | undefined {
    const em = this.getContext(false);
    if (em.signal == null && em.inflightQueryAbortStrategy == null) {
      return undefined;
    }
    return {
      signal: em.signal,
      inflightQueryAbortStrategy: em.inflightQueryAbortStrategy,
    };
  }

  /**
   * Sets the transaction context.
   */
  setTransactionContext(ctx?: Transaction): void {
    if (!ctx) {
      this.resetTransactionContext();
    } else {
      this.getContext(false).#transactionContext = ctx;
    }
  }

  /**
   * Resets the transaction context.
   */
  resetTransactionContext(): void {
    this.getContext(false).#transactionContext = undefined;
  }

  /**
   * Gets the `MetadataStorage`.
   */
  getMetadata(): MetadataStorage;

  /**
   * Gets the `EntityMetadata` instance when provided with the `entityName` parameter.
   */
  getMetadata<Entity extends object>(entityName: EntityName<Entity>): EntityMetadata<Entity>;

  /**
   * Gets the `MetadataStorage` (without parameters) or `EntityMetadata` instance when provided with the `entityName` parameter.
   */
  getMetadata<Entity extends object>(entityName?: EntityName<Entity>): EntityMetadata<Entity> | MetadataStorage {
    if (entityName) {
      return this.metadata.get(entityName);
    }

    return this.metadata;
  }

  /**
   * Gets the EntityComparator.
   */
  getComparator(): EntityComparator {
    return this.#comparator;
  }

  private checkLockRequirements(mode: LockMode | undefined, meta: EntityMetadata): void {
    if (!mode) {
      return;
    }

    if (mode === LockMode.OPTIMISTIC && !meta.versionProperty) {
      throw OptimisticLockError.notVersioned(meta);
    }

    if ([LockMode.PESSIMISTIC_READ, LockMode.PESSIMISTIC_WRITE].includes(mode) && !this.isInTransaction()) {
      throw ValidationError.transactionRequired();
    }
  }

  private validateIndexUsage<Entity extends object>(
    meta: EntityMetadata<Entity>,
    where: FilterQuery<Entity> | Dictionary,
    options: { using?: string | string[]; orderBy?: any },
  ): void {
    if (!options.using) {
      return;
    }

    const indexNames = Utils.asArray(options.using);
    const allIndexes = [...meta.indexes, ...meta.uniques];

    const indexMap = new Map<string, string[]>();

    for (const idx of allIndexes) {
      if (idx.name) {
        indexMap.set(idx.name, Utils.asArray(idx.properties ?? []) as string[]);
      }
    }

    for (const prop of meta.props) {
      if (typeof prop.index === 'string') {
        indexMap.set(prop.index, [prop.name]);
      }

      if (typeof prop.unique === 'string') {
        indexMap.set(prop.unique, [prop.name]);
      }
    }

    const allowedProps = new Set<string>();

    for (const name of indexNames) {
      const props = indexMap.get(name);

      if (!props) {
        const available = [...indexMap.keys()];
        throw new Error(
          `Index '${name}' not found on entity '${meta.className}'. ` +
            (available.length > 0 ? `Available indexes: ${available.join(', ')}` : 'No named indexes defined.'),
        );
      }

      for (const prop of props) {
        allowedProps.add(prop);
      }
    }

    this.validateWhereKeysForIndex(where, allowedProps, indexNames);

    if (options.orderBy) {
      const orderMaps = Array.isArray(options.orderBy) ? options.orderBy : [options.orderBy];

      for (const orderMap of orderMaps) {
        for (const key of Object.keys(orderMap)) {
          if (!allowedProps.has(key)) {
            throw new Error(
              `Property '${key}' in orderBy is not covered by index '${indexNames.join("', '")}'. ` +
                `Allowed properties: ${[...allowedProps].join(', ')}`,
            );
          }
        }
      }
    }
  }

  private validateWhereKeysForIndex(where: any, allowedProps: Set<string>, indexNames: string[]): void {
    if (typeof where !== 'object' || where === null) {
      return;
    }

    if (Array.isArray(where)) {
      for (const item of where) {
        this.validateWhereKeysForIndex(item, allowedProps, indexNames);
      }

      return;
    }

    for (const key of Object.keys(where)) {
      if (key === '$and' || key === '$or') {
        for (const item of Utils.asArray(where[key])) {
          this.validateWhereKeysForIndex(item, allowedProps, indexNames);
        }
      } else if (key === '$not') {
        this.validateWhereKeysForIndex(where[key], allowedProps, indexNames);
      } else if (key.startsWith('$')) {
        continue;
      } else if (!allowedProps.has(key)) {
        throw new Error(
          `Property '${key}' in where clause is not covered by index '${indexNames.join("', '")}'. ` +
            `Allowed properties: ${[...allowedProps].join(', ')}`,
        );
      }
    }
  }

  private async lockAndPopulate<
    T extends object,
    P extends string = never,
    F extends string = never,
    E extends string = never,
  >(
    meta: EntityMetadata<T>,
    entity: T,
    where: FilterQuery<T>,
    options: FindOneOptions<T, P, F, E>,
  ): Promise<Loaded<T, P, F, E>> {
    if (!meta.virtual && options.lockMode === LockMode.OPTIMISTIC) {
      await this.lock(entity, options.lockMode, {
        lockVersion: options.lockVersion,
        lockTableAliases: options.lockTableAliases,
      });
    }

    const preparedPopulate = await this.preparePopulate<T>(meta.class, options);
    await this.#entityLoader.populate(meta.class, [entity], preparedPopulate, {
      ...(options as Dictionary),
      ...this.getPopulateWhere<T>(where as ObjectQuery<T>, options),
      orderBy: options.populateOrderBy ?? options.orderBy,
      ignoreLazyScalarProperties: true,
      lookup: false,
    });

    return entity as Loaded<T, P, F, E>;
  }

  private buildFields<T extends object, P extends string>(fields: readonly EntityField<T, P>[]): string[] {
    return fields.reduce((ret, f) => {
      if (Utils.isPlainObject(f)) {
        Utils.keys(f).forEach(ff =>
          ret.push(...this.buildFields(f[ff]).map(field => `${ff as string}.${field}` as never)),
        );
      } else {
        ret.push(f as never);
      }

      return ret;
    }, [] as string[]);
  }

  /** @internal */
  async preparePopulate<Entity extends object>(
    entityName: EntityName<Entity>,
    options: Pick<
      FindOptions<Entity, any, any, any>,
      'populate' | 'strategy' | 'fields' | 'flags' | 'filters' | 'exclude' | 'populateHints'
    >,
    validate = true,
  ): Promise<PopulateOptions<Entity>[]> {
    if (options.populate === false) {
      return [];
    }

    const meta = this.metadata.find(entityName)!;

    // infer populate hints from `fields` when present; merge with explicit `populate` if both are set.
    // `populateArray` is only kept when the entries are user-provided strings — when this method runs a
    // second time (e.g. from `lockAndPopulate`) the populate is already normalized and merging would be a no-op.
    const fields = options.fields ? this.buildFields(options.fields) : undefined;
    const populateArray =
      Array.isArray(options.populate) && options.populate.every(p => typeof p === 'string')
        ? (options.populate as string[])
        : undefined;
    const hasNestedFields = fields?.some(f => f.includes('.')) ?? false;
    const shouldInfer = fields !== undefined && options.populate === undefined;
    const shouldMerge =
      fields !== undefined && populateArray !== undefined && populateArray.length > 0 && hasNestedFields;

    if (shouldInfer || shouldMerge) {
      // we need to prune the `populate` hint from to-one relations, as partially loading them does not require their population, we want just the FK
      const pruneToOneRelations = (meta: EntityMetadata, fields: string[]): string[] => {
        const ret: string[] = [];

        for (let field of fields) {
          if (field === PopulatePath.ALL || field.startsWith(`${PopulatePath.ALL}.`)) {
            ret.push(
              ...meta.props
                .filter(prop => prop.lazy || [ReferenceKind.SCALAR, ReferenceKind.EMBEDDED].includes(prop.kind))
                .map(prop => prop.name),
            );
            continue;
          }

          field = field.split(':')[0];

          if (
            !field.includes('.') &&
            ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(meta.properties[field].kind)
          ) {
            ret.push(field);
            continue;
          }

          const parts = field.split('.');
          const key = parts.shift()!;

          if (parts.length === 0) {
            continue;
          }

          const prop = meta.properties[key];

          if (!prop.targetMeta) {
            ret.push(key);
            continue;
          }

          const inner = pruneToOneRelations(prop.targetMeta, [parts.join('.')]);

          if (inner.length > 0) {
            ret.push(...inner.map(c => `${key}.${c}`));
          }
        }

        return Utils.unique(ret);
      };

      const fromFields = pruneToOneRelations(meta, fields!);

      if (shouldInfer) {
        options.populate = fromFields as any;
      } else {
        // with an explicit populate, only nested paths (e.g. `item.id`) need to be merged in — they
        // require a JOIN to access sub-fields, whereas bare names are already handled by the driver.
        // skip paths already in user's `populate` (regardless of `:ref` modifier) to avoid producing
        // both a `:ref` and a non-`:ref` entry for the same relation
        const existing = new Set(populateArray!.map(p => p.split(':')[0]));
        const extras = fromFields.filter(f => f.includes('.') && !existing.has(f));
        options.populate = [...populateArray!, ...extras] as any;
      }
    }

    if (!options.populate) {
      const populate = this.#entityLoader.normalizePopulate<Entity>(
        entityName,
        [],
        options.strategy as LoadStrategy,
        true,
        options.exclude as string[],
      );
      await this.autoJoinRefsForFilters(meta, { ...options, populate });

      return populate;
    }

    if (typeof options.populate !== 'boolean') {
      options.populate = Utils.asArray(options.populate)
        .map(field => {
          /* v8 ignore next */
          if (typeof field === 'boolean' || field === PopulatePath.ALL) {
            return [{ field: meta.primaryKeys[0], strategy: options.strategy, all: !!field }]; //
          }

          // will be handled in QueryBuilder when processing the where condition via CriteriaNode
          if (field === PopulatePath.INFER) {
            options.flags = [...(options.flags ?? []), QueryFlag.INFER_POPULATE];

            return [];
          }

          if (typeof field === 'string') {
            return [{ field, strategy: options.strategy }];
          }

          return [field];
        })
        .flat() as any;
    }

    const populate: PopulateOptions<Entity>[] = this.#entityLoader.normalizePopulate<Entity>(
      entityName,
      options.populate as true,
      options.strategy as LoadStrategy,
      true,
      options.exclude as string[],
    );
    const invalid = populate.find(({ field }) => !this.canPopulate(entityName, field));

    if (validate && invalid) {
      throw ValidationError.invalidPropertyName(entityName, invalid.field);
    }

    await this.autoJoinRefsForFilters(meta, { ...options, populate });

    for (const field of populate) {
      // force select-in strategy when populating all relations as otherwise we could cause infinite loops when self-referencing
      const all = field.all ?? (Array.isArray(options.populate) && options.populate.includes('*'));
      field.strategy = all ? LoadStrategy.SELECT_IN : ((options.strategy ?? field.strategy) as LoadStrategy);
    }

    if (options.populateHints) {
      applyPopulateHints(populate, options.populateHints as Record<string, PopulateHintOptions>);
      this.forceSelectInForLimitedPopulate(populate);
    }

    return populate;
  }

  /** Force SELECT_IN strategy on populate entries with `limit`, since JOINED cannot do per-parent limiting. */
  private forceSelectInForLimitedPopulate(populate: PopulateOptions<any>[]): void {
    for (const entry of populate) {
      if (entry.limit != null) {
        entry.strategy = LoadStrategy.SELECT_IN;
      }

      if (entry.children?.length) {
        this.forceSelectInForLimitedPopulate(entry.children);
      }
    }
  }

  /**
   * when the entity is found in identity map, we check if it was partially loaded or we are trying to populate
   * some additional lazy properties, if so, we reload and merge the data from database
   */
  protected shouldRefresh<
    T extends object,
    P extends string = never,
    F extends string = never,
    E extends string = never,
  >(meta: EntityMetadata<T>, entity: T, options: FindOneOptions<T, P, F, E>): boolean {
    if (!helper(entity).__initialized || options.refresh) {
      return true;
    }

    let autoRefresh: boolean;

    if (options.fields) {
      // inline embeddables track only their leaf properties as loaded, not the parent
      const isLoaded = (prop: EntityProperty): boolean =>
        helper(entity).__loadedProperties.has(prop.name) ||
        (prop.kind === ReferenceKind.EMBEDDED && !prop.object && Object.values(prop.embeddedProps).every(isLoaded));
      autoRefresh = options.fields.some(field => {
        const [first, ...rest] = (field as string).split('.');
        let prop: EntityProperty | undefined = meta.properties[first as EntityKey<T>];

        for (const part of rest) {
          prop = prop?.kind === ReferenceKind.EMBEDDED && !prop.object ? prop.embeddedProps[part] : undefined;
        }

        return !prop || !isLoaded(prop);
      });
    } else {
      autoRefresh = meta.comparableProps.some(prop => {
        const inlineEmbedded = prop.kind === ReferenceKind.EMBEDDED && !prop.object;
        return !inlineEmbedded && !prop.lazy && !helper(entity).__loadedProperties.has(prop.name);
      });
    }

    if (autoRefresh || options.filters) {
      return true;
    }

    if (Array.isArray(options.populate)) {
      return options.populate.some(field => !helper(entity).__loadedProperties.has(field as string));
    }

    return !!options.populate;
  }

  protected prepareOptions<
    Options extends (
      | FindOptions<any, any, any, any>
      | FindOneOptions<any, any, any, any>
      | CountOptions<any, any>
      | CountByOptions<any>
    ) &
      AbortQueryOptions,
  >(options: Options): Options {
    if (!Utils.isEmpty((options as FindOptions<any>).fields) && !Utils.isEmpty((options as FindOptions<any>).exclude)) {
      throw new ValidationError(`Cannot combine 'fields' and 'exclude' option.`);
    }

    // the options object belongs to the caller, everything below works on our own copy
    const opts = { ...options };
    opts.schema ??= this.#schema;
    opts.signal ??= this.signal;
    opts.inflightQueryAbortStrategy ??= this.inflightQueryAbortStrategy;
    opts.logging = opts.loggerContext = Utils.merge(
      { id: this.id },
      this.loggerContext,
      opts.loggerContext,
      opts.logging,
    );

    for (const key of ['limit', 'offset', 'first', 'last'] as const) {
      if (typeof (opts as Dictionary)[key] === 'string') {
        (opts as Dictionary)[key] = validatePaginationValue((opts as Dictionary)[key], key);
      }
    }

    return opts;
  }

  /** Looks up the compiled query for this call. The result carries `params` on a cache hit. */
  private lookupCompiledQuery(
    caller: EntityManager,
    kind: CompiledQueryKind,
    meta: EntityMetadata,
    where: unknown,
    options: Dictionary,
  ): CompiledQueryLookup | undefined {
    const cache = this.config.getCompiledQueryCache();

    // a dry run only compiles the query on a throwaway fork
    if (!cache || options._compile || meta.virtual) {
      return undefined;
    }

    const filters = (this.#filtersKey ??= CompiledQueryCache.filtersKey(this.#filters));

    // the joined filters are resolved on the caller, a compiled query only knows the filters of the context
    if (caller !== this && (caller.#filtersKey ??= CompiledQueryCache.filtersKey(caller.#filters)) !== filters) {
      return undefined;
    }

    const leaves: unknown[] = [];
    const entry = cache.lookup(kind, meta, where, options, filters, leaves);

    if (!entry) {
      return undefined;
    }

    where = cache.pad(where);
    const query = entry.query;
    const base = leaves.length;

    if (!query) {
      return { entry, leaves, base, where, prepared: { ...options } };
    }

    const lookup: CompiledQueryLookup = { entry, leaves, base, where, prepared: options, query, verify: cache.verify };

    if (!query.filterCalls) {
      lookup.params = query.bind(leaves, this.getPlatform());
    }

    return lookup;
  }

  private getFilterArgs(options: FilterOptions | undefined, name: string): Dictionary | undefined {
    const args = (options as Dictionary | undefined)?.[name];

    return Utils.isPlainObject(args) ? args : this.getContext().#filterParams[name];
  }

  /** Records a filter callback invoked by a dry run, so it can be invoked again when the compiled query is used. */
  private recordFilterCall(
    compilation: QueryCompilation,
    filter: FilterDef,
    cond: Dictionary,
    args: Dictionary | undefined,
    type: 'read' | 'update' | 'delete',
    entity: string,
  ): Dictionary {
    const leaves: unknown[] = [];
    const shape = CompiledQueryCache.filterKey(cond, leaves);

    // callbacks reading the EntityManager or the options, and arguments overridden on a relation, cannot be repeated
    if (
      shape === undefined ||
      (filter.cond as Function).length > 2 ||
      args !== this.getFilterArgs(compilation.filters as FilterOptions, filter.name)
    ) {
      compilation.dynamic = true;
      return cond;
    }

    (compilation.filterCalls ??= []).push({ filter, entity, type, shape });
    (compilation.filterLeaves ??= []).push(...leaves);

    return compilation.recording ? (compilation.recording.substituteFilter(cond, leaves) as Dictionary) : cond;
  }

  /** Invokes the filter callbacks of a compiled query and binds its parameters when they return the same shapes. */
  private async replayFilterCalls(lookup: CompiledQueryLookup, options: Dictionary): Promise<void> {
    const { leaves, query } = lookup;
    const conds: ReplayedFilterCond[] = [];

    for (const call of query!.filterCalls!) {
      const cond = call.filter.cond as Function;
      const args = this.getFilterArgs(options.filters, call.filter.name);

      // the regular path reports the missing arguments
      if (!args && cond.length > 0 && call.filter.args !== false) {
        return;
      }

      const ret = await cond(args, call.type, this, options, call.entity);

      if (CompiledQueryCache.filterKey(ret, leaves) !== call.shape) {
        return;
      }

      conds.push({ call, cond: ret });
    }

    lookup.params = query!.bind(leaves, this.getPlatform());
    lookup.filterConds = conds;
  }

  /** Compiles the query the regular way and compares it with the one served from the cache. */
  private async verifyCompiledQuery(
    kind: CompiledQueryKind,
    entityName: EntityName,
    lookup: CompiledQueryLookup,
  ): Promise<void> {
    const dry = await this.compileDry(kind, entityName, lookup.where, lookup.prepared);
    const query = lookup.query!;
    // the callbacks can return other values every time, so the parameters are compared for the ones of the dry run
    const leaves = [...lookup.leaves.slice(0, lookup.base), ...(dry.filterLeaves ?? [])];
    const params = query.bind(leaves, this.getPlatform());

    if (dry.sql !== query.sql || !Utils.equals(dry.params, params)) {
      const dump = (params?: readonly unknown[]) => inspect(params);
      throw new ValidationError(
        `Compiled query cache mismatch in ${kind}(${Utils.className(entityName)}): expected '${dry.sql}' with ${dump(dry.params)}, got '${query.sql}' with ${dump(params)}`,
      );
    }
  }

  /** Replaces the option processing with the outcome stored in the compiled query. */
  private useCompiledQuery<Options extends Dictionary>(lookup: CompiledQueryLookup, options: Options): Options {
    const query = lookup.query!;
    const ret: Dictionary = { ...options, ...query.overrides };

    if (query.populate) {
      ret.populate = clonePopulate(query.populate);
    }

    return ret as Options;
  }

  /**
   * Starts recording the query when its shape was seen before, and captures the processed options.
   * Returns the internal options for the driver call only, so they do not leak to the queries of the loader.
   */
  private startCompilation(lookup: CompiledQueryLookup | undefined, options: Dictionary): Dictionary | undefined {
    const entry = lookup?.entry;

    // a recording that never finished (e.g. the query failed) is retried after a while
    if (!entry || lookup.query || entry.seen < 2 || (entry.pending && entry.seen - entry.pending < 64)) {
      return undefined;
    }

    entry.pending = entry.seen;
    lookup.recording = new CompiledQueryRecording(lookup.leaves, lookup.where, lookup.prepared);
    captureOptions(lookup.recording.compilation, options);

    return { _compile: lookup.recording.compilation };
  }

  /** Compiles the recorded query again with placeholder values to learn where its parameters come from. */
  private async finishCompilation(
    kind: CompiledQueryKind,
    entityName: EntityName,
    lookup: CompiledQueryLookup,
  ): Promise<void> {
    const entry = lookup.entry;
    const recording = lookup.recording!;
    entry.pending = undefined;

    // only one recording at a time can observe the custom type conversions, retry on the next call
    if (CompiledQueryCache.recording) {
      return;
    }

    CompiledQueryCache.recording = recording;

    try {
      const dry = await this.compileDry(kind, entityName, recording.where, recording.options, recording).finally(
        () => (CompiledQueryCache.recording = undefined),
      );
      // the values the callbacks returned for the real query are not known, so compile it once more to learn them
      const reference = dry.filterCalls
        ? await this.compileDry(kind, entityName, lookup.where, lookup.prepared)
        : undefined;
      entry.query = recording.build(dry, this.getPlatform(), reference);
    } catch {
      // the query cannot be built with placeholder values
    }

    entry.bypass = !entry.query;
  }

  private async compileDry(
    kind: CompiledQueryKind,
    entityName: EntityName,
    where: unknown,
    options: Dictionary,
    recording?: CompiledQueryRecording,
  ): Promise<QueryCompilation> {
    const compilation: QueryCompilation = { dry: true, filters: options.filters, recording };
    const fork = this.fork();
    fork.#compilation = compilation;
    const opts = { ...options, ctx: undefined, _compile: compilation };

    if (kind === 'find') {
      await fork.find(entityName, where as FilterQuery<object>, opts);
    } else if (kind === 'findOne') {
      await fork.findOne(entityName, where as FilterQuery<object>, opts);
    } else {
      await fork.count(entityName, where as FilterQuery<object>, opts);
    }

    return compilation;
  }

  /**
   * @internal
   */
  cacheKey<T extends object>(
    entityName: EntityName<T>,
    options: FindOptions<T, any, any, any> | FindOneOptions<T, any, any, any> | CountOptions<T, any>,
    method: string,
    where: FilterQuery<T>,
  ): unknown[] {
    const { ...opts } = options;

    // ignore some irrelevant options, e.g. logger context can contain dynamic data for the same query
    for (const k of [
      'ctx',
      'strategy',
      'flushMode',
      'logging',
      'loggerContext',
      'signal',
      'inflightQueryAbortStrategy',
    ]) {
      delete opts[k as keyof typeof opts];
    }

    // the table name (plus discriminator value for STI) is stable across builds and processes,
    // unlike class names, which minifiers can mangle to the same short name for two entities
    const meta = this.metadata.find(entityName);
    const entityKey = meta?.tableName
      ? [meta.schema, meta.tableName, meta.discriminatorValue]
      : Utils.className(entityName);
    const key: unknown[] = [entityKey, method, opts, where];

    // filters of the root entity are part of `where`, but those of its relations are applied later, populated or not
    const filterParams = this.getContext(false).#filterParams;

    if (options.filters !== false && Utils.hasObjectKeys(filterParams)) {
      key.push({ filterParams });
    }

    const filters = Object.values(this.getContext(false).#filters);

    if (options.filters !== false && filters.length > 0) {
      key.push({
        filters: filters.map(filter => ({
          ...filter,
          entity: Utils.asArray(filter.entity).map(entity => Utils.className(entity)),
          // values captured by a callback are not visible here, only `args` are, and those come from the filter params
          cond:
            filter.cond instanceof Function && (filter.cond.length === 0 || filter.args === false)
              ? getFunctionId(filter.cond)
              : filter.cond,
        })),
      });
    }

    // session context (row level security) scopes cached rows per tenant/role, avoiding cross-context serves
    const sessionContext = this.getContext(false).#sessionContext;

    if (sessionContext) {
      key.push(sessionContext);
    }

    return key;
  }

  /**
   * @internal
   */
  async tryCache<T extends object, R>(
    entityName: EntityName<T>,
    config: boolean | number | [string, number] | undefined,
    key: unknown,
    refresh?: boolean,
    merge?: boolean,
    schema?: string,
  ): Promise<{ data?: R | null; key: string } | undefined> {
    config ??= this.config.get('resultCache').global;

    if (!config) {
      return undefined;
    }

    const em = this.getContext();
    // a named cache key (`config[0]`) discards the computed `key`, which already carries the session context — so
    // scope it here too, otherwise a fork's rows would be served to another session context under the same name
    const cacheKey = Array.isArray(config) ? scopeCacheKey(config[0], em.#sessionContext) : stringifyCacheKey(key);
    const cached = await em.#resultCache.get(cacheKey);

    if (!cached) {
      return { key: cacheKey, data: cached };
    }

    let data: R;
    const createOptions = {
      merge: true,
      convertCustomTypes: false,
      refresh,
      schema,
      recomputeSnapshot: true,
    };

    if (Array.isArray(cached) && merge) {
      data = cached.map(item => em.#entityFactory.create<T>(entityName, item, createOptions)) as unknown as R;
    } else if (Utils.isObject<EntityData<T>>(cached) && merge) {
      data = em.#entityFactory.create<T>(entityName, cached, createOptions) as unknown as R;
    } else {
      data = cached;
    }

    await em.#unitOfWork.dispatchOnLoadEvent();

    return { key: cacheKey, data };
  }

  /**
   * @internal
   */
  async storeCache<T>(
    config: boolean | number | [string, number] | undefined,
    key: { key: string },
    data: T | (() => T),
  ) {
    config ??= this.config.get('resultCache').global;

    if (config) {
      const em = this.getContext();
      const expiration = Array.isArray(config) ? config[1] : typeof config === 'number' ? config : undefined;
      await em.#resultCache.set(key.key, data instanceof Function ? data() : data, '', expiration);
    }
  }

  /**
   * Clears result cache for given cache key. If we want to be able to call this method,
   * we need to set the cache key explicitly when storing the cache.
   *
   * ```ts
   * // set the cache key to 'book-cache-key', with expiration of 60s
   * const res = await em.find(Book, { ... }, { cache: ['book-cache-key', 60_000] });
   *
   * // clear the cache key by name
   * await em.clearCache('book-cache-key');
   * ```
   */
  async clearCache(cacheKey: string) {
    const em = this.getContext();
    await em.#resultCache.remove(cacheKey);

    // named keys are scoped by the session context (see `tryCache`), so clear this context's variant too
    if (em.#sessionContext) {
      await em.#resultCache.remove(scopeCacheKey(cacheKey, em.#sessionContext));
    }
  }

  /**
   * Returns the default schema of this EntityManager. Respects the context, so global EM will give you the contextual schema
   * if executed inside request context handler.
   */
  get schema(): string | undefined {
    return this.getContext(false).#schema;
  }

  /**
   * Sets the default schema of this EntityManager. Respects the context, so global EM will set the contextual schema
   * if executed inside request context handler.
   */
  set schema(schema: string | null | undefined) {
    this.getContext(false).#schema = schema ?? undefined;
  }

  /** @internal */
  async getDataLoader(type: 'ref' | '1:m' | 'm:n' | 'count'): Promise<any> {
    const em = this.getContext();

    if (em.#loaders[type]) {
      return em.#loaders[type];
    }

    const { DataloaderUtils } = await import('@mikro-orm/core/dataloader');
    const DataLoader = await DataloaderUtils.getDataLoader();

    switch (type) {
      case 'ref':
        return (em.#loaders[type] ??= new DataLoader(DataloaderUtils.getRefBatchLoadFn(em)));
      case '1:m':
        return (em.#loaders[type] ??= new DataLoader(DataloaderUtils.getColBatchLoadFn(em)));
      case 'm:n':
        return (em.#loaders[type] ??= new DataLoader(DataloaderUtils.getManyToManyColBatchLoadFn(em)));
      case 'count':
        return (em.#loaders[type] ??= new DataLoader(DataloaderUtils.getCountBatchLoadFn(em)));
    }
  }

  /**
   * Returns the ID of this EntityManager. Respects the context, so global EM will give you the contextual ID
   * if executed inside request context handler.
   */
  get id(): number {
    return this.getContext(false)._id;
  }

  /** @ignore */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return `[EntityManager<${this.id}>]`;
  }
}

export interface CreateOptions<Convert extends boolean> {
  /** creates a managed entity instance instead, bypassing the constructor call */
  managed?: boolean;
  /** create entity in a specific schema - alternatively, use `wrap(entity).setSchema()` */
  schema?: string;
  /** persist the entity automatically - this is the default behavior and is also configurable globally via `persistOnCreate` option */
  persist?: boolean;
  /** this option disables the strict typing which requires all mandatory properties to have value, it has no effect on runtime */
  partial?: boolean;
  /** convert raw database values based on mapped types (by default, already converted values are expected) */
  convertCustomTypes?: Convert;
  /**
   * Property `onCreate` hooks are normally executed during `flush` operation.
   * With this option, they will be processed early inside `em.create()` method.
   */
  processOnCreateHooksEarly?: boolean;
}

export interface MapOptions {
  /** schema to use when mapping the entity */
  schema?: string;
  /** set to true when the result is already mapped to entity property names */
  mapped?: boolean;
  /** map the entity in an isolated context without adding it to the identity map */
  disableIdentityMap?: boolean;
}

export interface MergeOptions {
  refresh?: boolean;
  convertCustomTypes?: boolean;
  schema?: string;
  disableContextResolution?: boolean;
  validate?: boolean;
  cascade?: boolean /** @default true */;
}

export interface ForkOptions {
  /** do we want a clear identity map? defaults to true */
  clear?: boolean;
  /** use request context? should be used only for top level request scope EM, defaults to false */
  useContext?: boolean;
  /** do we want to use fresh EventManager instance? defaults to false (global instance) */
  freshEventManager?: boolean;
  /** do we want to clone current EventManager instance? defaults to false (global instance) */
  cloneEventManager?: boolean;
  /** use this flag to ignore the current async context - this is required if we want to call `em.fork()` inside the `getContext` handler */
  disableContextResolution?: boolean;
  /** set flush mode for this fork, overrides the global option can be overridden locally via FindOptions */
  flushMode?: FlushMode | `${FlushMode}`;
  /** disable transactions for this fork */
  disableTransactions?: boolean;
  /** should we keep the transaction context of the parent EM? */
  keepTransactionContext?: boolean;
  /** default schema to use for this fork */
  schema?: string;
  /** database session context (row level security) for this fork; inherited from the parent when not set */
  session?: SessionContext;
  /** default logger context, can be overridden via {@apilink FindOptions} */
  loggerContext?: Dictionary;
  /**
   * Default `AbortSignal` applied to every operation on this fork (queries and UoW flushes).
   * Per-call options.signal still takes precedence.
   */
  signal?: AbortSignal;
  /** Default cancellation strategy paired with {@link signal}. */
  inflightQueryAbortStrategy?: InflightQueryAbortStrategy;
}
