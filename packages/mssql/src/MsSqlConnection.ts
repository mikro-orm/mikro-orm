import {
  AbstractSqlConnection,
  type ConnectionConfig,
  DatabaseSchema,
  type TransactionEventBroadcaster,
  Utils,
} from '@mikro-orm/sql';
import {
  type AbortableOperationOptions,
  type ControlledTransaction,
  type DatabaseConnection,
  type Driver,
  MssqlDialect,
  type MssqlDialectConfig,
} from 'kysely';
import { type Dictionary, type Routine, type Transaction, ValidationError } from '@mikro-orm/core';
import type { ConnectionConfiguration } from 'tedious';
import * as Tedious from 'tedious';
import * as Tarn from 'tarn';

/**
 * Kysely's `MssqlDialect` has no native `onReserveConnection` hook, so we wrap the
 * driver's `acquireConnection` to fire it on every pool checkout (e.g. to set the
 * session context for row-level security).
 */
class MsSqlReserveDialect extends MssqlDialect {
  readonly #onReserveConnection?: (connection: unknown) => Promise<void>;

  constructor(config: MssqlDialectConfig, onReserveConnection?: (connection: unknown) => Promise<void>) {
    super(config);
    this.#onReserveConnection = onReserveConnection;
  }

  override createDriver(): Driver {
    const driver = super.createDriver();
    const onReserveConnection = this.#onReserveConnection;

    if (!onReserveConnection) {
      return driver;
    }

    const acquireConnection = driver.acquireConnection.bind(driver);
    driver.acquireConnection = async (options?: AbortableOperationOptions): Promise<DatabaseConnection> => {
      const connection = await acquireConnection(options);
      await onReserveConnection(connection);

      return connection;
    };

    return driver;
  }
}

/**
 * Microsoft SQL Server database connection using the `tedious` driver.
 *
 * There is no `getNativeClient()` here: tedious has no long-lived client object, and the pool
 * kysely builds holds its own connection wrappers rather than tedious ones. Reach individual
 * `Tedious.Connection`s through the `onCreateConnection`/`onReserveConnection` hooks instead.
 */
export class MsSqlConnection extends AbstractSqlConnection {
  override createKyselyDialect(overrides: ConnectionConfiguration): MssqlDialect {
    const options = this.mapOptions(overrides);
    const poolOptions = Utils.mergeConfig(
      {
        min: 0,
        max: 10,
      },
      this.config.get('pool'),
    );
    const password = options.authentication?.options?.password as ConnectionConfig['password'];
    const onCreateConnection = this.options.onCreateConnection ?? this.config.get('onCreateConnection');
    const onReserveConnection = this.options.onReserveConnection ?? this.config.get('onReserveConnection');

    const connections = new WeakMap<object, Tedious.Connection>();
    let pending: Tedious.Connection;

    // Kysely validates with a `select 1` on every checkout, a state check is enough.
    class Pool<T> extends Tarn.Pool<T> {
      constructor(poolOptions: ConstructorParameters<typeof Tarn.Pool<T>>[0]) {
        const create = poolOptions.create as () => Promise<T>;
        super({
          ...poolOptions,
          create: async () => {
            options.authentication!.options.password = typeof password === 'function' ? await password() : password;
            const connection = new Tedious.Connection(options);
            /* v8 ignore next */
            await onCreateConnection?.(connection);
            // kysely calls the `connectionFactory` synchronously
            pending = connection;
            const resource = await create();
            connections.set(resource as object, connection);

            return resource;
          },
          validate: resource => !connections.get(resource as object)!.closed,
        });
      }
    }

    return new MsSqlReserveDialect(
      {
        tarn: { ...Tarn, Pool, options: poolOptions },
        tedious: { ...Tedious, connectionFactory: () => pending },
      },
      onReserveConnection,
    );
  }

  private mapOptions(overrides: ConnectionConfiguration): ConnectionConfiguration {
    const options = this.getConnectionOptions();
    const ret = {
      authentication: {
        options: {
          password: options.password,
          userName: options.user,
        },
        type: 'default',
      },
      options: {
        database: options.database,
        port: options.port,
        enableArithAbort: true,
        fallbackToDefaultDb: true,
        useUTC: this.config.get('forceUtcTimezone', false),
        encrypt: false,
        // tedious defaults to 15s, which is the only query timeout among the supported drivers
        requestTimeout: 60_000,
      },
      server: options.host!,
    } as ConnectionConfiguration;

    /* v8 ignore next */
    if (ret.server.includes('\\')) {
      const [host, ...name] = ret.server.split('\\');
      ret.server = host;
      ret.options!.instanceName = name.join('\\');
      delete ret.options!.port;
    }

    // `clientUrl` is split into separate options, so the TLS params from its query string need to be mapped too
    const params = new URL(this.options.clientUrl ?? this.config.get('clientUrl')!).searchParams;

    for (const [key, value] of params) {
      const option = (['encrypt', 'trustServerCertificate'] as const).find(o => o.toLowerCase() === key.toLowerCase());

      if (!option) {
        continue;
      }

      const allowed = option === 'encrypt' ? ['true', 'false', 'strict'] : ['true', 'false'];
      const normalized = value.toLowerCase();

      if (!allowed.includes(normalized)) {
        throw new ValidationError(
          `Invalid value '${value}' for the \`${option}\` parameter in \`clientUrl\`, use one of ${allowed.join(', ')}.`,
        );
      }

      (ret.options as Dictionary)[option] = normalized === 'strict' ? normalized : normalized === 'true';
    }

    return Utils.mergeConfig(ret, overrides);
  }

