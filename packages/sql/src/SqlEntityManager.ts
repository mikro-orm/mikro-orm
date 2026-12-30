import {
  type AbortQueryOptions,
  type EntitySchemaWithMeta,
  EntityManager,
  QueryFlag,
  raw,
  ReferenceKind,
  Utils,
  ValidationError,
  type AnyEntity,
  type ConnectionType,
  type CountByOptions,
  type Dictionary,
  type EntityData,
  type EntityKey,
  type EntityName,
  type EntityProperty,
  type EntityRepository,
  type FilterQuery,
  type GetRepository,
  type LoggingOptions,
  type QueryResult,
  type RawQueryFragment,
  type Subquery,
} from '@mikro-orm/core';
import type { AbstractSqlDriver } from './AbstractSqlDriver.js';
import type { NativeQueryBuilder } from './query/NativeQueryBuilder.js';
import type { QueryBuilder } from './query/QueryBuilder.js';
import type { Alias } from './query/QueryBuilderHelper.js';
import type { SqlEntityRepository } from './SqlEntityRepository.js';
import type { Kysely } from 'kysely';
import type { InferClassEntityDB, InferKyselyDB } from './typings.js';
import { MikroKyselyPlugin, type MikroKyselyPluginOptions } from './plugin/index.js';

/** Options for the modern signature of `SqlEntityManager.execute()`. */
export interface EmExecuteOptions extends AbortQueryOptions {
  /** Connection to use outside a transaction. Defaults to 'write'; an active transaction always takes precedence. */
  connectionType?: ConnectionType;
  /** Result shape — `'all'` for rows, `'get'` for a single row, `'run'` for affected count. Defaults to `'all'`. */
  method?: 'all' | 'get' | 'run';
  /** Logger context payload forwarded to `Logger.logQuery`. */
  loggerContext?: LoggingOptions;
}

/** Options for `SqlEntityManager.getKysely()`. */
export interface GetKyselyOptions extends MikroKyselyPluginOptions {
  /** Connection type to use (`'read'` or `'write'`). */
  type?: ConnectionType;
}

/**
 * @inheritDoc
 */
export class SqlEntityManager<Driver extends AbstractSqlDriver = AbstractSqlDriver> extends EntityManager<Driver> {
  /**
   * Creates a QueryBuilder instance
   */
  createQueryBuilder<Entity extends object, RootAlias extends string = never>(
    entityName: EntityName<Entity> | (Subquery & { readonly mainAlias: Alias<Entity> }),
    alias?: RootAlias,
    type?: ConnectionType,
    loggerContext?: LoggingOptions,
  ): QueryBuilder<Entity, RootAlias> {
    const context = this.getContext(false);
    const qb = this.driver.createQueryBuilder(
      entityName as EntityName<Entity>,
      context.getTransactionContext(),
      type,
      true,
      loggerContext ?? context.loggerContext,
      alias,
      this,
    );
    qb.setAbortOptions(context.getAbortOptions());
    return qb as any;
  }

  /**
   * Shortcut for `createQueryBuilder()`
   */
  qb<Entity extends object, RootAlias extends string = never>(
    entityName: EntityName<Entity>,
    alias?: RootAlias,
    type?: ConnectionType,
    loggerContext?: LoggingOptions,
  ): QueryBuilder<Entity, RootAlias> {
    return this.createQueryBuilder(entityName, alias, type, loggerContext);
  }

