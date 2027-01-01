---
title: Configuration
---

## Entity Discovery

You can either provide array of entity instances via `entities`, or let the ORM look up your entities in selected folders.

```ts
MikroORM.init({
  entities: [Author, Book, Publisher, BookTag],
});
```

You can also use folder based discovery by providing list of paths to the entities you want to discover (globs are supported as well). This way you also need to specify `entitiesTs`, where you point the paths to the TS source files instead of the JS compiled files (see more at [Metadata Providers](./metadata-providers.md)).

> The `entitiesTs` option is used when running the app in TypeScript mode (e.g. via `tsx` or `swc`), as the ORM needs to discover the TS files. Always specify this option if you use folder/file based discovery.

```ts
MikroORM.init({
  entities: ['./dist/modules/users/entities', './dist/modules/projects/entities'],
  entitiesTs: ['./src/modules/users/entities', './src/modules/projects/entities'],
  // optionally you can override the base directory (defaults to `process.cwd()`)
  baseDir: process.cwd(),
});
```

> Be careful when overriding the `baseDir` with dynamic values like `__dirname`, as you can end up with valid paths from dev mode, but invalid paths from production build. Ideally you should keep the default of `process.cwd()` there to always have the same base path regardless of how you run the app.

> You can also use the `mikro-orm discovery:export` CLI command to generate a barrel file with all entity imports from your source files. This works as a middle ground between folder-based discovery and manual entity arrays — see [Folder-based Discovery](./folder-based-discovery.md#generating-a-barrel-file-with-discoveryexport) for details.

By default, the base `MetadataProvider` is used, which reads types from the entity definitions. To read them via `reflect-metadata` with legacy decorators, use `ReflectMetadataProvider` from `@mikro-orm/decorators/legacy`. You can also use `TsMorphMetadataProvider` by installing `@mikro-orm/reflection`. This provider will analyse your entity source files (or `.d.ts` type definition files). With TypeScript 7.1 or newer, `TypeScriptMetadataProvider` from `@mikro-orm/core/ts-reflection` does the same without the extra package. If you aim to use plain JavaScript instead of TypeScript, use `EntitySchema`.

> You can also implement your own metadata provider and use it instead. To do so, extend the `MetadataProvider` class.

```ts
import { MikroORM } from '@mikro-orm/core';
import { TsMorphMetadataProvider } from '@mikro-orm/reflection';

MikroORM.init({
  metadataProvider: TsMorphMetadataProvider,
});
```

There are also some additional options how you can adjust the discovery process:

```ts
MikroORM.init({
  discovery: {
    // by default, discovery throws when no entity is processed
    warnWhenNoEntities: false,
    // by default, discovery throws when duplicate table names are found
    checkDuplicateTableNames: false, 
    // by default, discovery throws when duplicate field names are found
    checkDuplicateFieldNames: false,
    // by default, discovery throws when composite primary keys are marked as `persist: false`
    checkNonPersistentCompositeProps: false,
    // by default, default values are inferred from property initializers (if it's possible to invoke the constructor without parameters)
    inferDefaultValues: false, 
  },
});
```

Read more about this in [Metadata Providers](./metadata-providers.md) sections.

### Adjusting default type mapping

You can alter how the ORM picks the default mapped type representation based on the inferred type of property. One example is a mapping of `foo: string` to `varchar(255)`. If you wanted to change this default to a `text` type in postgres, you can use the `discover.getMappedType` callback:

```ts
import { MikroORM, Platform, Type } from '@mikro-orm/core';

const orm = await MikroORM.init({
  discovery: {
    getMappedType(type: string, platform: Platform) {
      // override the mapping for string properties only
      if (type === 'string') {
        return Type.getType(TextType);
      }

      return platform.getDefaultMappedType(type);
    },
  },
});
```

### `onMetadata` hook

Sometimes you might want to alter some behavior of the ORM on metadata level. You can use the `onMetadata` hook to modify the metadata. Let's say you want to use your entities with different drivers, and you want to use some driver specific feature. Using the `onMetadata` hook, you can modify the metadata dynamically to fit the drivers requirements.

The hook will be executed before the internal process of filling defaults, so you can think of it as modifying the property options in your entity definitions, they will be respected e.g. when inferring the column type.

> The hook can be async, but it will be awaited only if you use the async `MikroORM.init()` method, not with the `MikroORM` constructor directly.

```ts
import { EntityMetadata, MikroORM, Platform } from '@mikro-orm/sqlite';

const orm = await MikroORM.init({
  // ...
  discovery: {
    onMetadata(meta: EntityMetadata, platform: Platform) {
      // sqlite driver does not support schemas
      delete meta.schema;
    },
  },
});
```

Alternatively, you can also use the `afterDiscovered` hook, which is fired after the discovery process ends. You can access all the metadata there, and add or remove them as you wish.

```ts
import { EntityMetadata, MikroORM, Platform } from '@mikro-orm/sqlite';

const orm = await MikroORM.init({
  // ...
  discovery: {
    afterDiscovered(storage: MetadataStorage) {
      // ignore FooBar entity in schema generator
      storage.reset('FooBar');
    },
  },
});
```

## Extensions

The ORM extensions like `SchemaGenerator`, `Migrator` or `EntityGenerator` can be registered via the `extensions` config option. This allows the shortcuts like `orm.migrator` to be available without dynamically requiring those dependencies or specifying them as optional peer dependencies (both of those things cause issues with various bundling tools like Webpack, or those used in Remix or Next.js).

```ts
import { defineConfig } from '@mikro-orm/postgresql';
import { Migrator } from '@mikro-orm/migrations';
import { EntityGenerator } from '@mikro-orm/entity-generator';
import { SeedManager } from '@mikro-orm/seeder';

export default defineConfig({
  dbName: 'test',
  extensions: [Migrator, EntityGenerator, SeedManager],
});
```

> The `SchemaGenerator` (as well as `MongoSchemaGenerator`) is registered automatically as it does not require any 3rd party dependencies to be installed.

Since v6.3, the extensions are again checked dynamically if not explicitly registered, so it should be enough to have the given package (e.g. `@mikro-orm/seeder`) installed.

## Driver

To select driver, you can either use `type` option, or provide the driver class reference.

| type         | driver name        | dependency       | note                        |
|--------------|--------------------|------------------|-----------------------------|
| `mongo`      | `MongoDriver`      | `mongodb`        | -                           |
| `mysql`      | `MySqlDriver`      | `mysql2`         | compatible with MariaDB     |
| `mariadb`    | `MariaDbDriver`    | `mariadb`        | compatible with MySQL       |
| `postgresql` | `PostgreSqlDriver` | `pg`             | compatible with CockroachDB |
| `mssql`      | `MsSqlDriver`      | `tedious`        | -                           |
| `oracledb`   | `OracleDriver`     | `oracledb`       | -                           |
| `sqlite`     | `SqliteDriver`     | `better-sqlite3` | -                           |
| `libsql`     | `LibSqlDriver`     | `libsql`         | -                           |
| `sql-js`     | `SqlJsDriver`      | `sql.js`         | in-memory SQLite in WASM    |

> Driver and connection implementations are not directly exported from `@mikro-orm/core` module. You can import them from the driver packages (e.g. `import { PostgreSqlDriver } from '@mikro-orm/postgresql'`).

> You can pass additional options to the underlying driver (e.g. `mysql2`) via `driverOptions`. The object will be deeply merged, overriding all internally used options.

```ts
import { MySqlDriver } from '@mikro-orm/mysql';

MikroORM.init({
  driver: MySqlDriver,
  driverOptions: { timezone: '+02:00' },
});
```

For SQL drivers, you can also use `driverOptions` to pass an existing Kysely instance or a Kysely dialect directly (or a function returning one of those):

```ts
// Reusing an existing Kysely instance
const db = orm.em.getKysely();

MikroORM.init({
  driverOptions: db,
  // or as a function
  driverOptions: () => db,
});

// Using a custom Kysely dialect
MikroORM.init({
  driverOptions: () => orm.driver.getConnection().createKyselyDialect({}),
});
```

For MongoDB, you can pass an existing `MongoClient` instance directly (or a function returning one):

```ts
const mongo = orm.em.getConnection().getClient();

MikroORM.init({
  driver: MongoDriver,
  driverOptions: mongo,
  // or as a function
  driverOptions: () => mongo,
});
```

### Accessing the native client

`getNativeClient()` returns the client the connection drives, for vendor APIs MikroORM does not wrap. Each driver narrows the return type to its own client:

```ts
const pool = await orm.em.getConnection().getNativeClient(); // pg Pool on postgresql
```

| Driver                   | Returns                                     |
| ------------------------ | ------------------------------------------- |
| `postgresql`             | `Pool` from `pg`                            |
| `mysql`, `mariadb`       | `Pool` from `mysql2`                        |
| `sqlite`                 | `Database` from `better-sqlite3`            |
| `libsql`                 | `Database` from `libsql`                    |
| `pglite`                 | `PGlite` from `@electric-sql/pglite`        |
| `sql-js`                 | `SqlJsNativeDatabase` from `@mikro-orm/sql-js` |
| `oracledb`               | `Pool` from `oracledb`                      |
| `mongodb`                | `MongoClient` (same as `getClient()`)       |

It throws on `mssql`, which has no long-lived native client — use the `onCreateConnection`/`onReserveConnection` hooks to reach `tedious` connections. It also throws when you supplied a ready-made Kysely instance or dialect via `driverOptions`, since the driver never creates a client of its own in that case.

The client's lifecycle belongs to the ORM, so leave closing it to `orm.close()` unless you provided it yourself. For the Kysely query builder rather than the vendor client, use [`getClient()`](./kysely.md).

> You can also set the timezone directly in the ORM configuration:
>
> ```ts
> MikroORM.init({
>   timezone: '+02:00',
> });
> ```

## Connection

Each platform (driver) provides default connection string, you can override it as a whole through `clientUrl`, or partially through one of following options:

```ts
export interface ConnectionOptions {
  dbName?: string;
  name?: string; // for logging only (when replicas are used)
  clientUrl?: string;
  host?: string;
  port?: number;
  user?: string;
  password?: string | (() => string | Promise<string>);
  charset?: string;
  multipleStatements?: boolean; // for mysql driver
  pool?: PoolConfig;
  attachDatabases?: { name: string; path: string }[]; // SQLite/libSQL only
}
```

Following table shows default client connection strings:

| type         | default connection url                 |
| ------------ | -------------------------------------- |
| `mongo`      | `mongodb://127.0.0.1:27017`            |
| `mysql`      | `mysql://root@127.0.0.1:3306`          |
| `mariadb`    | `mysql://root@127.0.0.1:3306`          |
| `postgresql` | `postgresql://postgres@127.0.0.1:5432` |

The `clientUrl` is split into the separate connection options rather than passed to the database client as is, so only some of its query parameters are used: `schema`, the TLS parameters supported by `pg` (e.g. `sslmode`) in PostgreSQL, `ssl` in MySQL and MariaDB (`sslmode` is not supported there and throws), and `encrypt` and `trustServerCertificate` in MSSQL. Use `driverOptions` for anything else.

The MSSQL driver connects with `encrypt: false` unless told otherwise (`tedious` itself defaults to `true`). To encrypt the connection, use the `encrypt` parameter in `clientUrl`, or `driverOptions: { options: { encrypt: true } }`.

### MySQL authentication without TLS

MySQL 8+ users with the default `caching_sha2_password` plugin sometimes need the server's RSA public key to log in, e.g. on the first connection after a server restart. Fetching that key over a connection without TLS lets anyone on the network path swap it and recover the password, so the `mysql2` driver refuses it by default and the connection fails with `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`. Connect over TLS (`ssl` option) or a unix socket, provide the trusted key via `driverOptions.serverPublicKey`, or, on a trusted network, opt in to the retrieval:

```ts
MikroORM.init({
  driverOptions: { allowPublicKeyRetrieval: true },
});
```

### Read Replicas

To set up read replicas, you can use `replicas` option. You can provide only those parts of the `ConnectionOptions` interface, they will be used to override the `master` connection options.

```ts
MikroORM.init({
  dbName: 'my_db_name',
  user: 'write-user',
  host: 'master.db.example.com',
  port: 3306,
  replicas: [
    { user: 'read-user-1', host: 'read-1.db.example.com', port: 3307 },
    { user: 'read-user-2', host: 'read-2.db.example.com', port: 3308 },
    { user: 'read-user-3', host: 'read-3.db.example.com', port: 3309 },
  ],
});
```

Read more about this in [Installation](./quick-start.md) and [Read Connections](./read-connections.md) sections.

### Attached Databases (SQLite)

SQLite and libSQL drivers support attaching additional database files to a single connection via the `attachDatabases` option. Each attached database acts as a separate schema, allowing you to organize entities across multiple database files.

Read more about this in [Using Multiple Schemas](./multiple-schemas.md#sqlite-attach-database) section.

### Using short-lived tokens

Many cloud providers include alternative methods for connecting to database instances using short-lived authentication tokens. MikroORM supports dynamic passwords via a callback function, either synchronous or asynchronous. The callback function must resolve to a string.

```ts
MikroORM.init({
  dbName: 'my_db_name',
  password: async () => someCallToGetTheToken(),
});
```

### Connection reserve hook

`onReserveConnection` is awaited every time a connection is acquired from the pool, before any query runs on it. It can be combined with `AsyncLocalStorage` to set request-scoped session variables before each query.

:::info

For PostgreSQL row level security you no longer need to hand-roll this — the ORM manages session variables natively via `em.fork({ session })` and the `sessionContext` option, see the [Row Level Security](./row-level-security.md) guide.

:::

It is supported by the PostgreSQL, MySQL/MariaDB, and MSSQL drivers; other drivers (SQLite, libSQL, Oracle) ignore it. For PostgreSQL and MySQL/MariaDB it is forwarded to Kysely's dialect; for MSSQL the hook runs on every checkout from the `tedious` pool. The example below uses PostgreSQL syntax — adapt the statement to your driver (e.g. `sp_set_session_context` on MSSQL).

```ts
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { CompiledQuery, type DatabaseConnection } from 'kysely';

MikroORM.init({
  driver: PostgreSqlDriver,
  onReserveConnection: async connection => {
    const db = connection as DatabaseConnection;
    const tenantId = getTenantIdFromContext();

    await db.executeQuery(
      CompiledQuery.raw('select set_config($1, $2, false)', ['app.current_tenant_id', tenantId ?? '']),
    );
  },
});
```

### `onQuery` hook and observability

Sometimes you might want to alter the generated queries. One use case for that might be adding contextual query hints to allow observability. Before a more native approach is added to the ORM, you can use the `onQuery` hook to modify all the queries by hand. The hook will be fired for every query before its execution.

```ts
import { AsyncLocalStorage } from 'node:async_hooks';

const ctx = new AsyncLocalStorage();

// provide the necessary data to the store in some middleware
app.use((req, res, next) => {
  const store = { endpoint: req.url };
  ctx.run(store, next);
});

MikroORM.init({
  onQuery: (sql: string, params: unknown[]) => {
    const store = ctx.getStore();

    if (!store) {
      return sql;
    }

    // your function that generates the necessary query hint
    const hint = createQueryHint(store);

    return sql + hint;
  },
});
```

## Naming Strategy

When mapping your entities to database tables and columns, their names will be defined by naming strategy. There are 3 basic naming strategies you can choose from:

- `UnderscoreNamingStrategy` - default of all SQL drivers
- `MongoNamingStrategy` - default of `MongoDriver`
- `EntityCaseNamingStrategy` - uses unchanged entity and property names

> You can also define your own custom `NamingStrategy` implementation.

```ts
MikroORM.init({
  namingStrategy: EntityCaseNamingStrategy,
});
```

Read more about this in [Naming Strategy](./naming-strategy.md) section.

## Auto-join of 1:1 owners

By default, owning side of 1:1 relation will be auto-joined when you select the inverse side so you can have the reference to it. You can disable this behaviour via `autoJoinOneToOneOwner` configuration toggle.

```ts
MikroORM.init({
  autoJoinOneToOneOwner: false,
});
```

## Auto-join of M:1 and 1:1 relations with filters

Since v6, filters are applied to the relations too, as part of `JOIN ON` condition. If a filter exists on a M:1 or 1:1 relation target, such an entity will be automatically joined, and when the foreign key is defined as `NOT NULL`, it will result in an `INNER JOIN` rather than `LEFT JOIN`. This is especially important for implementing soft deletes via filters, as the foreign key might point to a soft-deleted entity. When this happens, the automatic `INNER JOIN` will result in such a record not being returned at all. You can disable this behavior via `autoJoinRefsForFilters` ORM option.

```ts
MikroORM.init({
  autoJoinRefsForFilters: false,
});
```

## Forcing UTC Timezone

The `forceUtcTimezone` option forces `Date` values to be stored in UTC for datetime columns without timezone. It works for MySQL (`datetime` type), PostgreSQL (`timestamp` type), and MSSQL (`datetime`/`datetime2` types). SQLite stores dates as numeric timestamps, which are inherently timezone-agnostic.

With MySQL and MariaDB, the ORM also sets the session time zone (`SET time_zone`) on every new connection, so values the database computes on its own, such as `now()` or a `current_timestamp` column default, use the same time zone as values written from JavaScript. This applies to both `forceUtcTimezone` and the `timezone` option.

This option is enabled by default since v7. To disable it and store dates in local timezone:

```ts
MikroORM.init({
  forceUtcTimezone: false,
});
```

## Mapping `null` values to `undefined`

By default `null` values from nullable database columns are hydrated as `null`. Using `forceUndefined` you can tell the ORM to convert those `null` values to `undefined` instead.

```ts
MikroORM.init({
  forceUndefined: true,
});
```

The option can also be set per entity via `@Entity({ forceUndefined: true })`, `new EntitySchema({ forceUndefined: true })` or `defineEntity({ forceUndefined: true })`, which takes precedence over the global value. With decorators and `EntitySchema`, you declare the property types yourself, so type such properties as `name?: string` instead of `name?: string | null`. With `defineEntity`, the option also [drops `null` from the inferred types](./define-entity.md#nullable-properties-and-forceundefined).

```ts
@Entity({ forceUndefined: true })
class Author {

  @PrimaryKey()
  id!: number;

  @Property({ nullable: true })
  name?: string; // hydrated as `undefined` when the column is `NULL`

}
```

## Initializing nullable properties to `null`

By default, nullable properties that are not provided in `em.create()` data remain `undefined` on the entity object. This can lead to a mismatch between the runtime value (`undefined`) and what the database returns after loading (`null`).

With `initNullableProperties` enabled, nullable properties are initialized to `null` (or `undefined` when `forceUndefined` is set) during `em.create()`. Properties with explicit `default`, `defaultRaw`, or `onCreate` are not affected.

```ts
MikroORM.init({
  initNullableProperties: true,
});
```

## Ignoring `undefined` values in Find Queries

The ORM will treat explicitly defined `undefined` values in your `em.find()` queries as `null`s. If you want to ignore them instead, use `ignoreUndefinedInQuery` option:

```ts
MikroORM.init({
  ignoreUndefinedInQuery: true,
});

// resolves to `em.find(User, {})`
await em.find(User, { email: undefined, profiles: { foo: undefined } });
```

## Serialization of new entities

After flushing a new entity, all relations are marked as populated, just like if the entity was loaded from the db. This aligns the serialized output of `e.toJSON()` of a loaded entity and just-inserted one.

This behaviour can be disabled via `populateAfterFlush: false`, which would result in the serialized form containing only FKs for relations.

```ts
MikroORM.init({
  populateAfterFlush: false,
});
```

## Population where condition

> This applies only to SELECT_IN strategy, as JOINED strategy implies the inference.

When you use populate hints in `em.find()` and similar methods, by default all related entities are populated. Consider the following example - it would find all authors that have books with given IDs, and populate their books collection with **all** books, not just those matching the condition:

```ts
// finds authors with books 1, 2, 3 - but populates ALL their books
const a = await em.find(Author, { books: [1, 2, 3] }, { populate: ['books'] });
```

If you wanted to populate only the books that match the filter condition, you can use `PopulateHint.INFER`:

```ts
// finds authors with books 1, 2, 3 - and populates ONLY those books
const a = await em.find(Author, { books: [1, 2, 3] }, {
  populate: ['books'],
  populateWhere: PopulateHint.INFER,
});
```

This behaviour is configurable both globally and locally via `populateWhere` option. Globally you can specify one of `PopulateHint.ALL` (default) and `PopulateHint.INFER`. Locally (via `FindOptions`) you can also specify custom where condition that will be passed to `em.populate()` call.

```ts
MikroORM.init({
  populateWhere: PopulateHint.INFER, // infer populate condition from the filter
});
```

## Custom Hydrator

Hydrator is responsible for assigning values from the database to entities. You can implement your custom `Hydrator` (by extending the abstract `Hydrator` class):

```ts
MikroORM.init({
  hydrator: MyCustomHydrator,
});
```

## Pre-compiled Functions

MikroORM uses `new Function()` at runtime to generate optimized hydration, comparison, and serialization functions. Some runtimes (e.g. Cloudflare Workers) prohibit this. You can pre-compile these functions ahead of time using the CLI:

```bash
npx mikro-orm compile
```

This generates a `compiled-functions.js` file next to your ORM config. Then pass it to your config:

```ts
import compiledFunctions from './compiled-functions.js';

export default defineConfig({
  compiledFunctions,
});
```

Use the `--out` option to customize the output path:

```bash
npx mikro-orm compile --out ./dist/compiled-functions.js
```

## Custom Repository

You can also register custom base repository (for all entities where you do not specify `repository` option) globally:

> You can still use entity specific repositories in combination with global base repository.

```ts
MikroORM.init({
  entityRepository: CustomBaseRepository,
});
```

Read more about this in [Repositories](./repositories.md) section.

## Property validation

`MikroORM` validates your properties before actual persisting happens, and throws an error if a value does not match the property type. The validation is always enabled, and wrong data types are no longer fixed automatically.

Read more about this in [Property Validation](property-validation.md) section.

## Required properties validation

New entities are validated on runtime (just before executing insert queries), based on the entity metadata. This means that mongo users need to use `nullable: true` on their optional properties too.

This behaviour can be disabled globally via `validateRequired: false` in the ORM config.

```ts
MikroORM.init({
  validateRequired: false,
});
```

## Debugging & Logging

You can enable logging with `debug` option. Either set it to `true` to log everything, or provide array of `'query' | 'query-params' | 'discovery' | 'info'` namespaces.

```ts
MikroORM.init({
  logger: (message: string) => myLogger.info(message), // defaults to `console.log()`
  debug: true, // or provide array like `['query', 'query-params']`
  colors: false, // defaults to true
  highlighter: new SqlHighlighter(), // defaults to no highlighting
});
```

Read more about this in [Debugging](./logging.md) section.

## Custom Fail Handler

When no entity is found during `em.findOneOrFail()` call, a `NotFoundError` will be thrown. You can customize how the `Error` instance is created via `findOneOrFailHandler` (or `findExactlyOneOrFailHandler` when the `strict` option is passed to `em.findOneOrFail()`):

```ts
MikroORM.init({
  findOneOrFailHandler: (entityName: string, where: Dictionary | IPrimaryKey) => {
    return new NotFoundException(`${entityName} not found!`);
  },
});
```

Read more about this in [Entity Manager](./entity-manager.md#handling-not-found-entities) docs.

## Schema Generator

Following example shows all possible options and their defaults:

```ts
MikroORM.init({
  schemaGenerator: {
    disableForeignKeys: false, // try to disable foreign_key_checks (or equivalent)
    createForeignKeyConstraints: true, // do not generate FK constraints
    skipCoveredForeignKeyIndexes: false, // skip implicit FK indexes covered by another index
    ignoreSchema: [], // allows ignoring some schemas when diffing
    ignoreTriggers: false, // leave triggers unmanaged (never drop or alter existing ones)
    ignoreRoutines: false, // leave stored routines unmanaged (never drop or alter existing ones)
    ignorePolicies: false, // leave row level security policies unmanaged (never drop or alter existing ones)
    skipTables: [], // ignore some database tables during schema generation
    skipColumns: {}, // ignore some database table columns during schema generation
  },
});
```

## Migrations

Under the `migrations` namespace, you can adjust how the integrated migrations support works. Following example shows all possible options and their defaults:

```ts
MikroORM.init({
  migrations: {
    tableName: 'mikro_orm_migrations', // migrations table name
    path: './migrations', // path to folder with migration files (relative to `baseDir`)
    glob: '!(*.d).{js,ts,cjs}', // how to match migration files (all .js, .ts and .cjs files, but not .d.ts)
    transactional: true, // run each migration inside transaction
    disableForeignKeys: false, // try to disable foreign_key_checks (or equivalent)
    allOrNothing: true, // run all migrations in current batch in master transaction
    emit: 'ts', // migration generation mode
  },
});
```

Read more about this in [Migrations](./migrations.md) section.

## Seeder

Following example shows all possible options and their defaults:

```ts
MikroORM.init({
  seeder: {
    path: './seeders',
    defaultSeeder: 'DatabaseSeeder',
  },
});
```

Read more about this in [seeding docs](seeding.md).

## Result Cache

MikroORM supports caching of query results. You can configure the result cache globally via the `resultCache` option:

```ts
MikroORM.init({
  resultCache: {
    expiration: 1000, // default expiration time in ms
    adapter: MemoryCacheAdapter, // you can provide your own implementation here, e.g. with redis
    options: {}, // options will be passed to the constructor of `adapter` class
    global: false, // enable global result caching for all queries
  },
});
```

The `global` option can be:
- `false` (default) - result caching is opt-in per query
- `true` - cache all queries with default expiration
- `number` - cache all queries with the specified expiration in ms
- `[string, number]` - cache all queries with the specified key prefix and expiration

## Compiled Query Cache

SQL drivers cache the compiled SQL of `em.find()`, `em.findOne()` and `em.count()`. Calls of the same shape (entity, structure of the conditions, options) reuse the generated SQL and only bind their values, which skips most of the query building. This is not a result cache, the query is still executed every time.

```ts
MikroORM.init({
  compiledQueryCache: {
    enabled: true,
    size: 1000, // maximum number of query shapes to keep, each holds its SQL and a query builder instance
    verify: false, // compile every cached query the regular way too and throw if they differ, for testing
  },
});
```

The cache can be skipped for a single call via the `compiledQueryCache: false` option of `em.find()`, `em.findOne()` and `em.count()`.

A few things to be aware of:

- The cached SQL is the same SQL the query builder would generate, the cache never changes what gets executed or logged, with one exception: queries issued concurrently (via `Promise.all()` or the two queries of `em.findAndCount()`) can be sent in a different order when the cache is enabled, as a cached query has less to do before it is sent. `$in` and `$nin` lists of similar sizes share one cached query (sizes are grouped by powers of two) and get their own number of placeholders. Lists with more than 512 items are not cached, and neither are lists in other places (e.g. the implicit `{ id: [1, 2, 3] }` form) with more than 32 items.
- Filters with a callback condition are supported. The callback is invoked again for every call and its values are bound as parameters, so it has to be free of side effects. A filter registered via `em.addFilter()` is looked up by its name on every call, so callbacks created per request share one cached query. Callbacks declaring more than two parameters (the `EntityManager` and the find options) are not cached.
- A query shape is cached once it is seen for the fourth time. That call compiles the query once more with placeholder values to learn where its parameters come from (and a second time when filter callbacks are involved), which costs about as much as another call, so shapes used only a few times are left alone. A shape pays off from about its sixth use. Custom types see those placeholder values in `convertToDatabaseValue()`, and filter callbacks are invoked for two more compilations of that call.
- SQL produced by user code (`@Formula()` callbacks, `convertToDatabaseValueSQL()` and `convertToJSValueSQL()` of custom types) is produced again before every use of a cached query. When it differs from what the query was recorded with, the call takes the regular path, so such code can depend on state like the current tenant or locale. The shape is only served from the cache for the variant it was recorded with.
- Only the drivers and `EntityManager` classes shipped with MikroORM are served from the cache. A custom subclass of either always takes the regular path, as it can change how a query is built based on state the cache cannot see. Methods replaced on an instance or a prototype are not detected.
- A registered filter must not be mutated afterwards, neither its plain object condition nor its definition (e.g. assigning another `cond` callback or flipping `default`), register the filter again instead. The same goes for the `filters` object of the configuration, change it via `config.set()`.
- Queries with raw SQL fragments or subqueries in their own condition or options, locking, cursor pagination, `groupBy`/`having`, `unionWhere`, `populateFilter`, `overfetch`, a `populateWhere` condition or `populateWhere: 'infer'`, or the result cache always take the regular path, as well as queries of virtual entities, conditions and filter conditions with values other than scalars, dates and lists of them (e.g. a `RegExp`, a `Buffer` or a query builder), and everything when `populateWhere: 'infer'` or the global result cache is configured.
- Changing the configuration via `config.set()` or `config.reset()` drops all cached queries. Options changed in place on the configuration object are not detected, and neither is entity metadata changed after the ORM was initialized.

## Encryption

Properties marked as `encrypted` are encrypted with the keys provided via the `encryption` option:

```ts
MikroORM.init({
  encryption: {
    keys: { 1: process.env.ENCRYPTION_KEY }, // indexed by a key identifier, can be also an (async) function
    currentKey: 1, // key used for encrypting, required with more than one key
    allowPlaintext: false, // allow reading values that are not encrypted yet
  },
});
```

Read more about this in [Encrypted Properties](./encryption.md) section.

## Metadata Cache

Metadata discovery results are cached only when the metadata cache is enabled, which is the default with `TsMorphMetadataProvider` and `TypeScriptMetadataProvider`. You can enable or disable caching, or adjust how it works. Following example shows all possible options and their defaults (with `TsMorphMetadataProvider`):

```ts
MikroORM.init({
  metadataCache: {
    enabled: true,
    pretty: false, // allows to pretty print the JSON cache
    adapter: FileCacheAdapter, // you can provide your own implementation here, e.g. with redis
    options: { cacheDir: process.cwd() + '/temp' }, // options will be passed to the constructor of `adapter` class
  },
});
```

Read more about this in [Metadata Cache](./metadata-cache.md) section.

## Importing database dump files (MySQL and PostgreSQL)

Using the `mikro-orm database:import db-file.sql` you can import a database dump file. This can be useful when kickstarting an application or could be used in tests to reset the database. Database dumps often have queries spread over multiple lines, and therefore you need the following configuration.

```ts
MikroORM.init({
  ...
  multipleStatements: true,
  ...
});
```

> This should be disabled in production environments for added security.

## Using native private properties

If you want to use native private properties inside entities, the default approach of how MikroORM creates entity instances via `Object.create()` is not viable (more about this in the [issue](https://github.com/mikro-orm/mikro-orm/issues/1226)). To force usage of entity constructors, you can use `forceEntityConstructor` toggle:

```ts
MikroORM.init({
  forceEntityConstructor: true, // or specify just some entities via `[Author, 'Book', ...]`
});
```

## Persist created entities automatically

When you create new entity instance via `em.create()`, it will be automatically marked for future persistence (`em.persist()` will be called on it before its returned to you). In case you want to disable this behavior, you can set `persistOnCreate: false` globally or override this locally via `em.create(Type, data, { persist: false })`.

> This flag affects only `em.create()`, entities created manually via constructor still need an explicit `em.persist()` call, or they need to be part of the entity graph of some already managed entity.

```ts
MikroORM.init({
  persistOnCreate: false, // defaults to true
});
```

## Flushing before nested transactions

A nested `em.transactional()` call creates a savepoint and inherits the pending changes of the outer transaction. If it flushes them and then fails, they are rolled back with the savepoint and the outer transaction commits without them. Set `flushBeforeNestedTransaction: true` to flush the outer transaction before the savepoint is created, either globally or locally via `em.transactional(cb, { flushBeforeNestedTransaction: true })`. See the [transactions guide](./transactions.md#nested-propagation) for details.

```ts
MikroORM.init({
  flushBeforeNestedTransaction: true, // defaults to false
});
```

## Processing property `onCreate` hooks in `em.create()`

Property `onCreate` hooks are executed inside `em.create` (if used explicitly), or later during `flush` operation. You can use the `processOnCreateHooksEarly` option to disable this behavior and delay them to `em.flush()` method. This option can also be overridden locally via `em.create(Type, data, { processOnCreateHooks: false })`.

> This flag affects only `em.create()`, `onCreate` property hooks for entities created manually via constructor will be processed during `flush` regardless of this option.

```ts
MikroORM.init({
  processOnCreateHooksEarly: false, // defaults to true since v7
});
```

## Using global Identity Map

It is no longer possible to use the global identity map. This was a common issue that led to weird bugs, as using the global EM without request context is almost always wrong, you always need to have a dedicated context for each request, so they do not interfere.

You can still disable this check via `allowGlobalContext` configuration, or a connected environment variable `MIKRO_ORM_ALLOW_GLOBAL_CONTEXT` - this can be handy especially in unit tests.

```ts
MikroORM.init({
  allowGlobalContext: true,
});
```

## Deprecation warnings

By default, doing something that is deprecated will result in a deprecation warning being logged. The default logger will in turn show it on the console.

You can ignore all or only specific deprecation warnings. See [Logging's section on deprecation warnings](./logging.md#deprecation-warnings) for details.

The full list of deprecation warnings:

| label | message                                                                                                                                                                                                                                                                              |
|-------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| D0001 | Path for config file was inferred from the command line arguments. Instead, you should set the `MIKRO_ORM_CLI_CONFIG` environment variable to specify the path, or if you really must use the command line arguments, import the config manually based on them, and pass it to init. |

## Using environment variables

Most of the ORM options can be configured via environment variables. Environment variables override the config file, but explicit options passed to `MikroORM.init()` or the `MikroORM` constructor always have the highest precedence. The full priority order (highest to lowest) is: explicit options > env vars > config file > defaults.

Note that when you import your config file and pass it to `MikroORM.init(config)`, all values from the config file are treated as explicit options, so env vars won't override them. If you want env vars to take precedence over the config (e.g. for per-environment overrides in deployment), enable the `preferEnvVars` option:

```ts
export default defineConfig({
  preferEnvVars: true,
  host: 'localhost',
  // MIKRO_ORM_HOST env var will override 'localhost'
});
```

Full list of supported options:

| env variable                                                | config key                                     |
|-------------------------------------------------------------|------------------------------------------------|
| `MIKRO_ORM_CONTEXT_NAME`                                    | `contextName`                                  |
| `MIKRO_ORM_BASE_DIR`                                        | `baseDir`                                      |
| `MIKRO_ORM_TYPE`                                            | `driver` (CLI only)                            |
| `MIKRO_ORM_ENTITIES`                                        | `entities`                                     |
| `MIKRO_ORM_ENTITIES_TS`                                     | `entitiesTs`                                   |
| `MIKRO_ORM_CLIENT_URL`                                      | `clientUrl`                                    |
| `MIKRO_ORM_HOST`                                            | `host`                                         |
| `MIKRO_ORM_PORT`                                            | `port`                                         |
| `MIKRO_ORM_USER`                                            | `user`                                         |
| `MIKRO_ORM_PASSWORD`                                        | `password`                                     |
| `MIKRO_ORM_DB_NAME`                                         | `dbName`                                       |
| `MIKRO_ORM_SCHEMA`                                          | `schema`                                       |
| `MIKRO_ORM_LOAD_STRATEGY`                                   | `loadStrategy`                                 |
| `MIKRO_ORM_BATCH_SIZE`                                      | `batchSize`                                    |
| `MIKRO_ORM_USE_BATCH_INSERTS`                               | `useBatchInserts`                              |
| `MIKRO_ORM_USE_BATCH_UPDATES`                               | `useBatchUpdates`                              |
| `MIKRO_ORM_ALLOW_GLOBAL_CONTEXT`                            | `allowGlobalContext`                           |
| `MIKRO_ORM_AUTO_JOIN_ONE_TO_ONE_OWNER`                      | `autoJoinOneToOneOwner`                        |
| `MIKRO_ORM_POPULATE_AFTER_FLUSH`                            | `populateAfterFlush`                           |
| `MIKRO_ORM_FORCE_ENTITY_CONSTRUCTOR`                        | `forceEntityConstructor`                       |
| `MIKRO_ORM_FORCE_UNDEFINED`                                 | `forceUndefined`                               |
| `MIKRO_ORM_FORCE_UTC_TIMEZONE`                              | `forceUtcTimezone`                             |
| `MIKRO_ORM_TIMEZONE`                                        | `timezone`                                     |
| `MIKRO_ORM_ENSURE_INDEXES`                                  | `ensureIndexes`                                |
| `MIKRO_ORM_IMPLICIT_TRANSACTIONS`                           | `implicitTransactions`                         |
| `MIKRO_ORM_DEBUG`                                           | `debug`                                        |
| `MIKRO_ORM_COLORS`                                          | `colors`                                       |
| `MIKRO_ORM_DISCOVERY_WARN_WHEN_NO_ENTITIES`                 | `discovery.warnWhenNoEntities`                 |
| `MIKRO_ORM_DISCOVERY_CHECK_DUPLICATE_TABLE_NAMES`           | `discovery.checkDuplicateTableNames`           |  
| `MIKRO_ORM_DISCOVERY_CHECK_DUPLICATE_FIELD_NAMES`           | `discovery.checkDuplicateFieldNames`           |  
| `MIKRO_ORM_DISCOVERY_CHECK_NON_PERSISTENT_COMPOSITE_PROPS`  | `discovery.checkNonPersistentCompositeProps`   |  
| `MIKRO_ORM_DISCOVERY_INFER_DEFAULT_VALUES`                  | `discovery.inferDefaultValues`                 |  
| `MIKRO_ORM_DISCOVERY_TS_CONFIG_PATH`                        | `discovery.tsConfigPath`                       |  
| `MIKRO_ORM_MIGRATIONS_TABLE_NAME`                           | `migrations.tableName`                         |
| `MIKRO_ORM_MIGRATIONS_PATH`                                 | `migrations.path`                              |
| `MIKRO_ORM_MIGRATIONS_PATH_TS`                              | `migrations.pathTs`                            |
| `MIKRO_ORM_MIGRATIONS_GLOB`                                 | `migrations.glob`                              |
| `MIKRO_ORM_MIGRATIONS_TRANSACTIONAL`                        | `migrations.transactional`                     |
| `MIKRO_ORM_MIGRATIONS_DISABLE_FOREIGN_KEYS`                 | `migrations.disableForeignKeys`                |
| `MIKRO_ORM_MIGRATIONS_ALL_OR_NOTHING`                       | `migrations.allOrNothing`                      |
| `MIKRO_ORM_MIGRATIONS_LOCK`                                 | `migrations.lock`                              |
| `MIKRO_ORM_MIGRATIONS_LOCK_TIMEOUT`                         | `migrations.lockTimeout`                       |
| `MIKRO_ORM_MIGRATIONS_DROP_TABLES`                          | `migrations.dropTables`                        |
| `MIKRO_ORM_MIGRATIONS_SAFE`                                 | `migrations.safe`                              |
| `MIKRO_ORM_MIGRATIONS_SILENT`                               | `migrations.silent`                            |
| `MIKRO_ORM_MIGRATIONS_EMIT`                                 | `migrations.emit`                              |
| `MIKRO_ORM_MIGRATIONS_SNAPSHOT`                             | `migrations.snapshot`                          |
| `MIKRO_ORM_MIGRATIONS_SNAPSHOT_ON_MIGRATE`                  | `migrations.snapshotOnMigrate`                 |
| `MIKRO_ORM_MIGRATIONS_SNAPSHOT_NAME`                        | `migrations.snapshotName`                      |
| `MIKRO_ORM_SCHEMA_GENERATOR_DISABLE_FOREIGN_KEYS`           | `schemaGenerator.disableForeignKeys`           |
| `MIKRO_ORM_SCHEMA_GENERATOR_CREATE_FOREIGN_KEY_CONSTRAINTS` | `schemaGenerator.createForeignKeyConstraints`  |
| `MIKRO_ORM_SCHEMA_GENERATOR_SKIP_COVERED_FOREIGN_KEY_INDEXES` | `schemaGenerator.skipCoveredForeignKeyIndexes` |
| `MIKRO_ORM_SCHEMA_GENERATOR_IGNORE_TRIGGERS`               | `schemaGenerator.ignoreTriggers`               |
| `MIKRO_ORM_SCHEMA_GENERATOR_IGNORE_ROUTINES`               | `schemaGenerator.ignoreRoutines`               |
| `MIKRO_ORM_SCHEMA_GENERATOR_IGNORE_POLICIES`               | `schemaGenerator.ignorePolicies`               |
| `MIKRO_ORM_SEEDER_PATH`                                     | `seeder.path`                                  |
| `MIKRO_ORM_SEEDER_PATH_TS`                                  | `seeder.pathTs`                                |
| `MIKRO_ORM_SEEDER_GLOB`                                     | `seeder.glob`                                  |
| `MIKRO_ORM_SEEDER_EMIT`                                     | `seeder.emit`                                  |
| `MIKRO_ORM_SEEDER_DEFAULT_SEEDER`                           | `seeder.defaultSeeder`                         |

Note that setting `MIKRO_ORM_CONTEXT_NAME` without also setting another configuration environment variable from the table above has a slightly different effect. When combined with other environment variables, the final configuration object is considered to have this `contextName`. Without other environment variables, it is a value of `contextName` to search within the config file. The final config object is picked based on this value.

```sh
$ MIKRO_ORM_CONTEXT_NAME=example1 \
  node ./dist/index.js
```

This will look for a config file in the standard paths, and will expect the config file to be able to provide a config with `contextName` set to "example1".

If you also set other environment variables, MikroORM will still search for a config file and try to a find a config with this `contextName`, but if it can't find one, it will create a config based on this `contextName` and the rest of the environment variables.

### Using `.env` file

If you want to use a `.env` file, you can use the `dotenv` package to load it before initializing the ORM:

```ts
import 'dotenv/config';
import { defineConfig } from '@mikro-orm/sqlite';

export default defineConfig({
  // ...
});
```

### CLI specific settings

There are also env vars you can use to control the CLI settings (those you can set in your `package.json`):

| env variable                    | config key |
|---------------------------------|------------|
| `MIKRO_ORM_CLI_CONFIG`          | (CLI only) |
| `MIKRO_ORM_CLI_TS_CONFIG_PATH`  | (CLI only) |
| `MIKRO_ORM_CLI_PREFER_TS`       | (CLI only) |
| `MIKRO_ORM_CLI_TS_LOADER`       | (CLI only) |
| `MIKRO_ORM_CLI_VERBOSE`         | (CLI only) |
