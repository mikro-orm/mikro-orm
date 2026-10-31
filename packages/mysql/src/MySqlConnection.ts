import {
  CompiledQuery,
  type ControlledTransaction,
  type MysqlDialectConfig,
  type MysqlPool,
  type MysqlPoolConnection,
  MysqlDialect,
} from 'kysely';
import { createConnection, createPool, type Pool, type PoolOptions } from 'mysql2';
import { type Routine, type Transaction } from '@mikro-orm/core';
import {
  type ConnectionConfig,
  type Dictionary,
  Utils,
  ValidationError,
  parseJsonSafe,
  AbstractSqlConnection,
  type TransactionEventBroadcaster,
} from '@mikro-orm/sql';

/** MySQL database connection using the `mysql2` driver. */
export class MySqlConnection extends AbstractSqlConnection {
  // Kysely sends `cancel query`/`kill session` over this connection rather than over the pool, so an
  // abort doesn't have to wait for an idle pool connection — or, inside a transaction, for the very
  // query it is meant to cancel. Postgres gets one from its pool by default, mysql2 does not.
  static readonly #controlConnection = createConnection as unknown as MysqlDialectConfig['controlConnection'];

  #pool?: Pool;

  override async createKyselyDialect(overrides: PoolOptions): Promise<MysqlDialect> {
    const options = this.mapOptions(overrides);
    const password = options.password as ConnectionConfig['password'];
    const onCreateConnection = this.getOnCreateConnection(options.timezone);

    if (typeof password === 'function') {
      const initialPassword = await password();
      const innerPool = createPool({ ...options, password: initialPassword });
      // the wrapper below is a kysely-shaped shim, so expose the real mysql2 pool
      this.#pool = innerPool;

      // mysql2 reads pool.config.connectionConfig.password when creating new physical
      // connections, so updating it before getConnection() ensures fresh tokens are used.
      // Existing idle connections are already authenticated and unaffected, so we skip
      // the callback when the pool has a free connection to reuse.
      const pool: MysqlPool = {
        getConnection(cb: (error: unknown, connection: MysqlPoolConnection) => void) {
          const inner = innerPool as Dictionary;
          if ((inner._freeConnections?.length ?? 0) > 0) {
            innerPool.getConnection(cb as Parameters<Pool['getConnection']>[0]);
            return;
          }
          Promise.resolve(password())
            .then(pw => {
              (inner.config.connectionConfig as Dictionary).password = pw;
              innerPool.getConnection(cb as Parameters<Pool['getConnection']>[0]);
            })
            .catch(err => cb(err, undefined as unknown as MysqlPoolConnection));
        },
        end(cb: (error: unknown) => void) {
          innerPool.end(cb as Parameters<Pool['end']>[0]);
        },
      };

      return new MysqlDialect({
        pool,
        controlConnection: MySqlConnection.#controlConnection,
        onCreateConnection,
        onReserveConnection: this.options.onReserveConnection ?? this.config.get('onReserveConnection'),
      });
    }

    this.#pool = createPool(options);

    return new MysqlDialect({
      pool: this.#pool as any,
      controlConnection: MySqlConnection.#controlConnection,
      onCreateConnection,
      onReserveConnection: this.options.onReserveConnection ?? this.config.get('onReserveConnection'),
    });
  }

  /**
   * `mysql2` uses the `timezone` option only to convert `Date` values on the client, so the session
   * time zone (and with it `now()` or `current_timestamp` defaults) would still follow the server.
   * Pin it on every new connection, before the user-provided `onCreateConnection` hook runs.
   */
  private getOnCreateConnection(timezone?: string): MysqlDialectConfig['onCreateConnection'] {
    const hook = this.options.onCreateConnection ?? this.config.get('onCreateConnection');
    const sessionTimezone = timezone === 'Z' ? '+00:00' : timezone;

    if (!sessionTimezone || sessionTimezone === 'local') {
      return hook;
    }

    return async connection => {
      await connection.executeQuery(CompiledQuery.raw('set time_zone = ?', [sessionTimezone]));
      await hook?.(connection);
    };
  }