  override async callRoutine<T>(routine: Routine, args: Record<string, unknown> = {}, ctx?: Transaction): Promise<T> {
    if (routine.type === 'function') {
      return this.callRoutineFunction(routine, args, ctx);
    }

    // MSSQL scalar UDF calls must be schema-qualified — `select sql_hash(...)` fails to parse.
    const schema = routine.schema ?? this.platform.getDefaultSchemaName() ?? 'dbo';
    const qualified = `${this.platform.quoteIdentifier(schema)}.${this.platform.quoteIdentifier(routine.name)}`;

    // T-SQL session variables don't persist across execute() calls (different pool connections),
    // so DECLARE/SET/EXEC/SELECT must go through as a single batch.
    const declareLines: string[] = [];
    const setLines: string[] = [];
    const setValues: unknown[] = [];
    const callArgs: string[] = [];
    const inValues: unknown[] = [];
    const outVars: { name: string; varName: string; param: (typeof routine.params)[number] }[] = [];

    routine.params.forEach((p, i) => {
      if (p.direction === 'in') {
        callArgs.push('?');
        inValues.push(this.convertRoutineInbound(args[p.name as string], p));
        return;
      }

      const varName = `@_mikro_orm_routine_${i}`;
      // Logical aliases like `'string'`/`'number'` aren't valid T-SQL types — translate them
      // through the platform's type system, matching the DDL side in `DatabaseSchema`.
      const declType = DatabaseSchema.resolveRoutineColumnType(p.type, this.platform);
      declareLines.push(`declare ${varName} ${declType}`);
      outVars.push({ name: p.name as string, varName, param: p });

      if (p.direction === 'inout') {
        setLines.push(`set ${varName} = ?`);
        setValues.push(this.convertRoutineInbound(args[p.name as string], p));
      }

      callArgs.push(`${varName} output`);
    });

    const allValues = [...setValues, ...inValues];
    const batch = [...declareLines, ...setLines, `exec ${qualified} ${callArgs.join(', ')}`];

    if (outVars.length > 0) {
      const selectClause = outVars.map(o => `${o.varName} as ${this.platform.quoteIdentifier(o.name)}`).join(', ');
      batch.push(`select ${selectClause}`);
    }

    const rows = (await this.execute(batch.join('; '), allValues, 'all', ctx)) as Dictionary[];

    if (outVars.length === 0) {
      // A procedure can still return result sets via SELECT without declaring OUT params —
      // surface those rows instead of discarding them. Pure-DML procedures yield no rows.
      return (rows.length > 0 ? rows : undefined) as T;
    }

    this.applyRoutineOutParams(
      rows[0] ?? {},
      outVars.map(o => o.param),
      args,
    );

    return undefined as T;
  }

  override async commit(
    ctx: ControlledTransaction<any, any>,
    eventBroadcaster?: TransactionEventBroadcaster,
  ): Promise<void> {
    if ('savepointName' in ctx) {
      if (!ctx.isRolledBack && 'failedSavepointRollback' in ctx) {
        throw ctx.failedSavepointRollback;
      }

      return;
    }

    return super.commit(ctx, eventBroadcaster);
  }

  protected override transformRawResult<T>(res: any, method: 'all' | 'get' | 'run'): T {
    const lastRow = res.rows.at(-1);
    const hasOutputCount = lastRow && '__mikro_orm_row_count__' in lastRow && Object.keys(lastRow).length === 1;
    const outputRows = hasOutputCount ? res.rows.slice(0, -1) : res.rows;
    if (method === 'get') {
      return outputRows[0];
    }

    if (method === 'all') {
      return outputRows;
    }

    const hasEmptyCount = lastRow && Object.keys(lastRow).length === 1 && '' in lastRow;
    const count = hasOutputCount ? lastRow.__mikro_orm_row_count__ : hasEmptyCount ? lastRow[''] : res.numAffectedRows;
    const rows = hasEmptyCount ? outputRows.slice(0, -1) : outputRows;

    return {
      affectedRows: Number(count),
      row: rows[0],
      rows,
    } as unknown as T;
  }
}
