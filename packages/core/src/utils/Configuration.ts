import { CompiledQueryCache } from './CompiledQueryCache.js';
import type { NamingStrategy } from '../naming-strategy/NamingStrategy.js';
import { NullCacheAdapter } from '../cache/NullCacheAdapter.js';
import { type CacheAdapter, type SyncCacheAdapter } from '../cache/CacheAdapter.js';
import type { EntityRepository } from '../entity/EntityRepository.js';
import type {
  AnyEntity,
  CompiledFunctions,
  Constructor,
  Dictionary,
  EnsureDatabaseOptions,
  EntityClass,
  EntityMetadata,
  FilterDef,
  GenerateOptions,
  Highlighter,
  HydratorConstructor,
  IHydrator,
  IMigrationGenerator,
  IPrimaryKey,
  MaybePromise,
  Migration,
  MigrationObject,
  Seeder,
  SeederObject,
} from '../typings.js';
import { ObjectHydrator } from '../hydration/ObjectHydrator.js';
import { NullHighlighter } from '../utils/NullHighlighter.js';
import { type Logger, type LoggerNamespace, type LoggerOptions } from '../logging/Logger.js';
import { DefaultLogger } from '../logging/DefaultLogger.js';
import { colors } from '../logging/colors.js';
import { Utils } from '../utils/Utils.js';
import type { EntityManager } from '../EntityManager.js';
import type { Platform } from '../platforms/Platform.js';
import type { EntitySchema } from '../metadata/EntitySchema.js';
import { Routine } from '../metadata/Routine.js';
import { MetadataValidator } from '../metadata/MetadataValidator.js';
import { MetadataProvider } from '../metadata/MetadataProvider.js';
import type { MetadataStorage } from '../metadata/MetadataStorage.js';
import type { EventSubscriber } from '../events/EventSubscriber.js';
import type { AssignOptions } from '../entity/EntityAssigner.js';
import type { EntityManagerType, IDatabaseDriver } from '../drivers/IDatabaseDriver.js';
import { MetadataError, NotFoundError, ValidationError } from '../errors.js';
import { RequestContext } from './RequestContext.js';
import { DataloaderType, FlushMode, LoadStrategy, PopulateHint, type EmbeddedPrefixMode } from '../enums.js';
import { MemoryCacheAdapter } from '../cache/MemoryCacheAdapter.js';
import { EntityComparator } from './EntityComparator.js';
import type { Type } from '../types/Type.js';
import type { MikroORM } from '../MikroORM.js';
import { setEnv } from './env-vars.js';
import { Encryptor, type EncryptionOptions } from '../encryption/Encryptor.js';

const DEFAULTS = {
  pool: {},
  entities: [],
  entitiesTs: [],
  extensions: [],
  subscribers: [],
  routines: [],
  filters: {},
  discovery: {
    warnWhenNoEntities: true,
    checkDuplicateTableNames: true,
    checkDuplicateFieldNames: true,
    checkNonPersistentCompositeProps: true,
    inferDefaultValues: true,
  },
  validateRequired: true,
  context: (name: string) => RequestContext.getEntityManager(name),
  contextName: 'default',
  allowGlobalContext: false,
  // eslint-disable-next-line no-console
  logger: console.log.bind(console),
  colors: true,
  findOneOrFailHandler: (entityName: string, where: Dictionary | IPrimaryKey) =>
    NotFoundError.findOneFailed(entityName, where),
  findExactlyOneOrFailHandler: (entityName: string, where: Dictionary | IPrimaryKey) =>
    NotFoundError.findExactlyOneFailed(entityName, where),
  baseDir: globalThis.process?.cwd?.(),
  hydrator: ObjectHydrator,
  flushMode: FlushMode.AUTO,
  loadStrategy: LoadStrategy.BALANCED,
  dataloader: DataloaderType.NONE,
  populateWhere: PopulateHint.ALL,
  ignoreUndefinedInQuery: false,
  onQuery: (sql: string) => sql,
  autoJoinOneToOneOwner: true,
  autoJoinRefsForFilters: true,
  filtersOnRelations: true,
  propagationOnPrototype: true,
  populateAfterFlush: true,
  serialization: {
    includePrimaryKeys: true,
  },
  assign: {
    updateNestedEntities: true,
    updateByPrimaryKey: true,
    mergeObjectProperties: false,
    mergeEmbeddedProperties: true,
    ignoreUndefined: false,
  },
  persistOnCreate: true,
  upsertManaged: true,
  flushBeforeNestedTransaction: false,
  forceEntityConstructor: false,
  forceUndefined: false,
  initNullableProperties: false,
  forceUtcTimezone: true,
  processOnCreateHooksEarly: true,
  ensureDatabase: true,
  ensureIndexes: false,
  batchSize: 300,
  sessionContext: 'transaction',
  debug: false,
  ignoreDeprecations: false,
  verbose: false,
  driverOptions: {},
  migrations: {
    tableName: 'mikro_orm_migrations',
    glob: '!(*.d).{js,ts,cjs}',
    silent: false,
    transactional: true,
    allOrNothing: true,
    dropTables: true,
    safe: false,
    snapshot: true,
    snapshotOnMigrate: true,
    emit: 'ts',
    // mirrors `NamingStrategy.classToMigrationName`, so the file name matches the class it declares
    fileName: (timestamp: string, name?: string) =>
      `Migration${timestamp}${name ? '_' + name.replace(/[^$\p{ID_Continue}]+/gu, '_') : ''}`,
  },
  schemaGenerator: {
    createForeignKeyConstraints: true,
    skipCoveredForeignKeyIndexes: false,
    ignoreSchema: [],
    ignoreTriggers: false,
    ignoreRoutines: false,
    ignorePolicies: false,
    skipTables: [],
    skipViews: [],
    skipColumns: {},
  },
  embeddables: {
    prefixMode: 'relative',
  },
  entityGenerator: {
    forceUndefined: true,
    undefinedDefaults: false,
    scalarTypeInDecorator: false,
    bidirectionalRelations: true,
    identifiedReferences: true,
    scalarPropertiesForRelations: 'never',
    entityDefinition: 'defineEntity',
    decorators: 'legacy',
    enumMode: 'dictionary',
    /* v8 ignore next */
    fileName: (className: string) => className,
    onlyPurePivotTables: false,
    outputPurePivotTables: false,
    readOnlyPivotTables: false,
    useCoreBaseEntity: false,
  },
  metadataCache: {},
  compiledQueryCache: { enabled: true, size: 1000 },
  encryption: {},
  resultCache: {
    adapter: MemoryCacheAdapter,
    expiration: 1000, // 1s
    options: {},
  },
  metadataProvider: MetadataProvider,
  highlighter: new NullHighlighter(),
  seeder: {
    defaultSeeder: 'DatabaseSeeder',
    glob: '!(*.d).{js,ts}',
    emit: 'ts',
    fileName: (className: string) => className,
  },
  preferReadReplicas: true,
  dynamicImportProvider: /* v8 ignore next */ (id: string) => import(id),
} as const;