  /** Returns the `mysql2` connection pool backing this connection. */
  override async getNativeClient(): Promise<Pool> {
    await this.ensureConnection();
    return this.requireNativeClient(this.#pool);
  }

  mapOptions(overrides: PoolOptions): PoolOptions {
    const ret = { ...this.getConnectionOptions() } as PoolOptions;
    const pool = this.config.get('pool');
    ret.connectionLimit = pool?.max;
    ret.idleTimeout = pool?.idleTimeoutMillis;

    // mysql2 only runs idle cleanup when `maxIdle < connectionLimit`; its default has
    // them equal, so `idleTimeout` alone is a no-op. When the user opts into idle
    // cleanup via `pool.idleTimeoutMillis`, default `maxIdle` to `pool.min ?? 0` so
    // idle connections actually drain. A misconfigured `pool.min > pool.max` is
    // clamped below `pool.max` so cleanup still runs. Explicit `driverOptions.maxIdle`
    // still wins because `overrides` is merged in last.
    if (pool?.idleTimeoutMillis != null) {
      const min = pool.min ?? 0;
      const max = pool.max;
      ret.maxIdle = max != null && min > max ? Math.max(0, max - 1) : min;
    }

    if (this.config.get('multipleStatements')) {
      ret.multipleStatements = this.config.get('multipleStatements');
    }

    if (this.config.get('forceUtcTimezone')) {
      ret.timezone = 'Z';
    }

    if (this.config.get('timezone')) {
      ret.timezone = this.config.get('timezone');
    }

    // `clientUrl` is split into separate options, so the `ssl` param from its query string needs to be mapped too
    const params = new URL(this.options.clientUrl ?? this.config.get('clientUrl')!).searchParams;
    const unsupported = [...params.keys()].find(key => /^ssl-?mode$/i.test(key));

    if (unsupported) {
      throw new ValidationError(
        `The \`${unsupported}\` parameter in \`clientUrl\` is not supported by the MySQL driver, use the \`ssl\` parameter or \`driverOptions\` instead.`,
      );
    }

    const ssl = params.get('ssl');

    if (ssl != null) {
      ret.ssl = parseJsonSafe(ssl);
    }

    ret.supportBigNumbers = true;
    ret.dateStrings = true;
    // mysql2 3.23+ parses mariadb JSON columns via extended metadata, but the mariadb
    // platform converts them on its own, so keep them as strings there.
    ret.jsonStrings = !this.platform.convertsJsonAutomatically();

    return Utils.mergeConfig(ret, overrides);
  }

  override async callRoutine<T>(routine: Routine, args: Record<string, unknown> = {}, ctx?: Transaction): Promise<T> {
    if (routine.type === 'function') {
      return this.callRoutineFunction(routine, args, ctx);
    }

    const name = this.platform.quoteIdentifier(routine.name);

    const callPlaceholders: string[] = [];
    const callValues: unknown[] = [];
    const outVarParams: { name: string; varName: string; param: (typeof routine.params)[number] }[] = [];

    routine.params.forEach((p, i) => {
      if (p.direction === 'in') {
        callPlaceholders.push('?');
        callValues.push(this.convertRoutineInbound(args[p.name as string], p));
        return;
      }

      const varName = `@_mikro_orm_routine_${i}`;
      outVarParams.push({ name: p.name as string, varName, param: p });
      callPlaceholders.push(varName);
    });

    // MySQL `@var`s are connection-scoped, so SET + CALL + SELECT must share one physical
    // connection — wrap in an implicit transaction when the caller didn't supply one.
    const needsConnectionAffinity = outVarParams.length > 0 && !ctx;
    const runSteps = async (sharedCtx: Transaction | undefined): Promise<T> => {
      for (let i = 0; i < routine.params.length; i++) {
        const p = routine.params[i];
        if (p.direction === 'inout') {
          const varName = `@_mikro_orm_routine_${i}`;
          await this.execute(
            `set ${varName} := ?`,
            [this.convertRoutineInbound(args[p.name as string], p)],
            'run',
            sharedCtx,
          );
        }
      }

      // mysql2 trails the result sets with an OK packet (non-array); filter to row arrays.
      const callResult = (await this.execute(
        `call ${name}(${callPlaceholders.join(', ')})`,
        callValues,
        'all',
        sharedCtx,
      )) as unknown[];
      const resultSets = callResult.filter(Array.isArray) as Dictionary[][];

      if (outVarParams.length > 0) {
        const selectClause = outVarParams
          .map(o => `${o.varName} as ${this.platform.quoteIdentifier(o.name)}`)
          .join(', ');
        const rows = (await this.execute(`select ${selectClause}`, [], 'all', sharedCtx)) as Dictionary[];
        this.applyRoutineOutParams(
          rows[0] ?? {},
          outVarParams.map(o => o.param),
          args,
        );
      }

      return (resultSets.length > 0 ? resultSets : undefined) as T;
    };

    if (needsConnectionAffinity) {
      return this.transactional(trx => runSteps(trx));
    }

    return runSteps(ctx);
  }

  override async commit(
    ctx: ControlledTransaction<any, any>,
    eventBroadcaster?: TransactionEventBroadcaster,
  ): Promise<void> {
    if (!ctx.isRolledBack && 'savepointName' in ctx) {
      if ('failedSavepointRollback' in ctx) {
        throw ctx.failedSavepointRollback;
      }

      try {
        await ctx.releaseSavepoint(ctx.savepointName as string).execute();
      } catch (e: any) {
        /* v8 ignore next */
        // https://github.com/knex/knex/issues/805
        if (e.errno !== 1305) {
          throw e;
        }
      }

      return this.logQuery(this.platform.getReleaseSavepointSQL(ctx.savepointName as string));
    }

    await super.commit(ctx, eventBroadcaster);
  }
}