  /**
   * Returns a configured Kysely instance bound to this EntityManager.
   *
   * When the EntityManager is inside a transaction (e.g. within `em.transactional(...)`, or after
   * `em.begin()`), the returned Kysely instance automatically uses the transaction context, so any
   * queries executed via Kysely's own `.execute()` / `.executeTakeFirst*()` participate in the
   * current transaction.
   *
   * If you need a Kysely instance that is **not** bound to the current transaction (e.g. to perform
   * a side query against the pool while inside a transactional block), fork the EntityManager first:
   *
   * ```ts
   * await em.transactional(async em => {
   *   // bound to the current transaction
   *   await em.getKysely().selectFrom('user').selectAll().execute();
   *
   *   // bound to the pool, runs outside the transaction
   *   await em.fork().getKysely().selectFrom('audit_log').selectAll().execute();
   * });
   * ```
   *
   * The `options.type` (`'read'` / `'write'`) is only honored outside a transaction — inside a
   * transaction the connection is already pinned.
   */
  getKysely<TDB = undefined, TOptions extends GetKyselyOptions = GetKyselyOptions>(
    options: TOptions = {} as TOptions,
  ): Kysely<
    TDB extends undefined
      ? InferKyselyDB<EntitiesFromManager<this>, TOptions> & InferClassEntityDB<AllEntitiesFromManager<this>, TOptions>
      : TDB
  > {
    const context = this.getContext(false);
    const ctx = context.getTransactionContext<Kysely<any>>();
    let kysely: Kysely<any> = ctx ?? this.getConnection(options.type).getClient();
    if (
      options.columnNamingStrategy != null ||
      options.tableNamingStrategy != null ||
      options.processOnCreateHooks != null ||
      options.processOnUpdateHooks != null ||
      options.convertValues != null
    ) {
      kysely = kysely.withPlugin(new MikroKyselyPlugin(this, options));
    }
    return kysely;
  }

  /**
   * Executes a raw SQL query, using the current transaction context if available. The fork-level
   * `signal` / `inflightQueryAbortStrategy` (set via `em.fork({ signal })`) is applied automatically.
   * For per-call cancellation use the options-bag overload below.
   */
  async execute<T extends QueryResult | EntityData<AnyEntity> | EntityData<AnyEntity>[] = EntityData<AnyEntity>[]>(
    query: string | NativeQueryBuilder | RawQueryFragment,
    params?: any[] | Dictionary,
    method?: 'all' | 'get' | 'run',
    loggerContext?: LoggingOptions,
  ): Promise<T>;
  /**
   * Executes a raw SQL query with an options bag carrying `method`, `loggerContext`, `signal`,
   * `connectionType` and `inflightQueryAbortStrategy`. Per-call `signal` / `inflightQueryAbortStrategy` override
   * the fork-level defaults set via `em.fork({ signal })`. The current transaction context is
   * applied automatically.
   */
  async execute<T extends QueryResult | EntityData<AnyEntity> | EntityData<AnyEntity>[] = EntityData<AnyEntity>[]>(
    query: string | NativeQueryBuilder | RawQueryFragment,
    params: any[] | Dictionary,
    options: EmExecuteOptions,
  ): Promise<T>;
  async execute<T extends QueryResult | EntityData<AnyEntity> | EntityData<AnyEntity>[] = EntityData<AnyEntity>[]>(
    query: string | NativeQueryBuilder | RawQueryFragment,
    params: any[] | Dictionary = [],
    methodOrOptions: 'all' | 'get' | 'run' | EmExecuteOptions = 'all',
    loggerContext?: LoggingOptions,
  ): Promise<T> {
    const opts: EmExecuteOptions =
      typeof methodOrOptions === 'string' ? { method: methodOrOptions, loggerContext } : methodOrOptions;
    const context = this.getContext(false);
    // Per-field fallback to fork-level abort, matching `EntityManager.prepareOptions` semantics.
    const fork = context.getAbortOptions();
    const hasAbort = opts.signal != null || opts.inflightQueryAbortStrategy != null || fork != null;
    // Connection layer carries abort piggy-backed on `loggerContext`; merge only when needed.
    const merged: (LoggingOptions & Partial<AbortQueryOptions>) | undefined =
      hasAbort || opts.loggerContext ? { ...(opts.loggerContext as Dictionary | undefined) } : undefined;
    if (merged && hasAbort) {
      merged.signal = opts.signal ?? fork?.signal;
      merged.inflightQueryAbortStrategy = opts.inflightQueryAbortStrategy ?? fork?.inflightQueryAbortStrategy;
    }
    const transaction = context.getTransactionContext();
    // Resolve once so implicit RLS transactions and query execution use the same replica.
    const connection = context.getConnection(transaction ? 'write' : (opts.connectionType ?? 'write'));
    return context.withSessionContext(
      transaction,
      ctx => this.getDriver().execute(query, params, opts.method ?? 'all', ctx, merged, connection),
      connection,
    ) as Promise<T>;
  }

