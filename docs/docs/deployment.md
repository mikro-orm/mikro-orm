---
title: Deployment
---

With `TsMorphMetadataProvider` or `TypeScriptMetadataProvider`, `MikroORM` reads TypeScript source files of all entities (via [`ts-morph`](https://github.com/dsherret/ts-morph) or the TypeScript API) to be able to detect all types. Thanks to this, defining the type is enough for runtime validation.

This has some consequences for deployment of your application. Sometimes you will want to deploy only your compiled output, without TS source files at all. In that case, discovery process will probably fail. You have several options:

## Deploy pre-built cache

Since v6, MikroORM lets you generate production cache bundle into a single JSON file via CLI:

```bash
npx mikro-orm cache:generate --combined
```

This will create `./temp/metadata.json` file which can be used together with `GeneratedCacheAdapter` in your production configuration:

```ts
import { GeneratedCacheAdapter, MikroORM } from '@mikro-orm/core';

await MikroORM.init({
  metadataCache: {
    enabled: true,
    adapter: GeneratedCacheAdapter,
    options: { data: require('./temp/metadata.json') },
  },
  // ...
});
```

This way you can keep the `@mikro-orm/reflection` package (or `typescript` when you use `TypeScriptMetadataProvider`) as a development dependency only, use the CLI to create the cache bundle, and depend only on that in your production build.

You may also optionally specify the path to save the cache file to, relative to a folder named "temp" within your current folder. For example

```bash
npx mikro-orm cache:generate --combined="../cache/mikro-orm-metadata.json"
```

would save the file at `./cache/mikro-orm-metadata.json`.

> The cache bundle can be statically imported, which is handy in case you are using some bundler.

## Pre-build compiled functions

Some runtimes like Cloudflare Workers and edge runtimes prohibit `new Function` / `eval`. MikroORM normally uses `new Function` at runtime to JIT-compile optimized per-entity functions for hydration and comparison. You can pre-generate these functions at build time using the CLI:

```bash
npx mikro-orm compile
```

The file is generated next to your ORM config by default. You can customize the output path with `--out`:

```bash
npx mikro-orm compile --out ./dist/compiled-functions.js
```

Then pass the generated file in your configuration:

```ts
import compiledFunctions from './compiled-functions.js';

export default defineConfig({
  compiledFunctions,
});
```

This pairs well with `GeneratedCacheAdapter` for full production deployment without `ts-morph` or `new Function`:

```ts
import { GeneratedCacheAdapter, defineConfig } from '@mikro-orm/core';
import compiledFunctions from './compiled-functions.js';
import metadata from './temp/metadata.json';

export default defineConfig({
  compiledFunctions,
  metadataCache: {
    enabled: true,
    adapter: GeneratedCacheAdapter,
    options: { data: metadata },
  },
});
```

> You must regenerate the compiled functions file whenever entity definitions or driver configuration changes.

## Reuse the ORM instance on Cloudflare Workers

Cloudflare Workers don't allow a connection to be used outside the request that opened it. Creating a new `MikroORM` instance per request satisfies that, but runs the metadata discovery on every request. Instead, create the instance once per isolate, fork its `EntityManager` for each request, and configure the `pg` pool so it never reuses a connection:

```ts
import { MikroORM, type EntityManager } from '@mikro-orm/postgresql';
import { env } from 'cloudflare:workers';
import compiledFunctions from './compiled-functions.js';
import config from './mikro-orm.config.js';

let shared: { orm: MikroORM; clientUrl: string } | undefined;

export function withEntityManager<T>(work: (em: EntityManager) => Promise<T>): Promise<T> {
  const clientUrl = env.HYPERDRIVE.connectionString;

  if (shared?.clientUrl !== clientUrl) {
    shared = {
      clientUrl,
      orm: new MikroORM({
        ...config,
        clientUrl,
        compiledFunctions,
        ensureDatabase: false,
        driverOptions: { max: Number.POSITIVE_INFINITY, maxUses: 1 },
      }),
    };
  }

  return work(shared.orm.em.fork());
}
```

This relies on the following behavior:

- The instance opens no connection until a query runs, so every connection is opened by the request that needs it. Disable `ensureDatabase`, as it would otherwise query the database on the first request of each isolate.
- With `maxUses: 1`, the pool closes a connection once it is released instead of keeping it idle, so one request never gets a connection opened by another. Keep `max` unlimited: once the pool is full, a waiting request gets its connection only after another request releases one, and it is opened from that other request's context.
- Each query outside a transaction opens its own connection, while a transaction keeps one connection for all its queries. Hyperdrive pools the connections to the database, which keeps opening them cheap.

## Fill type or entity attributes everywhere

What discovery process does is to sniff TS types and save their value to string, so it can be used later for validation. You can skip the whole process by simply providing those values manually:

```ts
@Entity()
export class Book {

  @PrimaryKey({ type: 'number' })
  id!: number;

  @Property({ type: 'string' })
  title!: string;

  @Enum(() => BookStatus)
  status?: BookStatus;

  @ManyToOne(() => Author) // or `@ManyToOne({ entity: () => Author })`
  author1!: Author;

  // or
  @ManyToOne({ entity: () => Author })
  author2!: Author;

}

export enum BookStatus {
  SOLD_OUT = 'sold',
  ACTIVE = 'active',
  UPCOMING = 'upcoming',
 }
```

> For numeric enums this is not required.

## Deploy your entity source files

Usually it does not matter much that you deploy more files than needed, so the easiest way is to just deploy your TS source files next to the compiled output, just like during development.

## Deploy a bundle of entities and dependencies with [Webpack](https://webpack.js.org/)

Webpack can be used to bundle every entity and dependency: you get a single file that contains every required module/file and has no external dependencies.

### Prepare your project for Webpack

Webpack requires every required file to be hardcoded in your code. Code like this won't work (it will throw an error because Webpack doesn't know which file to include in the bundle):

```ts
let dependencyNameInVariable = 'dependency';
const dependency = import(dependencyNameInVariable);
```

As Webpack creates a file bundle, it isn't desired that it scans directories for entities or metadata. Therefore, you need to provide list of entities in the `entities` option in the initialization function, folder/file based discovery is not supported (see dynamically including entities as an alternative solution). Also, you need to fill `type` or `entity` attributes everywhere (see above) and disable caching (it will decrease start-time slightly).

> Caching is disabled by default when using `ReflectMetadataProvider`.

#### Manually defining entities

```ts
import { Author, Book, BookTag, Publisher, Test } from '../entities.js';

await MikroORM.init({
  entities: [Author, Book, BookTag, Publisher, Test],
  // ...
});
```

#### Dynamically loading dependencies

This will make use of a Webpack feature called [dynamic imports](https://webpack.js.org/guides/code-splitting/#dynamic-imports). This way you can import dependencies as long as part of the path is known.

In following example [`require.context`](https://webpack.js.org/guides/dependency-management/#requirecontext) is used. This 'function' is only usable during the build process with Webpack. Therefore, an alternative solution is provided that will work as long as the environment variable `WEBPACK` is not set (e.g., during development with `tsx` or `swc`).

Here, all files with the extension `.ts` will be imported from the directory `../entities`.

```ts
await MikroORM.init({
  // ...
  entities: await getEntities(),
  // ...
});

async function getEntities(): Promise<any[]> {
  if (process.env.WEBPACK) {
    const modules = require.context('../entities', true, /\.ts$/);

    return modules
      .keys()
      .map(r => modules(r))
      .flatMap(mod => Object.keys(mod).map(className => mod[className]));
  }

  const promises = fs.readdirSync('../entities').map(file => import(`../entities/${file}`));
  const modules = await Promise.all(promises);

  return modules.flatMap(mod => Object.keys(mod).map(className => mod[className]));
}
```

### Webpack configuration

Webpack can be run without [configuration file](https://webpack.js.org/configuration/) but for building MikroORM and [Node.js](https://nodejs.org/) bundles it requires additional configuration. Configuration for Webpack is stored in the root of the project as `webpack.config.js`. For all the options please refer to the following [page](https://webpack.js.org/configuration/).

For bundling MikroORM the following configuration is required:

```js
const path = require('path');
const { EnvironmentPlugin, IgnorePlugin } = require('webpack');
const TerserPlugin = require('terser-webpack-plugin');

// Mark our dev dependencies as externals so they don't get included in the webpack bundle.
const { devDependencies } = require('./package.json');
const externals = {};

for (const devDependency of Object.keys(devDependencies)) {
  externals[devDependency] = `commonjs ${devDependency}`;
}

// And anything MikroORM's packaging can be ignored if it's not on disk.
// Later we check these dynamically and tell webpack to ignore the ones we don't have.
const optionalModules = new Set([
  ...Object.keys(require('@mikro-orm/core/package.json').peerDependencies),
  ...Object.keys(require('@mikro-orm/core/package.json').devDependencies || {})
]);

module.exports = {
  entry: path.resolve('app', 'server.ts'),

  // You can toggle development mode on to better see what's going on in the webpack bundle,
  // but for anything that is getting deployed, you should use 'production'.
  // mode: 'development',
  mode: 'production',

  optimization: {
    minimizer: [
      new TerserPlugin({
        terserOptions: {
          // We want to minify the bundle, but don't want Terser to change the names of our entity
          // classes. This can be controlled in a more granular way if needed, (see
          // https://terser.org/docs/api-reference.html#mangle-options) but the safest default
          // config is that we simply disable mangling altogether but allow minification to proceed.
          mangle: false,
          // Similarly, Terser's compression may at its own discretion change function and class names.
          // While it only rarely does so, it's safest to also disable changing their names here.
          // This can be controlled in a more granular way if needed (see
          // https://terser.org/docs/api-reference.html#compress-options).
          compress: {
            keep_classnames: true,
            keep_fnames: true,
          },
        }
      })
    ]
  },
  target: 'node',
  module: {
    rules: [
      // Bring in our typescript files.
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        loader: 'ts-loader',
      },

      // Native modules can be bundled as well.
      {
        test: /\.node$/,
        use: 'node-loader',
      },

      // Some of MikroORM's dependencies use mjs files, so let's set them up here.
      {
        test: /\.mjs$/,
        include: /node_modules/,
        type: 'javascript/auto',
      },
    ],
  },

  // These are computed above.
  externals,

  resolve: {
    extensions: ['.ts', '.js']
  },

  plugins: [
    // Ignore any of our optional modules if they aren't installed. This ignores database drivers
    // that we aren't using for example.
    new EnvironmentPlugin({ WEBPACK: true }),
    new IgnorePlugin({
      checkResource: resource => {
        const baseResource = resource.split('/', resource[0] === '@' ? 2 : 1).join('/');

        if (optionalModules.has(baseResource)) {
          try {
            require.resolve(resource);
            return false;
          } catch {
            return true;
          }
        }

        return false;
      },
    }),
  ],

  output: {
    filename: 'server.js',
    libraryTarget: 'commonjs',
    path: path.resolve(__dirname, '..', 'output'),
  },
};
```

### Running Webpack

To run Webpack execute `webpack` (or `npx webpack` if not installed globally) in the root of the project. It will probably throw a few warnings, but you can ignore the errors regarding MikroORM: the mentioned pieces of code won't be executed if properly bundled with Webpack.

## Deploy a bundle of entities and dependencies with `esbuild`

[`esbuild`](https://esbuild.github.io/) can be used to bundle MikroORM entities and dependencies: you get a single file that contains every required module/file. Due to how the bundling works, there are few issues that needs to be properly addressed to make `esbuild` work with MikroORM.

### Excluding dependencies from esbuild

By default, esbuild will bundle all of MikroORM's packages, including all database dialects (and their dependencies on database drivers). This is likely undesirable since it will create quite a large bundle, and most applications will only need to interact with one database platform. To exclude these unnecessary dependencies, pass a list of exclusions to esbuild via the [external](https://esbuild.github.io/api/#external) configuration option. For example, if using the `postgresql` platform you can exclude other unneeded dependencies as follows:

```ts
external: [
  '@mikro-orm/migrations',
  '@mikro-orm/entity-generator',
  '@mikro-orm/mariadb',
  '@mikro-orm/mongodb',
  '@mikro-orm/mysql',
  '@mikro-orm/mssql',
  '@mikro-orm/oracledb',
  '@mikro-orm/pglite',
  '@mikro-orm/seeder',
  '@mikro-orm/sqlite',
  '@mikro-orm/libsql',
  '@mikro-orm/sql-js',
  'better-sqlite3',
  'mysql',
  'mysql2',
  'oracledb',
  'pg-native',
  'pg-query-stream',
  'sql.js',
  'tedious',
]
```