/** Holds and validates all ORM configuration options, providing access to drivers, loggers, cache adapters, and other services. */
export class Configuration<
  D extends IDatabaseDriver = IDatabaseDriver,
  EM extends EntityManager<D> = D[typeof EntityManagerType] & EntityManager<D>,
> {
  readonly #options: Options<D, EM>;
  readonly #logger: Logger;
  #slowQueryLogger?: Logger;
  readonly #driver!: D;
  readonly #platform!: ReturnType<D['getPlatform']>;
  readonly #cache = new Map<string, any>();
  #compiledQueryCache?: CompiledQueryCache | false;
  readonly #extensions = new Map<string, () => unknown>();
  readonly #routines: Routine[] = [];
  #routinesNormalised = false;

  constructor(options: Partial<Options<any, any, any>>, validate = true) {
    // the default is present when re-creating from `getAll()`, it must not override an already registered provider
    if (options.dynamicImportProvider && options.dynamicImportProvider !== DEFAULTS.dynamicImportProvider) {
      (globalThis as any).dynamicImportProvider = options.dynamicImportProvider;
    }

    this.#options = Utils.mergeConfig({} as Options<D, EM>, DEFAULTS, options);

    if (validate) {
      this.validateOptions();
    }

    this.#options.loggerFactory ??= DefaultLogger.create;
    this.#logger = this.#options.loggerFactory({
      debugMode: this.#options.debug,
      ignoreDeprecations: this.#options.ignoreDeprecations,
      usesReplicas: (this.#options.replicas?.length ?? 0) > 0,
      highlighter: this.#options.highlighter,
      writer: this.#options.logger,
    });

    const cf = this.#options.compiledFunctions as Record<string, unknown> | undefined;

    if (cf && cf.__version !== Utils.getORMVersion()) {
      this.#logger.warn(
        'discovery',
        `Compiled functions were generated with MikroORM v${cf.__version ?? 'unknown'}, but the current version is v${Utils.getORMVersion()}. Please regenerate with \`npx mikro-orm compile\`.`,
      );
    }

    if (this.#options.driver) {
      this.#driver = new this.#options.driver(this);
      this.#platform = this.#driver.getPlatform() as ReturnType<D['getPlatform']>;
      this.#platform.setConfig(this);
      this.init(validate);
    }
  }

  /** Returns the database platform instance. */
  getPlatform(): ReturnType<D['getPlatform']> {
    return this.#platform;
  }

  /**
   * Gets specific configuration option. Falls back to specified `defaultValue` if provided.
   */
  get<T extends keyof Options<D, EM>, U extends Options<D, EM>[T]>(key: T, defaultValue?: U): U {
    if (typeof this.#options[key] !== 'undefined') {
      return this.#options[key] as U;
    }

    return defaultValue as U;
  }

  /** Returns all configuration options. */
  getAll(): Options<D, EM> {
    return this.#options;
  }

  /** Validates the `routines` config option on first access and throws on duplicate `(schema, name)` pairs or non-Routine entries. */
  getRoutines(): readonly Routine[] {
    this.normaliseRoutines();
    return this.#routines;
  }

  hasRoutine(routine: Routine): boolean {
    this.normaliseRoutines();
    return this.#routines.includes(routine);
  }

  private normaliseRoutines(): void {
    if (this.#routinesNormalised) {
      return;
    }

    const validator = new MetadataValidator();
    const seenKeys = new Set<string>();
    // Stage in a local array so a mid-loop throw doesn't leave `#routines` partially populated;
    // a retry after the user fixes the offending entry would otherwise duplicate earlier ones.
    const collected: Routine[] = [];

    for (const item of this.#options.routines ?? []) {
      if (!Routine.is(item)) {
        throw new Error(`'routines' entry is not a stored routine declaration. Use a Routine class instance.`);
      }

      validator.validateRoutineDefinition(item);

      // Case-fold to match `SchemaComparator.compareRoutines`, which lower-cases the key so
      // dialect-specific folding (Oracle uppercases, PG lowercases) round-trips; otherwise a
      // user could register `'Foo'` and `'foo'` here and have the comparator silently collapse them.
      const key = ((item.schema ? `${item.schema}.` : '') + item.name).toLowerCase();

      if (seenKeys.has(key)) {
        throw new Error(
          `Duplicate routine '${key}' declared more than once in the 'routines' config. Routine names must be unique within a schema.`,
        );
      }

      seenKeys.add(key);
      collected.push(item);
    }

    this.#routines.push(...collected);
    this.#routinesNormalised = true;
  }

  /**
   * Overrides specified configuration value.
   */
  set<T extends keyof Options<D, EM>, U extends Options<D, EM>[T]>(key: T, value: U): void {
    this.#options[key] = value;
    this.sync();
    // any option can change the generated SQL
    this.#compiledQueryCache = undefined;
  }

  /**
   * Resets the configuration to its default value
   */
  reset<T extends keyof Options<D, EM>>(key: T): void {
    this.#options[key] = DEFAULTS[key as keyof typeof DEFAULTS] as Options<D, EM>[T];
    this.#compiledQueryCache = undefined;
  }

  /**
   * Gets Logger instance.
   */
  getLogger(): Logger {
    return this.#logger;
  }

  /**
   * Gets the logger instance for slow queries.
   * Falls back to the main logger if no custom slow query logger factory is configured.
   */
  getSlowQueryLogger(): Logger {
    this.#slowQueryLogger ??=
      this.#options.slowQueryLoggerFactory?.({
        debugMode: this.#options.debug,
        writer: this.#options.logger,
        highlighter: this.#options.highlighter,
        usesReplicas: (this.#options.replicas?.length ?? 0) > 0,
      }) ?? this.#logger;

    return this.#slowQueryLogger;
  }

  /** Returns the configured dataloader type, normalizing boolean values. */
  getDataloaderType(): DataloaderType {
    if (typeof this.#options.dataloader === 'boolean') {
      return this.#options.dataloader ? DataloaderType.ALL : DataloaderType.NONE;
    }

    return this.#options.dataloader;
  }

  /** Returns the configured schema name, optionally skipping the platform's default schema. */
  getSchema(skipDefaultSchema = false): string | undefined {
    if (skipDefaultSchema && this.#options.schema === this.#platform.getDefaultSchemaName()) {
      return undefined;
    }

    return this.#options.schema;
  }

  /**
   * Gets current database driver instance.
   */
  getDriver(): D {
    return this.#driver;
  }

  /** Registers a lazily-initialized extension by name. */
  registerExtension(name: string, cb: () => unknown): void {
    this.#extensions.set(name, cb);
  }

  /** Returns a previously registered extension by name, initializing it on first access. */
  getExtension<T>(name: string): T | undefined {
    if (this.#cache.has(name)) {
      return this.#cache.get(name);
    }

    const ext = this.#extensions.get(name);

    /* v8 ignore next */
    if (!ext) {
      return undefined;
    }

    this.#cache.set(name, ext());
    return this.#cache.get(name);
  }

  /**
   * Gets instance of NamingStrategy. (cached)
   */
  getNamingStrategy(): NamingStrategy {
    return this.getCachedService(this.#options.namingStrategy || this.#platform.getNamingStrategy());
  }

  /**
   * Gets instance of Hydrator. (cached)
   */
  getHydrator(metadata: MetadataStorage): IHydrator {
    return this.getCachedService(this.#options.hydrator, metadata, this.#platform, this);
  }

  /**
   * Gets instance of Comparator. (cached)
   */
  getComparator(metadata: MetadataStorage): EntityComparator {
    return this.getCachedService(EntityComparator, metadata, this.#platform, this);
  }

  /**
   * Gets instance of Encryptor used for the encrypted properties. (cached)
   */
  getEncryptor(): Encryptor {
    return this.getCachedService(Encryptor, this.#options.encryption);
  }

  /**
   * Gets instance of MetadataProvider. (cached)
   */
  getMetadataProvider(): MetadataProvider {
    return this.getCachedService(this.#options.metadataProvider, this);
  }

  /**
   * Gets instance of metadata CacheAdapter. (cached)
   */
  getMetadataCacheAdapter(): SyncCacheAdapter {
    return this.getCachedService(
      this.#options.metadataCache.adapter!,
      this.#options.metadataCache.options,
      this.#options.baseDir,
      this.#options.metadataCache.pretty,
    );
  }

  /**
   * Gets the compiled query cache, `undefined` when it is disabled or not supported by the driver.
   *
   * @internal
   */
  getCompiledQueryCache(): CompiledQueryCache | undefined {
    if (this.#compiledQueryCache === undefined) {
      // a plain boolean comes from configs written in JavaScript
      const raw = this.#options.compiledQueryCache as Options['compiledQueryCache'] | boolean | undefined;
      const { enabled, size, verify } = (typeof raw === 'boolean' ? { enabled: raw } : raw) ?? {};
      const value = globalThis.process?.env?.MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY;
      const env = value === '0' || value === 'false' ? undefined : value;
      // the default `populateWhere` is not part of the cache key
      const usable =
        enabled && this.#platform.supportsCompiledQueryCache() && this.#options.populateWhere === PopulateHint.ALL;
      // the `eager` value records every shape right away, so a test suite reaches the compiled queries of all its calls
      const recordAfter = verify === undefined && env === 'eager' ? 1 : undefined;
      this.#compiledQueryCache = usable && new CompiledQueryCache(size ?? 1000, verify ?? !!env, recordAfter);
    }

    return this.#compiledQueryCache || undefined;
  }

  /**
   * Gets instance of CacheAdapter for result cache. (cached)
   */
  getResultCacheAdapter(): CacheAdapter {
    return this.getCachedService(this.#options.resultCache.adapter!, {
      expiration: this.#options.resultCache.expiration,
      ...this.#options.resultCache.options,
    });
  }

  /**
   * Gets EntityRepository class to be instantiated.
   */
  getRepositoryClass(repository: () => EntityClass<EntityRepository<AnyEntity>>): Options<D, EM>['entityRepository'] {
    if (repository) {
      return repository();
    }

    if (this.#options.entityRepository) {
      return this.#options.entityRepository;
    }

    return this.#platform.getRepositoryClass();
  }

  /**
   * Creates instance of given service and caches it.
   */
  getCachedService<T extends { new (...args: any[]): InstanceType<T> }>(
    cls: T,
    ...args: ConstructorParameters<T>
  ): InstanceType<T> {
    if (!this.#cache.has(cls.name)) {
      this.#cache.set(cls.name, new cls(...args));
    }

    return this.#cache.get(cls.name);
  }

  /** Clears the cached service instances, forcing re-creation on next access. */
  resetServiceCache(): void {
    this.#cache.clear();
  }

  private init(validate: boolean): void {
    const useCache = this.getMetadataProvider().useCache();
    const metadataCache = this.#options.metadataCache;

    if (!useCache) {
      metadataCache.adapter = NullCacheAdapter;
    }

    metadataCache.enabled ??= useCache;
    this.#options.clientUrl ??= this.#platform.getDefaultClientUrl();
    this.#options.implicitTransactions ??= this.#platform.usesImplicitTransactions();

    // Eagerly trigger routine validation so errors surface at init time, not on first call.
    if (validate) {
      this.getRoutines();
    }

    if (validate && metadataCache.enabled && !metadataCache.adapter) {
      throw new Error(
        'No metadata cache adapter specified, please fill in `metadataCache.adapter` option or use the async MikroORM.init() method which can autoload it.',
      );
    }

    try {
      const url = new URL(this.#options.clientUrl);

      if (url.pathname) {
        this.#options.dbName = this.get('dbName', decodeURIComponent(url.pathname).substring(1));
      }
    } catch {
      const url = /:\/\/.*\/([^?]+)/.exec(this.#options.clientUrl);

      if (url) {
        this.#options.dbName = this.get('dbName', decodeURIComponent(url[1]));
      }
    }

    if (validate && !this.#options.dbName && this.#options.clientUrl) {
      throw new Error("No database specified, `clientUrl` option provided but it's missing the pathname.");
    }

    this.#options.schema ??= this.#platform.getDefaultSchemaName();
    this.#options.charset ??= this.#platform.getDefaultCharset();

    // fail closed instead of silently applying no session state on drivers without the reserve hook (e.g. pglite)
    if (this.#options.sessionContext === 'connection' && !this.#platform.supportsConnectionSessionContext()) {
      throw ValidationError.connectionSessionContextNotSupported();
    }

    Object.keys(this.#options.filters).forEach(key => {
      // global filters have no entity to attach a policy to, so `rls` is only valid on entity-scoped filters
      if ((this.#options.filters[key] as { rls?: unknown }).rls) {
        throw MetadataError.rlsFilterMustBeEntityScoped(key);
      }

      this.#options.filters[key].default ??= true;
    });

    if (!this.#options.filtersOnRelations) {
      this.#options.autoJoinRefsForFilters ??= false;
    }

    this.#options.subscribers = [...this.#options.subscribers].map(subscriber => {
      return subscriber.constructor.name === 'Function' ? new (subscriber as Constructor)() : subscriber;
    }) as EventSubscriber[];

    this.sync();

    if (!colors.enabled()) {
      this.#options.highlighter = new NullHighlighter();
    }
  }

  private sync(): void {
    setEnv('MIKRO_ORM_COLORS', this.#options.colors);
    this.#logger.setDebugMode(this.#options.debug);
    this.#slowQueryLogger = undefined;
  }

  private validateOptions(): void {
    /* v8 ignore next */
    if ('type' in this.#options) {
      throw new Error(
        "The `type` option has been removed in v6, please fill in the `driver` option instead or use `defineConfig` helper (to define your ORM config) or `MikroORM` class (to call the `init` method) exported from the driver package (e.g. `import { defineConfig } from '@mikro-orm/mysql'; export default defineConfig({ ... })`).",
      );
    }

    if (!this.#options.driver) {
      throw new Error(
        "No driver specified, please fill in the `driver` option or use `defineConfig` helper (to define your ORM config) or `MikroORM` class (to call the `init` method) exported from the driver package (e.g. `import { defineConfig } from '@mikro-orm/mysql'; export defineConfig({ ... })`).",
      );
    }

    if (!this.#options.dbName && !this.#options.clientUrl) {
      throw new Error('No database specified, please fill in `dbName` or `clientUrl` option');
    }

    if (this.#options.entities.length === 0 && this.#options.discovery.warnWhenNoEntities) {
      throw new Error('No entities found, please use `entities` option');
    }

    if (
      typeof this.#options.driverOptions === 'function' &&
      this.#options.driverOptions.constructor.name === 'AsyncFunction'
    ) {
      throw new Error('`driverOptions` callback cannot be async');
    }
  }
}

/**
 * Type helper to make it easier to use `mikro-orm.config.js`.
 */
export function defineConfig<
  D extends IDatabaseDriver = IDatabaseDriver,
  EM extends EntityManager<D> = EntityManager<D>,
  Entities extends readonly (string | EntityClass<AnyEntity> | EntitySchema)[] = (
    | string
    | EntityClass<AnyEntity>
    | EntitySchema
  )[],
>(options: Partial<Options<D, EM, Entities>>): Partial<Options<D, EM, Entities>> {
  return options;
}

/**
 * Connection configuration options for database connections.
 * @see https://mikro-orm.io/docs/configuration#connection
 */
export interface ConnectionOptions {
  /** Name of the database to connect to. */
  dbName?: string;
  /** Default database schema to use. */
  schema?: string;
  /** Name of the connection (used for logging when replicas are used). */
  name?: string;
  /** Full client connection URL. Overrides individual connection options. */
  clientUrl?: string;
  /** Database server hostname. */
  host?: string;
  /** Database server port number. */
  port?: number;
  /** Database user name. */
  user?: string;
  /**
   * Database password. Can be a string or a callback function that returns the password.
   * The callback is useful for short-lived tokens from cloud providers.
   * @example
   * password: async () => someCallToGetTheToken()
   */
  password?: string | (() => MaybePromise<string>);
  /** Character set for the connection. */
  charset?: string;
  /** Collation for the connection. */
  collate?: string;
  /**
   * Enable multiple statements in a single query.
   * Required for importing database dump files.
   * Should be disabled in production for security.
   * @default false
   */
  multipleStatements?: boolean;
  /** Connection pool configuration. */
  pool?: PoolConfig;
  /**
   * Additional driver-specific options.
   * The object will be deeply merged with internal driver options.
   */
  driverOptions?: Dictionary;
  /** Callback to execute when a new connection is created. */
  onCreateConnection?: (connection: unknown) => Promise<void>;
  /**
   * Callback to execute every time a connection is acquired from the pool, e.g. to set
   * request-scoped session variables before each query (such as for row-level security).
   * Supported by the PostgreSQL, MySQL/MariaDB, and MSSQL drivers; ignored by other drivers (SQLite, libSQL, Oracle).
   */
  onReserveConnection?: (connection: unknown) => Promise<void>;
  /**
   * SQLite/libSQL: databases to attach on connection.
   * Each attached database acts as a schema, accessible via `schema.table` syntax.
   * Entities can reference attached databases via `@Entity({ schema: 'db_name' })`.
   * Note: Not supported for remote libSQL connections.
   * @example
   * attachDatabases: [
   *   { name: 'users_db', path: './users.db' },
   *   { name: 'logs_db', path: '/var/data/logs.db' },
   * ]
   */
  attachDatabases?: { name: string; path: string }[];
}

/**
 * Configuration options for database migrations.
 * @see https://mikro-orm.io/docs/migrations
 */
export type MigrationsOptions = {
  /**
   * Name of the migrations table.
   * @default 'mikro_orm_migrations'
   */
  tableName?: string;
  /**
   * Path to the folder with migration files (for compiled JavaScript files).
   * @default './migrations'
   */
  path?: string;
  /**
   * Path to the folder with migration files (for TypeScript source files).
   * Used when running in TypeScript mode.
   */
  pathTs?: string;
  /**
   * Glob pattern to match migration files.
   * @default '!(*.d).{js,ts,cjs}'
   */
  glob?: string;
  /**
   * Disable logging for migration operations.
   * @default false
   */
  silent?: boolean;
  /**
   * Run each migration inside a transaction.
   * @default true
   */
  transactional?: boolean;
  /**
   * Try to disable foreign key checks during migrations.
   * @default false
   */
  disableForeignKeys?: boolean;
  /**
   * Run all migrations in the current batch in a master transaction.
   * @default true
   */
  allOrNothing?: boolean;
  /**
   * Serialize concurrent `migrator.up()`/`migrator.down()` runs (e.g. several replicas migrating on start) with a
   * database lock, held on a pooled connection of its own for the whole run (so `pool.max` needs to be at least 2).
   * Supported on PostgreSQL, MySQL, MariaDB and MSSQL, ignored elsewhere.
   * @default false
   */
  lock?: boolean;
  /**
   * How long to wait for the migration lock (in milliseconds) before failing. Waits indefinitely by default.
   */
  lockTimeout?: number;
  /**
   * Allow dropping tables during schema diff.
   * @default true
   */
  dropTables?: boolean;
  /**
   * Safe mode - only allow adding new tables and columns, never dropping existing ones.
   * @default false
   */
  safe?: boolean;
  /**
   * Create a snapshot of the current schema after migration generation.
   * @default true
   */
  snapshot?: boolean;
  /**
   * Update the snapshot from the database schema when running migrations up or down.
   * Disable to keep the snapshot managed solely by `migration:create`.
   * @default true
   */
  snapshotOnMigrate?: boolean;
  /** Custom name for the snapshot file. */
  snapshotName?: string;
  /**
   * File extension for generated migration files.
   * @default 'ts'
   */
  emit?: 'js' | 'ts' | 'cjs';
  /** Custom migration generator class. */
  generator?: Constructor<IMigrationGenerator>;
  /**
   * Custom function to generate migration file names.
   * @default (timestamp, name) => `Migration${timestamp}${name ? '_' + name : ''}`
   */
  fileName?: (timestamp: string, name?: string) => string;
  /** List of migration classes or objects to use instead of file-based discovery. */
  migrationsList?: (MigrationObject | Constructor<Migration>)[];
  /**
   * Target schema used when running migrations. When set, the driver's "set current schema" statement
   * (e.g. `SET search_path` on PostgreSQL) is issued before each migration, and the migration tracking
   * table lives in this schema. Can be overridden per call via `migrator.up({ schema })`.
   *
   * Intended for per-deployment-one-schema setups (e.g. PR previews) and for applying a single
   * unqualified migration to multiple schemas (see `includeWildcardSchema`). Not supported on MSSQL.
   */
  schema?: string;
  /**
   * When set, entities with a wildcard schema (`schema: '*'`) are included in generated migrations.
   * The emitted SQL is unqualified — and therefore safe to apply against any schema at runtime via
   * `migrator.up({ schema })` — only when neither `options.schema` nor the ORM's `config.schema`
   * is set. If `config.schema` is set, wildcard tables are qualified with it (useful for local
   * dev runs); in that case, generate migrations from an environment where `config.schema` is unset.
   * @default false
   */
  includeWildcardSchema?: boolean;
};

/**
 * Configuration options for database seeders.
 * @see https://mikro-orm.io/docs/seeding
 */
export interface SeederOptions {
  /**
   * Path to the folder with seeder files (for compiled JavaScript files).
   * @default './seeders'
   */
  path?: string;
  /**
   * Path to the folder with seeder files (for TypeScript source files).
   * Used when running in TypeScript mode.
   */
  pathTs?: string;
  /**
   * Glob pattern to match seeder files.
   * @default '!(*.d).{js,ts}'
   */
  glob?: string;
  /**
   * Name of the default seeder class to run.
   * @default 'DatabaseSeeder'
   */
  defaultSeeder?: string;
  /**
   * File extension for generated seeder files.
   * @default 'ts'
   */
  emit?: 'js' | 'ts';
  /**
   * Custom function to generate seeder file names.
   * @default (className) => className
   */
  fileName?: (className: string) => string;
  /** List of seeder classes or objects to use instead of file-based discovery. */
  seedersList?: (SeederObject | Constructor<Seeder>)[];
}

/**
 * Connection pool configuration.
 * @see https://mikro-orm.io/docs/configuration#connection
 */
export interface PoolConfig {
  /** Minimum number of connections to keep in the pool. */
  min?: number;
  /** Maximum number of connections allowed in the pool. */
  max?: number;
  /** Time in milliseconds before an idle connection is closed. */
  idleTimeoutMillis?: number;
}

/**
 * Configuration options for metadata discovery.
 * @see https://mikro-orm.io/docs/configuration#entity-discovery
 */
export interface MetadataDiscoveryOptions {
  /**
   * Throw an error when no entities are discovered.
   * @default true
   */
  warnWhenNoEntities?: boolean;
  /**
   * Check for duplicate table names and throw an error if found.
   * @default true
   */
  checkDuplicateTableNames?: boolean;
  /**
   * Check for duplicate field names and throw an error if found.
   * @default true
   */
  checkDuplicateFieldNames?: boolean;
  /**
   * Check for composite primary keys marked as `persist: false` and throw an error if found.
   * @default true
   */
  checkNonPersistentCompositeProps?: boolean;
  /**
   * Infer default values from property initializers when possible
   * (if the constructor can be invoked without parameters).
   * @default true
   */
  inferDefaultValues?: boolean;
  /**
   * Custom callback to override default type mapping.
   * Allows customizing how property types are mapped to database column types.
   * @example
   * getMappedType(type, platform) {
   *   if (type === 'string') {
   *     return Type.getType(TextType);
   *   }
   *   return platform.getDefaultMappedType(type);
   * }
   */
  getMappedType?: (type: string, platform: Platform) => Type<unknown> | undefined;
  /**
   * Hook called for each entity metadata during discovery.
   * Can be used to modify metadata dynamically before defaults are filled in.
   * The hook can be async when using `MikroORM.init()`.
   */
  onMetadata?: (meta: EntityMetadata, platform: Platform) => MaybePromise<void>;
  /**
   * Hook called after all entities are discovered.
   * Can be used to access and modify all metadata at once.
   */
  afterDiscovered?: (storage: MetadataStorage, platform: Platform) => MaybePromise<void>;
  /** Path to the TypeScript configuration file for ts-morph metadata provider. */
  tsConfigPath?: string;
  /** @internal */
  skipSyncDiscovery?: boolean;
}

/**
 * MikroORM configuration options.
 * @see https://mikro-orm.io/docs/configuration
 */
export interface Options<
  Driver extends IDatabaseDriver = IDatabaseDriver,
  EM extends EntityManager<Driver> & Driver[typeof EntityManagerType] = EntityManager<Driver> &
    Driver[typeof EntityManagerType],
  Entities extends readonly (string | EntityClass<AnyEntity> | EntitySchema)[] = (
    | string
    | EntityClass<AnyEntity>
    | EntitySchema
  )[],
> extends ConnectionOptions {
  /** Connection pool configuration. */
  pool: PoolConfig;
  /**
   * Additional driver-specific options.
   * The object will be deeply merged with internal driver options.
   */
  driverOptions: Dictionary;
  /**
   * Array of entity classes or paths to entity modules.
   * Paths support glob patterns for automatic discovery.
   * @example
   * entities: [Author, Book, Publisher] // class references
   * entities: ['./dist/entities'] // folder paths
   */
  entities: Entities;
  /**
   * Array of TypeScript entity source paths.
   * Used when running in TypeScript mode (e.g., via `tsx` or `swc`).
   * Should always be specified when using folder-based discovery.
   * @example
   * entitiesTs: ['./src/entities']
   */
  entitiesTs: Entities;
  /**
   * ORM extensions to register (e.g., Migrator, EntityGenerator, SeedManager).
   * Extensions registered here are available via shortcuts like `orm.migrator`.
   * @example
   * extensions: [Migrator, EntityGenerator, SeedManager]
   */
  extensions: { register: (orm: MikroORM) => void }[];
  /**
   * Event subscribers to register.
   * Can be class references or instances.
   */
  subscribers: Iterable<EventSubscriber | Constructor<EventSubscriber>>;
  /**
   * Stored procedures and functions, declared as {@link Routine} instances.
   *
   * @example
   * routines: [HashUser, AddRecord]
   */
  routines: Iterable<Routine>;
  /**
   * Global entity filters to apply.
   * Filters are applied by default unless explicitly disabled.
   * @see https://mikro-orm.io/docs/filters
   */
  filters: Dictionary<{ name?: string } & Omit<FilterDef, 'name' | 'rls'>>;
  /**
   * Metadata discovery configuration options.
   * Controls how entities are discovered and validated.
   */
  discovery: MetadataDiscoveryOptions;
  /**
   * Database driver class to use.
   * Should be imported from the specific driver package (e.g. `@mikro-orm/mysql`, `@mikro-orm/postgresql`).
   * Alternatively, use the `defineConfig` helper or `MikroORM` class exported from the driver package.
   * @example
   * import { MySqlDriver } from '@mikro-orm/mysql';
   *
   * MikroORM.init({
   *   driver: MySqlDriver,
   *   dbName: 'my_db',
   * });
   */
  driver?: { new (config: Configuration): Driver };
  /**
   * Custom naming strategy class for mapping entity/property names to database table/column names.
   * Built-in options: `UnderscoreNamingStrategy`, `MongoNamingStrategy`, `EntityCaseNamingStrategy`.
   * @see https://mikro-orm.io/docs/naming-strategy
   */
  namingStrategy?: { new (): NamingStrategy };
  /**
   * Enable implicit transactions for all write operations.
   * When enabled, all queries will be wrapped in a transaction.
   * Disabled for MongoDB driver by default.
   */
  implicitTransactions?: boolean;
  /**
   * Disable all transactions.
   * When enabled, no queries will be wrapped in transactions, even when explicitly requested.
   * @default false
   */
  disableTransactions?: boolean;
  /**
   * How `em.setSessionContext()` session variables/role are applied for row level security.
   * `'transaction'` (default) emits `set_config(..., true)` inside each transaction; `'connection'` applies them on every pooled connection acquire (PostgreSQL only).
   * @default 'transaction'
   */
  sessionContext?: 'transaction' | 'connection';
  /**
   * Enable verbose logging of internal operations.
   * @default false
   */
  verbose: boolean;
  /**
   * Ignore `undefined` values in find queries instead of treating them as `null`.
   * @default false
   * @example
   * // With ignoreUndefinedInQuery: true
   * em.find(User, { email: undefined }) // resolves to em.find(User, {})
   */
  ignoreUndefinedInQuery: boolean;
  /**
   * Hook to modify SQL queries before execution.
   * Useful for adding observability hints or query modifications.
   * @param sql - The generated SQL query
   * @param params - Query parameters
   * @returns Modified SQL query
   */
  onQuery: (sql: string, params: readonly unknown[]) => string;
  /**
   * Automatically join the owning side of 1:1 relations when querying the inverse side.
   * @default true
   */
  autoJoinOneToOneOwner: boolean;
  /**
   * Automatically join M:1 and 1:1 relations when filters are defined on them.
   * Important for implementing soft deletes via filters.
   * @default true
   */
  autoJoinRefsForFilters: boolean;
  /**
   * Apply filters to relations in queries.
   * @default true
   */
  filtersOnRelations: boolean;
  /**
   * Enable propagation of changes on entity prototypes.
   * @default true
   */
  propagationOnPrototype: boolean;
  /**
   * Mark all relations as populated after flush for new entities.
   * This aligns serialized output of loaded entities and just-inserted ones.
   * @default true
   */
  populateAfterFlush: boolean;
  /**
   * Serialization options for `toJSON()` and `serialize()` methods.
   */
  serialization: {
    /**
     * Include primary keys in serialized output.
     * @default true
     */
    includePrimaryKeys?: boolean;
    /**
     * Enforce unpopulated references to be returned as objects.
     * When enabled, references are serialized as `{ author: { id: 1 } }` instead of `{ author: 1 }`.
     * @default false
     */
    forceObject?: boolean;
  };
  /**
   * Default options for entity assignment via `em.assign()`.
   * @see https://mikro-orm.io/docs/entity-helper
   */
  assign: AssignOptions<boolean>;
  /**
   * Automatically call `em.persist()` on entities created via `em.create()`.
   * @default true
   */
  persistOnCreate: boolean;
  /**
   * When upsert creates a new entity, mark it as managed in the identity map.
   * @default true
   */
  upsertManaged: boolean;
  /**
   * Flush pending changes of the outer transaction before a nested one (savepoint) starts.
   * Without this, the nested transaction writes them inside its savepoint, and they are lost if it rolls back.
   * @default false
   */
  flushBeforeNestedTransaction: boolean;
  /**
   * Force use of entity constructors when creating entity instances.
   * Required when using native private properties inside entities.
   * Can be `true` for all entities or an array of specific entity classes/names.
   * @default false
   */
  forceEntityConstructor: boolean | (Constructor<AnyEntity> | string)[];
  /**
   * Convert `null` values from database to `undefined` when hydrating entities.
   * @default false
   */
  forceUndefined: boolean;
  /**
   * Initialize nullable properties to `null` (or `undefined` when `forceUndefined` is set)
   * during `em.create()` when they are not provided in the data. Without this option,
   * nullable properties remain `undefined` until the entity is loaded from the database.
   * @default false
   */
  initNullableProperties: boolean;
  /**
   * Property `onCreate` hooks are normally executed during `flush` operation.
   * With this option, they will be processed early inside `em.create()` method.
   * @default true
   */
  processOnCreateHooksEarly: boolean;
  /**
   * Force `Date` values to be stored in UTC for datetime columns without timezone.
   * Works for MySQL (`datetime` type), PostgreSQL (`timestamp` type), and MSSQL (`datetime`/`datetime2` types).
   * SQLite does this by default. MySQL and MariaDB also get their session time zone set on every new connection.
   * @default true
   */
  forceUtcTimezone: boolean;
  /**
   * Timezone to use for date operations.
   * @example '+02:00'
   */
  timezone?: string;
  /**
   * Ensure the database exists when initializing the ORM.
   * When `true`, will create the database if it doesn't exist.
   * @default true
   */
  ensureDatabase: boolean | EnsureDatabaseOptions;
  /**
   * Ensure database indexes exist on startup. This option works only with the MongoDB driver.
   * When enabled, indexes will be created based on entity metadata.
   * @default false
   */
  ensureIndexes: boolean;
  /**
   * Use batch insert queries for better performance.
   * @default true
   */
  useBatchInserts?: boolean;
  /**
   * Use batch update queries for better performance.
   * @default true
   */
  useBatchUpdates?: boolean;
  /**
   * Number of entities to process in each batch for batch inserts/updates.
   * @default 300
   */
  batchSize: number;
  /**
   * Custom hydrator class for assigning database values to entities.
   * @default ObjectHydrator
   */
  hydrator: HydratorConstructor;
  /**
   * Pre-generated compiled functions for hydration and comparison.
   * Use the `compile` CLI command to create these functions.
   * Enables deployment to runtimes that prohibit `new Function`/eval (e.g. Cloudflare Workers).
   */
  compiledFunctions?: CompiledFunctions;
  /**
   * Default loading strategy for relations.
   * - `'joined'`: Use SQL JOINs (single query, may cause cartesian product)
   * - `'select-in'`: Use separate SELECT IN queries (multiple queries)
   * - `'balanced'`: Decides based on relation type and context.
   * @default 'balanced'
   */
  loadStrategy: LoadStrategy | `${LoadStrategy}`;
  /**
   * Enable dataloader for batching reference loading.
   * - `true` or `DataloaderType.ALL`: Enable for all relation types
   * - `false` or `DataloaderType.NONE`: Disable dataloader
   * - `DataloaderType.REFERENCE`: Enable only for scalar references
   * - `DataloaderType.COLLECTION`: Enable only for collections
   * @default DataloaderType.NONE
   */
  dataloader: DataloaderType | boolean;
  /**
   * Determines how where conditions are applied during population.
   * - `'all'`: Populate all matching relations (default in v5+)
   * - `'infer'`: Infer conditions from the original query (v4 behavior)
   * @default 'all'
   */
  populateWhere: PopulateHint | `${PopulateHint}`;
  /**
   * Default flush mode for the entity manager.
   * - `'commit'`: Flush only on explicit commit
   * - `'auto'`: Flush before queries when needed
   * - `'always'`: Always flush before queries
   * @default 'auto'
   */
  flushMode: FlushMode | `${FlushMode}`;
  /**
   * Custom base repository class for all entities.
   * Entity-specific repositories can still be defined and will take precedence.
   * @see https://mikro-orm.io/docs/repositories
   */
  entityRepository?: EntityClass<EntityRepository<any>>;
  /**
   * Custom entity manager class to use.
   */
  entityManager?: Constructor<EM>;
  /**
   * Read replica connection configurations.
   * Each replica can override parts of the main connection options.
   * @see https://mikro-orm.io/docs/read-connections
   */
  replicas?: ConnectionOptions[];
  /**
   * Validate that required properties are set on new entities before insert.
   * @default true
   */
  validateRequired: boolean;
  /**
   * Callback to get the current request context's EntityManager.
   * Used for automatic context propagation in web frameworks.
   * @default RequestContext.getEntityManager
   */
  context: (name: string) => EntityManager | undefined;
  /**
   * Name of the context for multi-ORM setups.
   * @default 'default'
   */
  contextName: string;
  /**
   * Allow using the global EntityManager without a request context.
   * Not recommended for production - each request should have its own context.
   * Can also be set via `MIKRO_ORM_ALLOW_GLOBAL_CONTEXT` environment variable.
   * @default false
   */
  allowGlobalContext: boolean;
  /**
   * When enabled, environment variables take precedence over explicitly provided config options.
   * By default, explicit options win over env vars.
   * @default false
   */
  preferEnvVars?: boolean;
  /**
   * Disable the identity map.
   * When disabled, each query returns new entity instances.
   * Not recommended for most use cases.
   * @default false
   */
  disableIdentityMap?: boolean;
  /**
   * Custom logger function for ORM output.
   * @default console.log
   */
  logger: (message: string) => void;
  /**
   * Enable colored output in logs.
   * @default true
   */
  colors: boolean;
  /**
   * Factory function to create a custom logger instance.
   * @default DefaultLogger.create
   */
  loggerFactory?: (options: LoggerOptions) => Logger;
  /**
   * Threshold in milliseconds for logging slow queries.
   * Queries taking at least this long will be logged via the 'slow-query' namespace at warning level.
   * Slow query logs are always emitted when the threshold is met, regardless of the `debug` setting.
   * Set to `0` to log every query as slow.
   * @default undefined (slow query logging disabled)
   */
  slowQueryThreshold?: number;
  /**
   * Factory function to create a custom logger instance for slow queries.
   * Has the same shape as `loggerFactory`. When not provided, the main logger instance is used.
   *
   * Note: slow query log entries are emitted with `context.enabled = true` to bypass the
   * debug-mode check. Custom logger implementations must respect `context.enabled` in their
   * `isEnabled()` method (as `DefaultLogger` does) to ensure slow query logs are always emitted.
   * @default undefined (falls back to main logger)
   */
  slowQueryLoggerFactory?: (options: LoggerOptions) => Logger;
  /**
   * Custom error handler for `em.findOneOrFail()` when no entity is found.
   * @param entityName - Name of the entity being queried
   * @param where - Query conditions
   * @returns Error instance to throw
   */
  findOneOrFailHandler: (entityName: string, where: Dictionary | IPrimaryKey) => Error;
  /**
   * Custom error handler for `em.findExactlyOneOrFail()` when entity count is not exactly one.
   * Used when strict mode is enabled.
   * @param entityName - Name of the entity being queried
   * @param where - Query conditions
   * @returns Error instance to throw
   */
  findExactlyOneOrFailHandler: (entityName: string, where: Dictionary | IPrimaryKey) => Error;
  /**
   * Enable debug logging.
   * Can be `true` for all namespaces or an array of specific namespaces.
   * Available namespaces: `'query'`, `'query-params'`, `'discovery'`, `'info'`.
   * @default false
   * @see https://mikro-orm.io/docs/logging
   */
  debug: boolean | LoggerNamespace[];
  /**
   * Ignore deprecation warnings.
   * Can be `true` to ignore all or an array of specific deprecation labels.
   * @default false
   * @see https://mikro-orm.io/docs/logging#deprecation-warnings
   */
  ignoreDeprecations: boolean | string[];
  /**
   * Syntax highlighter for SQL queries in logs.
   * @default NullHighlighter
   */
  highlighter: Highlighter;
  /**
   * Force the ORM to use TypeScript options regardless of detection.
   * Uses `entitiesTs` for discovery and `pathTs` for migrations/seeders.
   * Should only be used for tests, not production builds.
   * @default false
   */
  preferTs?: boolean;
  /**
   * Base directory for resolving relative paths.
   * @default process.cwd()
   */
  baseDir: string;
  /**
   * Migration configuration options.
   * @see https://mikro-orm.io/docs/migrations
   */
  migrations: MigrationsOptions;
  /**
   * Schema generator configuration options.
   */
  schemaGenerator: {
    /**
     * Try to disable foreign key checks during schema operations.
     * @default false
     */
    disableForeignKeys?: boolean;
    /**
     * Try to disable foreign key checks during `schema.clear()`. Enabled by default for MySQL/MariaDB.
     */
    disableForeignKeysForClear?: boolean;
    /**
     * Generate foreign key constraints.
     * @default true
     */
    createForeignKeyConstraints?: boolean;
    /**
     * Skip the implicit foreign key index of a many-to-one relation when an index or unique constraint already
     * starts with that relation. Set `index: true` on the relation to keep the index regardless.
     * @default false
     */
    skipCoveredForeignKeyIndexes?: boolean;
    /**
     * Schema names to ignore when comparing schemas.
     * @default []
     */
    ignoreSchema?: string[];
    /**
     * Leave database triggers unmanaged. Declared triggers are still created, but existing triggers are never
     * dropped or altered based on the entity metadata — use this to protect hand-written triggers from being
     * removed when they are not mirrored in the entity definitions.
     * @default false
     */
    ignoreTriggers?: boolean;
    /**
     * Leave database stored routines (functions/procedures) unmanaged. New routines are still created, but existing
     * routines are never dropped or altered based on the entity metadata — use this to safely adopt routine support
     * without having pre-existing, hand-written routines removed when they are not mirrored in your metadata.
     * @default false
     */
    ignoreRoutines?: boolean;
    /**
     * Leave row level security policies unmanaged. Declared policies are still created and RLS is still enabled or
     * forced based on the entity metadata, but existing policies are never dropped or altered and RLS is never
     * disabled or unforced — use this to protect hand-written policies from being removed when they are not
     * mirrored in the entity definitions.
     * @default false
     */
    ignorePolicies?: boolean;
    /**
     * Table names or patterns to skip during schema generation.
     * @default []
     */
    skipTables?: (string | RegExp)[];
    /**
     * View names or patterns to skip during schema generation (e.g. PostGIS system views).
     * @default []
     */
    skipViews?: (string | RegExp)[];
    /**
     * Column names or patterns to skip during schema generation, keyed by table name.
     * @default {}
     */
    skipColumns?: Dictionary<(string | RegExp)[]>;
    /**
     * Database name to use for management operations (e.g., creating/dropping databases).
     */
    managementDbName?: string;
    /**
     * Default ON UPDATE rule for foreign keys.
     * When not set, no rule is emitted and the database uses its native default (NO ACTION/RESTRICT).
     */
    defaultUpdateRule?: 'cascade' | 'no action' | 'set null' | 'set default' | 'restrict';
    /**
     * Default ON DELETE rule for foreign keys.
     * When not set, no rule is emitted and the database uses its native default (NO ACTION/RESTRICT).
     */
    defaultDeleteRule?: 'cascade' | 'no action' | 'set null' | 'set default' | 'restrict';
    tableSpace?: string;
  };
  /**
   * Embeddable entity configuration options.
   */
  embeddables: {
    /**
     * Mode for generating column prefixes for embedded properties.
     * @default 'relative'
     */
    prefixMode: EmbeddedPrefixMode;
  };
  /**
   * Entity generator (code generation) configuration options.
   * @see https://mikro-orm.io/docs/entity-generator
   */
  entityGenerator: GenerateOptions;
  /**
   * Keys and options for the properties marked as `encrypted`.
   * @see https://mikro-orm.io/docs/encryption
   */
  encryption: EncryptionOptions;
  /**
   * Metadata cache configuration for improved startup performance.
   * @see https://mikro-orm.io/docs/metadata-cache
   */
  metadataCache: {
    /**
     * Enable metadata caching.
     * Defaults based on the metadata provider's `useCache()` method.
     */
    enabled?: boolean;
    /**
     * Combine all metadata into a single cache file.
     * Can be `true` for default path or a custom path string.
     */
    combined?: boolean | string;
    /**
     * Pretty print JSON cache files.
     * @default false
     */
    pretty?: boolean;
    /**
     * Cache adapter class to use. When cache is enabled, and no adapter is provided explicitly, {@link FileCacheAdapter} is used automatically - but only if you use the async `MikroORM.init()` method.
     */
    adapter?: { new (...params: any[]): SyncCacheAdapter };
    /**
     * Options passed to the cache adapter constructor.
     * @default { cacheDir: process.cwd() + '/temp' }
     */
    options?: Dictionary;
  };
  /**
   * Cache of compiled SQL for `em.find()`, `em.findOne()` and `em.count()`. Calls of the same shape (entity,
   * conditions, options) reuse the generated SQL and only bind their values. Queries are still executed every time.
   */
  compiledQueryCache: {
    /**
     * @default true
     */
    enabled?: boolean;
    /**
     * Maximum number of query shapes to keep.
     * @default 1000
     */
    size?: number;
    /**
     * Compile every cached query the regular way too and throw if the results differ, for testing.
     * The `MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY` env var enables this check too.
     * @default false
     */
    verify?: boolean;
  };
  /**
   * Result cache configuration for query result caching.
   */
  resultCache: {
    /**
     * Default cache expiration time in milliseconds.
     * @default 1000
     */
    expiration?: number;
    /**
     * Cache adapter class to use.
     * @default MemoryCacheAdapter
     */
    adapter?: { new (...params: any[]): CacheAdapter };
    /**
     * Options passed to the cache adapter constructor.
     * @default {}
     */
    options?: Dictionary;
    /**
     * Enable global result caching for all queries.
     * Can be `true`, an expiration number, or a tuple of `[key, expiration]`.
     */
    global?: boolean | number | [string, number];
  };
  /**
   * Metadata provider class for entity discovery.
   * Built-in options: `MetadataProvider` (default), `ReflectMetadataProvider` (from `@mikro-orm/decorators/legacy`), `TsMorphMetadataProvider`.
   * @default MetadataProvider
   * @see https://mikro-orm.io/docs/metadata-providers
   */
  metadataProvider: { new (config: Configuration): MetadataProvider; useCache?: MetadataProvider['useCache'] };
  /**
   * Seeder configuration options.
   * @see https://mikro-orm.io/docs/seeding
   */
  seeder: SeederOptions;
  /**
   * Prefer read replicas for read operations when available.
   * @default true
   */
  preferReadReplicas: boolean;
  /**
   * Custom dynamic import provider for loading modules.
   * @default (id) => import(id)
   */
  dynamicImportProvider: (id: string) => Promise<unknown>;
}