  /**
   * @inheritDoc
   */
  override async countBy<Entity extends object>(
    entityName: EntityName<Entity>,
    groupBy: EntityKey<Entity> | readonly EntityKey<Entity>[],
    options: CountByOptions<Entity> = {},
  ): Promise<Dictionary<number>> {
    const em = this.getContext(false) as SqlEntityManager;
    options = em.prepareOptions(options);
    const meta = em.getMetadata().find(entityName)!;
    const fields = Utils.asArray(groupBy);
    const { where: rawWhere, ...countOptions } = options;

    if (countOptions.having != null && typeof countOptions.having !== 'object') {
      throw ValidationError.invalidQueryCondition(countOptions.having);
    }

    await em.tryFlush(entityName, options);
    const where = await em.processWhere(entityName, rawWhere ?? ({} as FilterQuery<Entity>), options as any, 'read');

    // match `em.count()` semantics: an active transaction always wins over the requested connection type
    const connectionType = em.getTransactionContext() ? 'write' : options.connectionType;
    const qb = em.createQueryBuilder(meta.class, undefined, connectionType);
    qb.unsetFlag(QueryFlag.CONVERT_CUSTOM_TYPES);

    (qb as any)
      .select([...fields, raw('count(*) as cnt')])
      .where(where)
      .groupBy(fields as string[]);

    if (countOptions.having) {
      (qb as any).having(countOptions.having);
    }

    if (countOptions.schema) {
      qb.withSchema(countOptions.schema);
    }

    await qb.applyJoinedFilters(em, options.filters);

    const rows: any[] = await qb.execute('all', { mapResults: false });
    const results: Dictionary<number> = {};
    // an inline embeddable is selected as the columns of its properties, like in `QueryBuilder.prepareFields()`
    const embeddedColumns = (prop: EntityProperty): string[] =>
      Object.values(prop.embeddedProps).flatMap(child => {
        if (child.persist === false && !child.formula) {
          return [];
        }

        if (child.kind === ReferenceKind.EMBEDDED && !child.object) {
          return embeddedColumns(child);
        }

        return [child.fieldNames[0]];
      });
    const columns = fields.map(f => {
      const prop = meta.properties[f as EntityKey<Entity>];

      if (prop?.kind === ReferenceKind.EMBEDDED && !prop.object) {
        return Utils.unique(embeddedColumns(prop));
      }

      return prop?.fieldNames?.length ? prop.fieldNames : [f];
    });

    for (const row of rows) {
      const keyParts = columns.flatMap(cols => cols.map(col => String(row[col])));
      const key = keyParts.join(Utils.PK_SEPARATOR);
      results[key] = +row.cnt;
    }

    return results;
  }

  override getRepository<T extends object, U extends EntityRepository<T> = SqlEntityRepository<T>>(
    entityName: EntityName<T>,
  ): GetRepository<T, U> {
    return super.getRepository<T, U>(entityName);
  }

  protected override applyDiscriminatorCondition<Entity extends object>(
    entityName: EntityName<Entity>,
    where: FilterQuery<Entity>,
  ): FilterQuery<Entity> {
    // this is handled in QueryBuilder now for SQL drivers
    return where;
  }
}

type EntitiesFromManager<TEntityManager extends EntityManager<any>> =
  NonNullable<TEntityManager['~entities']> extends readonly any[]
    ? Extract<NonNullable<TEntityManager['~entities']>[number], EntitySchemaWithMeta>
    : never;

type AllEntitiesFromManager<TEntityManager extends EntityManager<any>> =
  NonNullable<TEntityManager['~entities']> extends readonly any[]
    ? NonNullable<TEntityManager['~entities']>[number]
    : never;
