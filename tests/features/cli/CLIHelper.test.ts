import { type MockInstance } from 'vitest';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import { MikroORM } from '@mikro-orm/core';
import { configure, CLIHelper } from '@mikro-orm/cli';
import { fs } from '@mikro-orm/core/fs-utils';
import { Configuration, Options, Utils, MongoDriver } from '@mikro-orm/mongodb';
import { Migrator as MongoMigrator } from '@mikro-orm/migrations-mongodb';
import { SchemaCommandFactory } from '../../../packages/cli/src/commands/SchemaCommandFactory.js';
import { TEMP_DIR } from '../../helpers.js';

const pkg = { type: 'module', 'mikro-orm': {} } as any;
vi.mock(`./package.json`, () => ({ default: pkg }));

const tscBase = { compilerOptions: { baseUrl: '.', paths: { '@some-path/some': './libs/paths' } } } as any;
vi.mock('./tsconfig.base.json', () => ({ default: tscBase }));

const tscExtendedAbs = {
  extends: process.cwd() + '/tsconfig.base.json',
  compilerOptions: { module: 'commonjs' },
} as any;
vi.mock('./tsconfig.extended-abs.json', () => tscExtendedAbs);

const tscExtended = { extends: './tsconfig.extended-abs.json', compilerOptions: { module: 'commonjs' } } as any;
vi.mock('./tsconfig.extended.json', () => tscExtended);

const tscWithoutBaseUrl = { compilerOptions: { paths: { '@some-path/some': './libs/paths' } } };
vi.mock('./tsconfig.without-baseurl.json', () => tscWithoutBaseUrl);

const tsc = { compilerOptions: {} } as any;
vi.mock('./tsconfig.json', () => tsc);

process.env.FORCE_COLOR = '0';

describe('CLIHelper', () => {
  let pathExistsMock: MockInstance;
  let readJSONSyncMock: MockInstance;
  let getPackageConfigMock: MockInstance;
  let dynamicImportMock: MockInstance;
  let tryImportMock: MockInstance;

  const loggerMessages: string[] = [];
  const config = { driver: MongoDriver, dbName: 'foo_bar', entities: ['tests/foo'] } satisfies Options;

  const resolve = (path: any) => {
    switch (path.substring(path.lastIndexOf('/') + 1)) {
      case 'package.json':
        return pkg;
      case 'mikro-orm.config.js':
        return config;
      case 'mikro-orm.config.ts':
        return config;
      case 'mikro-orm-async.config.js':
        return Promise.resolve(config);
      case 'mikro-orm-async-catch.config.js':
        return Promise.reject('FooError');
      case 'mikro-orm-factory.config.js':
        return (contextName: string) =>
          contextName === 'boom'
            ? undefined
            : Object.assign({}, config, {
                dbName: `tenant_${contextName}`,
                logger: message => {
                  loggerMessages.push(message);
                },
              } satisfies Options);
      case 'mikro-orm-array.config.js':
        return [config, Object.assign({}, config, { contextName: 'cfg2', user: 'user2' } satisfies Options)];
      case 'mikro-orm-array-invalid.config.js':
        return [config, config];
      case 'mikro-orm-factory-array.config.js':
        return [
          config,
          Object.assign({}, config, { contextName: 'cfg2', user: 'user2' } satisfies Options),
          (contextName: string) =>
            contextName === 'boom' || contextName === 'unknown'
              ? undefined
              : Object.assign({}, config, { dbName: `tenant_${contextName}` } satisfies Options),
          async (contextName: string) =>
            contextName === 'unknown'
              ? undefined
              : Object.assign({}, config, { dbName: `tenant_${contextName}`, user: 'user2' } satisfies Options),
        ];
      case 'mikro-orm-invalid.config.js':
        return 'Not a config';
      case 'file-discovery':
        return { discoverEntities: () => [] };
      default:
        return undefined;
    }
  };

  beforeEach(() => {
    delete process.env.MIKRO_ORM_CLI_TS_CONFIG_PATH;
    pathExistsMock = vi.spyOn(fs, 'pathExists');
    readJSONSyncMock = vi.spyOn(fs, 'readJSONSync').mockImplementation(resolve);
    getPackageConfigMock = vi.spyOn(fs, 'getPackageConfig').mockImplementation(() => pkg);
    dynamicImportMock = vi.spyOn(fs, 'dynamicImport').mockImplementation(id => resolve(id));
    tryImportMock = vi.spyOn(Utils, 'tryImport');
  });

  afterEach(() => {
    Object.keys(process.env)
      .filter(k => k.startsWith('MIKRO_ORM_'))
      .forEach(k => delete process.env[k]);
    process.env.MIKRO_ORM_ALLOW_GLOBAL_CONTEXT = '1';
    process.env.MIKRO_ORM_ALLOW_GLOBAL_CLI = '1';
    process.env.MIKRO_ORM_ALLOW_VERSION_MISMATCH = '1';

    pathExistsMock.mockRestore();
    readJSONSyncMock.mockRestore();
    dynamicImportMock.mockRestore();
    getPackageConfigMock.mockRestore();
    tryImportMock.mockRestore();
    loggerMessages.length = 0;
  });

  test.each([
    ['oxc', '@oxc-node/core/register'],
    ['swc', '@swc-node/register/esm-register'],
    ['tsx', 'tsx/esm/api'],
    ['jiti', 'jiti/register'],
    ['tsimp', 'tsimp/import'],
    ['nub', '@nubjs/loader'],
  ] as const)('configures CLI instance with TS support [%s]', async (loader, module) => {
    pathExistsMock.mockImplementation(path => (path as string).endsWith('package.json'));
    pkg['mikro-orm'].preferTs = true;
    pkg['mikro-orm'].tsLoader = loader;
    tryImportMock.mockReturnValueOnce({ register: vi.fn() });

    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(tryImportMock).toHaveBeenCalledTimes(1);
    expect(tryImportMock).toHaveBeenCalledWith({ module });
    delete pkg['mikro-orm'].tsLoader;
  });

  test('configures CLI instance [swc and tsconfig.extends]', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    pkg['mikro-orm'].tsConfigPath = './tsconfig.extended-abs.json';
    const registerMock = vi.fn();
    registerMock.mockImplementation(() => {
      return {
        config: {
          options: {
            ...tscExtendedAbs.compilerOptions,
            ...tscBase.compilerOptions,
          },
        },
      };
    });
    tryImportMock.mockImplementation(({ module: id }) => {
      if (id === '@swc-node/register/esm-register') {
        return { default: { register: registerMock } };
      }

      return undefined;
    });
    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(tryImportMock).toHaveBeenCalledTimes(2);
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@swc-node/register/esm-register' });
    delete pkg['mikro-orm'].tsConfigPath;
    pkg['mikro-orm'].preferTs = false;
  });

  test('warns when no TS support detected', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    tryImportMock.mockImplementation(() => undefined);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(i => i);
    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(tryImportMock).toHaveBeenCalledTimes(6);
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@oxc-node/core/register' });
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@swc-node/register/esm-register' });
    expect(tryImportMock).toHaveBeenCalledWith({ module: 'tsx/esm/api' });
    expect(tryImportMock).toHaveBeenCalledWith({ module: 'jiti/register' });
    expect(tryImportMock).toHaveBeenCalledWith({ module: 'tsimp/import' });
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@nubjs/loader' });
    const warning =
      'Neither `oxc`, `swc`, `tsx`, `jiti`, `tsimp` nor `nub` found in the project dependencies, support for working with TypeScript files might not work. To use `oxc`, install `@oxc-node/core`. To use `swc`, install both `@swc-node/register` and `@swc/core`.';
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining(warning));
    pkg['mikro-orm'].preferTs = false;
  });

  test('selects the Nub loader as the final automatic fallback', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    tryImportMock.mockImplementation(({ module: id }) => (id === '@nubjs/loader' ? {} : undefined));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(i => i);

    await configure();

    expect(tryImportMock).toHaveBeenCalledTimes(6);
    expect(tryImportMock).toHaveBeenLastCalledWith({ module: '@nubjs/loader' });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(process.env.MIKRO_ORM_CLI_TS_LOADER).toBe('nub');
    pkg['mikro-orm'].preferTs = false;
  });

  test('keeps existing loaders ahead of the Nub automatic fallback', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    tryImportMock.mockImplementation(({ module: id }) =>
      id === '@oxc-node/core/register' || id === '@nubjs/loader' ? {} : undefined,
    );

    await configure();

    expect(tryImportMock).toHaveBeenCalledTimes(1);
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@oxc-node/core/register' });
    expect(tryImportMock).not.toHaveBeenCalledWith({ module: '@nubjs/loader' });
    expect(process.env.MIKRO_ORM_CLI_TS_LOADER).toBe('oxc');
    pkg['mikro-orm'].preferTs = false;
  });

  test('skips the Nub automatic fallback with a custom tsconfig path', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    pkg['mikro-orm'].tsConfigPath = './tsconfig.cli.json';
    tryImportMock.mockImplementation(({ module: id }) => (id === '@nubjs/loader' ? {} : undefined));
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(i => i);

    await configure();

    expect(tryImportMock).toHaveBeenCalledTimes(5);
    expect(tryImportMock).not.toHaveBeenCalledWith({ module: '@nubjs/loader' });
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Neither `oxc`, `swc`, `tsx`, `jiti` nor `tsimp` found'),
    );
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('The `nub` loader was skipped as a custom tsconfig path is configured.'),
    );
    delete pkg['mikro-orm'].tsConfigPath;
    pkg['mikro-orm'].preferTs = false;
  });

  test('reports the real error when a TS loader is installed but fails to load', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    tryImportMock.mockImplementation(({ module: id }) => {
      if (id === '@swc-node/register/esm-register') {
        throw new TypeError(`Cannot read properties of undefined (reading 'Js')`);
      }

      return undefined;
    });
    await expect(configure()).rejects.toThrow(
      "Failed to load TypeScript loader `swc` (@swc-node/register/esm-register): Cannot read properties of undefined (reading 'Js')",
    );
    pkg['mikro-orm'].preferTs = false;
  });

  test('falls back to the next TS loader in auto mode when one fails to load', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    const registerMock = vi.fn();
    tryImportMock.mockImplementation(({ module: id }) => {
      if (id === '@swc-node/register/esm-register') {
        throw new TypeError(`Cannot read properties of undefined (reading 'Js')`);
      }

      if (id === 'tsx/esm/api') {
        return { register: registerMock };
      }

      return undefined;
    });
    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(registerMock).toHaveBeenCalledTimes(1);
    expect(process.env.MIKRO_ORM_CLI_TS_LOADER).toBe('tsx');
    pkg['mikro-orm'].preferTs = false;
  });

  test('fails immediately when an explicitly configured TS loader fails to load', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    pkg['mikro-orm'].tsLoader = 'swc';
    tryImportMock.mockImplementation(() => {
      throw new TypeError(`Cannot read properties of undefined (reading 'Js')`);
    });
    await expect(configure()).rejects.toThrow(
      "Failed to load TypeScript loader `swc` (@swc-node/register/esm-register): Cannot read properties of undefined (reading 'Js')",
    );
    expect(tryImportMock).toHaveBeenCalledTimes(1);
    delete pkg['mikro-orm'].tsLoader;
    pkg['mikro-orm'].preferTs = false;
  });

  test.each(['./tsconfig.json', process.cwd() + '/tsconfig.json'])(
    'accepts the default tsconfig path for the Nub loader [%s]',
    async configPath => {
      tryImportMock.mockReturnValueOnce({});

      await expect(CLIHelper.registerTypeScriptSupport(configPath, 'nub')).resolves.toBe(true);
      expect(tryImportMock).toHaveBeenCalledWith({ module: '@nubjs/loader' });
    },
  );

  test('detects a preloaded Nub loader', () => {
    const argv = process.argv;
    const execArgv = process.execArgv;
    process.argv = ['node', 'cli.js'];
    // clear the vars that would short-circuit the detection before the `execArgv` check
    vi.stubEnv('VITEST', '');
    vi.stubEnv('TS_JEST', '');
    vi.stubEnv('MIKRO_ORM_CLI_ALWAYS_ALLOW_TS', '');

    try {
      process.execArgv = ['--import', '@nubjs/loader'];
      expect(Utils.detectTypeScriptSupport()).toBe(true);

      process.execArgv = ['--import', '@some/other-loader'];
      expect(Utils.detectTypeScriptSupport()).toBe(false);
    } finally {
      vi.unstubAllEnvs();
      process.argv = argv;
      process.execArgv = execArgv;
    }
  });

  test('rejects the Nub loader when a different tsconfig path is configured', async () => {
    await expect(CLIHelper.registerTypeScriptSupport('./tsconfig.cli.json', 'nub')).rejects.toThrow(
      'The `nub` loader does not support a custom tsconfig path. Use the project tsconfig.json or select another loader.',
    );
    expect(tryImportMock).not.toHaveBeenCalled();
  });

  test('resolves the TS loader from the project when it is not resolvable from MikroORM', async () => {
    // not installed in this repo, so only the project can provide it
    const root = fs.normalizePath(TEMP_DIR, 'ts-loader-project');
    const loaderDir = `${root}/node_modules/@oxc-node/core`;
    rmSync(root, { recursive: true, force: true });
    mkdirSync(loaderDir, { recursive: true });
    // `require` is listed first, so this also checks that `import` wins
    const exports = {
      './register': { types: './register.d.mts', require: './register.cjs', import: './register.mjs' },
    };
    writeFileSync(`${loaderDir}/package.json`, JSON.stringify({ name: '@oxc-node/core', type: 'module', exports }));
    writeFileSync(`${loaderDir}/register.mjs`, `globalThis.__projectTsLoader = 'import';`);
    writeFileSync(`${loaderDir}/register.cjs`, `globalThis.__projectTsLoader = 'require';`);
    readJSONSyncMock.mockRestore();
    const cwdMock = vi.spyOn(process, 'cwd').mockReturnValue(root);

    try {
      await expect(Utils.tryImport({ module: '@oxc-node/core/register' })).resolves.toBeUndefined();
      await expect(CLIHelper.registerTypeScriptSupport('tsconfig.json', 'oxc')).resolves.toBe(true);
      expect(process.env.MIKRO_ORM_CLI_TS_LOADER).toBe('oxc');
      expect((globalThis as any).__projectTsLoader).toBe('import');
    } finally {
      cwdMock.mockRestore();
      delete (globalThis as any).__projectTsLoader;
      rmSync(root, { recursive: true, force: true });
    }
  });

  test('configures yargs instance [swc and ts-paths] without baseUrl', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].preferTs = true;
    pkg['mikro-orm'].tsConfigPath = './tsconfig.without-baseurl.json';
    delete tsc.compilerOptions.baseUrl;
    const registerMock = vi.fn();
    registerMock.mockImplementation(() => {
      return {
        config: {
          options: {
            ...tscWithoutBaseUrl.compilerOptions,
          },
        },
      };
    });
    tryImportMock.mockImplementation(({ module: id }) => {
      if (id === '@swc-node/register/esm-register') {
        return { default: { register: registerMock } };
      }

      return undefined;
    });
    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(tryImportMock).toHaveBeenCalledTimes(2);
    expect(tryImportMock).toHaveBeenCalledWith({ module: '@swc-node/register/esm-register' });

    delete pkg['mikro-orm'].preferTs;
    delete pkg['mikro-orm'].tsConfigPath;
  });

  test('disallows global install of CLI package', async () => {
    delete process.env.MIKRO_ORM_ALLOW_GLOBAL_CLI;
    await expect(CLIHelper.getConfiguration()).rejects.toThrow(
      `@mikro-orm/cli needs to be installed as a local dependency!`,
    );
  });

  test('skips local-dependency check under Deno', async () => {
    delete process.env.MIKRO_ORM_ALLOW_GLOBAL_CLI;
    const originalDeno = process.versions.deno;
    Object.defineProperty(process.versions, 'deno', { value: '2.7.14', configurable: true });

    try {
      await expect(CLIHelper.getConfiguration()).rejects.not.toThrow(
        '@mikro-orm/cli needs to be installed as a local dependency!',
      );
    } finally {
      if (originalDeno === undefined) {
        delete (process.versions as any).deno;
      } else {
        Object.defineProperty(process.versions, 'deno', { value: originalDeno, configurable: true });
      }
    }
  });

  test('names a configured TS config path skipped due to missing TS support', async () => {
    pathExistsMock.mockImplementation((path: string) => path.endsWith('.ts'));
    pkg['mikro-orm'].configPaths = ['./src/mikro-orm.config.ts'];
    process.env.MIKRO_ORM_CLI_PREFER_TS = '0';
    const error =
      "MikroORM config file './src/mikro-orm.config.ts' was skipped because TypeScript support is not available. Install a TypeScript loader (see `MIKRO_ORM_CLI_TS_LOADER`) or point `configPaths` to a compiled JS file.";
    await expect(CLIHelper.getConfiguration()).rejects.toThrow(error);

    // env vars must not silently replace an explicitly configured config file
    process.env.MIKRO_ORM_HOST = 'localhost';
    await expect(CLIHelper.getConfiguration()).rejects.toThrow(error);
    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [no mikro-orm.config]', async () => {
    delete process.env.MIKRO_ORM_ALLOW_GLOBAL_CONTEXT;
    await expect(CLIHelper.getConfiguration()).rejects.toThrow(
      `MikroORM config file not found in ['./src/mikro-orm.config.ts', './mikro-orm.config.ts', './src/mikro-orm.config.js', './mikro-orm.config.js']`,
    );

    process.env.MIKRO_ORM_TYPE = 'sqlite';
    process.env.MIKRO_ORM_ENTITIES = './entities-schema';
    process.env.MIKRO_ORM_DB_NAME = ':memory:';
    await expect(CLIHelper.getConfiguration()).resolves.toBeInstanceOf(Configuration);
    Object.keys(process.env)
      .filter(k => k.startsWith('MIKRO_ORM_'))
      .forEach(k => delete process.env[k]);
  });

  test('MIKRO_ORM_TYPE=mongo resolves to the mongo driver', async () => {
    process.env.MIKRO_ORM_TYPE = 'mongo';
    process.env.MIKRO_ORM_ENTITIES = './entities-schema';
    process.env.MIKRO_ORM_DB_NAME = 'foo_bar';
    const config = await CLIHelper.getConfiguration();
    expect(config.getDriver()).toBeInstanceOf(MongoDriver);
    Object.keys(process.env)
      .filter(k => k.startsWith('MIKRO_ORM_'))
      .forEach(k => delete process.env[k]);
  });

  test('disallows version mismatch of ORM packages', async () => {
    delete process.env.MIKRO_ORM_ALLOW_VERSION_MISMATCH;
    const spy = vi.spyOn(fs, 'getORMPackages');
    spy.mockReturnValueOnce(new Set(['@mikro-orm/weird-package']));
    const spy3 = vi.spyOn(Utils, 'getORMVersion');
    spy3.mockReturnValue('5.0.0');

    expect(() => fs.checkPackageVersion()).not.toThrow();

    spy.mockReturnValueOnce(new Set(['@mikro-orm/weird-package']));
    const spy2 = vi.spyOn(fs, 'getORMPackageVersion');
    spy2.mockReturnValueOnce('1.2.3');

    expect(() => fs.checkPackageVersion()).toThrow(`Bad @mikro-orm/weird-package version 1.2.3.
All official @mikro-orm/* packages need to have the exact same version as @mikro-orm/core (5.0.0).
Only exceptions are packages that don't live in the 'mikro-orm' repository: nestjs, sql-highlighter, mongo-highlighter.
Maybe you want to check, or regenerate your yarn.lock or package-lock.json file?`);

    expect(() => fs.checkPackageVersion()).not.toThrow();
    spy.mockRestore();
    spy2.mockRestore();
    spy3.mockRestore();
  });

  test('registerTypeScriptSupport works with tsconfig.json with comments', async () => {
    const register = vi.fn();
    register.mockReturnValueOnce({ config: { options: {} } });
    tryImportMock.mockImplementation(() => ({ default: { register } }));
    await expect(CLIHelper.registerTypeScriptSupport(import.meta.dirname + '/../tsconfig.json')).resolves.toBe(true);
    register.mockReturnValue({ config: {} });
    await expect(CLIHelper.registerTypeScriptSupport(import.meta.dirname + '/../tsconfig.json')).resolves.toBe(true);
    await expect(CLIHelper.registerTypeScriptSupport('./tests/tsconfig.json')).resolves.toBe(true);
    register.mockRestore();
  });

  test('gets ORM configuration [no package.json]', async () => {
    pathExistsMock.mockImplementation(path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('foo_bar');
    expect(conf.get('entities')).toEqual(['tests/foo']);
  });

  test('gets ORM configuration [from package.json] with promise', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-async.config.js`];
    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('foo_bar');
    expect(conf.get('entities')).toEqual(['tests/foo']);
    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [from package.json] by contextName from factory', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-factory.config.js`];

    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('tenant_default');
    expect(conf.get('entities')).toEqual(['tests/foo']);

    const conf2 = await CLIHelper.getConfiguration('example1');
    expect(conf2).toBeInstanceOf(Configuration);
    expect(conf2.get('dbName')).toBe('tenant_example1');
    expect(conf2.get('entities')).toEqual(['tests/foo']);

    await expect(async () => {
      return CLIHelper.getConfiguration('boom');
    }).rejects.toThrowError(/^MikroORM config 'boom' was not what the function exported from/);

    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [from package.json] by contextName from array', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-array.config.js`];

    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('foo_bar');
    expect(conf.get('user')).toBeUndefined();
    expect(conf.get('entities')).toEqual(['tests/foo']);

    const conf2 = await CLIHelper.getConfiguration('cfg2');
    expect(conf2).toBeInstanceOf(Configuration);
    expect(conf2.get('dbName')).toBe('foo_bar');
    expect(conf2.get('user')).toBe('user2');
    expect(conf2.get('entities')).toEqual(['tests/foo']);

    await expect(async () => {
      return CLIHelper.getConfiguration('unknown');
    }).rejects.toThrowError(/^MikroORM config 'unknown' was not found within the config file/);

    delete pkg['mikro-orm'].configPaths;
  });

  test('fail to get ORM configuration [from package.json] because of duplicate config name', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-array-invalid.config.js`];

    await expect(async () => {
      return CLIHelper.getConfiguration();
    }).rejects.toThrowError(/^MikroORM config 'default' is not unique within the array exported/);

    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [from package.json] by contextName from array with factories', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-factory-array.config.js`];

    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('foo_bar');
    expect(conf.get('user')).toBeUndefined();
    expect(conf.get('entities')).toEqual(['tests/foo']);

    const conf2 = await CLIHelper.getConfiguration('example1');
    expect(conf2).toBeInstanceOf(Configuration);
    expect(conf2.get('dbName')).toBe('tenant_example1');
    expect(conf2.get('user')).toBeUndefined();
    expect(conf2.get('entities')).toEqual(['tests/foo']);

    const conf3 = await CLIHelper.getConfiguration('boom');
    expect(conf3).toBeInstanceOf(Configuration);
    expect(conf3.get('dbName')).toBe('tenant_boom');
    expect(conf3.get('user')).toBe('user2');
    expect(conf3.get('entities')).toEqual(['tests/foo']);

    await expect(async () => {
      return CLIHelper.getConfiguration('unknown');
    }).rejects.toThrowError(/^MikroORM config 'unknown' was not found within the config file/);

    delete pkg['mikro-orm'].configPaths;
  });

  test('fail to get ORM configuration [from package.json] because of invalid default export', async () => {
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-invalid.config.js`];

    await expect(async () => {
      return CLIHelper.getConfiguration();
    }).rejects.toThrowError(/^MikroORM config 'default' was not what the default export from/);

    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [from package.json] with rejected promise', async () => {
    expect.assertions(1);
    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'].configPaths = [`${fs.normalizePath(process.cwd())}/mikro-orm-async-catch.config.js`];
    await expect(CLIHelper.getConfiguration()).rejects.toEqual('FooError');
    delete pkg['mikro-orm'].configPaths;
  });

  test('gets ORM configuration [from package.json]', async () => {
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    pkg['mikro-orm'].preferTs = true;
    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('dbName')).toBe('foo_bar');
    expect(conf.get('entities')).toEqual(['tests/foo']);
  });

  test('gets ORM instance', async () => {
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    delete pkg['mikro-orm'].preferTs;
    const orm = await CLIHelper.getORM(undefined, undefined, { discovery: { warnWhenNoEntities: false } });
    expect(orm).toBeInstanceOf(MikroORM);
    expect(orm.config.get('preferTs')).toBe(true);
    await orm.close(true);
  });

  test('preserves user-provided extensions when passing CLI opts (GH #7613)', async () => {
    const mongoConfig = { ...config, extensions: [MongoMigrator] };
    dynamicImportMock.mockImplementation(id => {
      const str = id as string;
      if (/\/mikro-orm\.config\.(ts|js)$/.test(str)) {
        return mongoConfig;
      }
      return resolve(id);
    });
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    delete pkg['mikro-orm'].preferTs;
    const orm = await CLIHelper.getORM(undefined, undefined, {
      pool: { min: 1, max: 2 },
      discovery: { warnWhenNoEntities: false },
    });
    expect(orm.migrator).toBeInstanceOf(MongoMigrator);
    await orm.close(true);
  });

  test('gets ORM instance [swc]', async () => {
    pathExistsMock.mockImplementation(async path => {
      if ((path as string).endsWith('.json')) {
        return true;
      }

      return (path as string).endsWith(fs.normalizePath(process.cwd() + '/mikro-orm.config.ts'));
    });
    pkg['mikro-orm'].preferTs = true;
    await expect(CLIHelper.getORM()).rejects.toThrow('No entities were discovered');
    const orm = await CLIHelper.getORM(undefined, undefined, { discovery: { warnWhenNoEntities: false } });
    expect(orm).toBeInstanceOf(MikroORM);
    expect(orm.config.get('preferTs')).toBe(true);
    await orm.close(true);
  });

  test('builder (schema drop)', async () => {
    const args = { option: vi.fn() };
    SchemaCommandFactory.configureSchemaCommand(args as any, 'drop');
    expect(args.option.mock.calls).toHaveLength(6);
    expect(args.option.mock.calls[0][0]).toBe('r');
    expect(args.option.mock.calls[0][1]).toMatchObject({ alias: 'run', type: 'boolean' });
    expect(args.option.mock.calls[1][0]).toBe('d');
    expect(args.option.mock.calls[1][1]).toMatchObject({ alias: 'dump', type: 'boolean' });
    expect(args.option.mock.calls[2][0]).toBe('fk-checks');
    expect(args.option.mock.calls[2][1]).toMatchObject({ type: 'boolean' });
    expect(args.option.mock.calls[3][0]).toBe('schema');
    expect(args.option.mock.calls[3][1]).toMatchObject({ type: 'string' });
    expect(args.option.mock.calls[4][0]).toBe('drop-migrations-table');
    expect(args.option.mock.calls[4][1]).toMatchObject({ type: 'boolean' });
    expect(args.option.mock.calls[5][0]).toBe('drop-db');
    expect(args.option.mock.calls[5][1]).toMatchObject({ type: 'boolean' });
  });

  test('builder (schema update)', async () => {
    const args = { option: vi.fn() };
    SchemaCommandFactory.configureSchemaCommand(args as any, 'update');
    expect(args.option.mock.calls).toHaveLength(6);
    expect(args.option.mock.calls[0][0]).toBe('r');
    expect(args.option.mock.calls[0][1]).toMatchObject({ alias: 'run', type: 'boolean' });
    expect(args.option.mock.calls[1][0]).toBe('d');
    expect(args.option.mock.calls[1][1]).toMatchObject({ alias: 'dump', type: 'boolean' });
    expect(args.option.mock.calls[2][0]).toBe('fk-checks');
    expect(args.option.mock.calls[2][1]).toMatchObject({ type: 'boolean' });
    expect(args.option.mock.calls[3][0]).toBe('schema');
    expect(args.option.mock.calls[3][1]).toMatchObject({ type: 'string' });
    expect(args.option.mock.calls[4][0]).toBe('safe');
    expect(args.option.mock.calls[4][1]).toMatchObject({ type: 'boolean' });
    expect(args.option.mock.calls[5][0]).toBe('drop-tables');
    expect(args.option.mock.calls[5][1]).toMatchObject({ type: 'boolean' });
  });

  test('builder (schema fresh)', async () => {
    const args = { option: vi.fn() };
    SchemaCommandFactory.configureSchemaCommand(args as any, 'fresh');
    expect(args.option.mock.calls).toHaveLength(4);
    expect(args.option.mock.calls[0][0]).toBe('r');
    expect(args.option.mock.calls[0][1]).toMatchObject({ alias: 'run', type: 'boolean' });
    expect(args.option.mock.calls[1][0]).toBe('schema');
    expect(args.option.mock.calls[1][1]).toMatchObject({ type: 'string' });
    expect(args.option.mock.calls[2][0]).toBe('seed');
    expect(args.option.mock.calls[2][1]).toMatchObject({ type: 'string' });
    expect(args.option.mock.calls[3][0]).toBe('drop-db');
    expect(args.option.mock.calls[3][1]).toMatchObject({ type: 'boolean' });
  });

  test('getModuleVersion', async () => {
    readJSONSyncMock.mockRestore();
    expect(CLIHelper.getModuleVersion('pg')).toMatch(/\d+\.\d+\.\d+/);
    expect(CLIHelper.getModuleVersion('mysql2')).toMatch(/\d+\.\d+\.\d+/);
    expect(CLIHelper.getModuleVersion('does-not-exist')).toBe('');
  });

  test('getDriverDependencies', async () => {
    expect(CLIHelper.getDriverDependencies(new Configuration({}, false))).toEqual([]);
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    expect(
      CLIHelper.getDriverDependencies(await CLIHelper.getConfiguration('default', await CLIHelper.getConfigPaths())),
    ).toEqual(['mongodb']);
  });

  test('dumpDependencies', async () => {
    const cwd = process.cwd;
    process.cwd = () => '/foo/bar';
    const logSpy = vi.spyOn(console, 'log');
    logSpy.mockImplementation(i => i);
    CLIHelper.dumpDependencies();
    expect(logSpy.mock.calls[0][0]).toBe(' - dependencies:');
    expect(logSpy.mock.calls[1][0]).toMatch('- mikro-orm');
    expect(logSpy.mock.calls[2][0]).toMatch(/ {3}- node [.\w]+/);
    expect(logSpy.mock.calls[3][0]).toBe(' - package.json not found');
    process.cwd = cwd;

    logSpy.mock.calls.length = 0;
    pathExistsMock.mockReturnValue(true);
    readJSONSyncMock.mockRestore();
    CLIHelper.dumpDependencies();
    expect(logSpy.mock.calls[0][0]).toBe(' - dependencies:');
    expect(logSpy.mock.calls[1][0]).toMatch('- mikro-orm');
    expect(logSpy.mock.calls[2][0]).toMatch(/ {3}- node [.\w]+/);
    expect(logSpy.mock.calls[3][0]).toMatch(/ {3}- typescript [.\w]+/);
    expect(logSpy.mock.calls[4][0]).toBe(' - package.json found');
    logSpy.mockRestore();
  });

  test('getSettings', async () => {
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    pkg['mikro-orm'] = undefined;

    expect(CLIHelper.getSettings()).toEqual({});
    await expect(CLIHelper.getConfiguration('default', await CLIHelper.getConfigPaths())).resolves.toBeInstanceOf(
      Configuration,
    );

    process.env.MIKRO_ORM_CLI_PREFER_TS = '1';
    process.env.MIKRO_ORM_CLI_TS_CONFIG_PATH = 'foo/tsconfig.json';
    expect(CLIHelper.getSettings()).toEqual({
      preferTs: true,
      tsConfigPath: 'foo/tsconfig.json',
    });
  });

  test('getPackageConfig checks parent folders for package.json', async () => {
    getPackageConfigMock.mockRestore();
    pkg['mikro-orm'] = { preferTs: true };

    // lookup the root package.json in CWD
    const ret1 = fs.getPackageConfig(import.meta.dirname);
    expect(ret1['mikro-orm'].preferTs).toBe(true);

    // check we fallback to `{}` if we reach root folder. Use `os.tmpdir()` so the
    // upward walk reaches FS root regardless of where the repo is checked out
    // (e.g. when running from a git worktree nested inside the main repo).
    const ret2 = fs.getPackageConfig(os.tmpdir());
    expect(ret2).toEqual({});

    pkg['mikro-orm'] = undefined;
  });

  test('isESM', async () => {
    expect(CLIHelper.isESM()).toBe(true);

    const packageSpy = vi.spyOn(fs, 'getPackageConfig');
    packageSpy.mockReturnValueOnce({});
    expect(CLIHelper.isESM()).toBe(false);

    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    const conf = await CLIHelper.getConfiguration();
    expect(conf).toBeInstanceOf(Configuration);
    expect(conf.get('entityGenerator')?.esmImport).toEqual(true);
    packageSpy.mockRestore();
  });

  describe('commonJSCompat', () => {
    afterEach(() => {
      delete (globalThis as any).dynamicImportProvider;
      pkg.type = 'module';
    });

    test('is noop for ESM projects', () => {
      delete (globalThis as any).dynamicImportProvider;
      const options: any = {};
      CLIHelper.commonJSCompat(options);
      expect(options.dynamicImportProvider).toBeUndefined();
      expect((globalThis as any).dynamicImportProvider).toBeUndefined();
    });

    test('sets createRequire fallback when no provider exists', () => {
      pkg.type = 'commonjs';
      const options: any = {};
      CLIHelper.commonJSCompat(options);
      expect(typeof options.dynamicImportProvider).toBe('function');
      expect((globalThis as any).dynamicImportProvider).toBe(options.dynamicImportProvider);
    });

    test('preserves existing globalThis.dynamicImportProvider', () => {
      pkg.type = 'commonjs';
      const existingProvider = vi.fn();
      (globalThis as any).dynamicImportProvider = existingProvider;
      const options: any = {};
      CLIHelper.commonJSCompat(options);
      expect(options.dynamicImportProvider).toBe(existingProvider);
      expect((globalThis as any).dynamicImportProvider).toBe(existingProvider);
    });

    test('prefers options.dynamicImportProvider over globalThis', () => {
      pkg.type = 'commonjs';
      const optionsProvider = vi.fn();
      (globalThis as any).dynamicImportProvider = vi.fn();
      const options: any = { dynamicImportProvider: optionsProvider };
      CLIHelper.commonJSCompat(options);
      expect(options.dynamicImportProvider).toBe(optionsProvider);
      expect((globalThis as any).dynamicImportProvider).toBe(optionsProvider);
    });
  });

  describe.each(['jiti', 'tsimp'] as const)('registers %s loader with dynamicImportProvider callback', loader => {
    afterEach(() => {
      delete (globalThis as any).dynamicImportProvider;
    });

    test('sets dynamicImportProvider', async () => {
      tryImportMock.mockReturnValueOnce({});
      delete (globalThis as any).dynamicImportProvider;

      await CLIHelper.registerTypeScriptSupport('tsconfig.json', loader);

      expect(typeof (globalThis as any).dynamicImportProvider).toBe('function');
    });

    test('keeps dynamicImportProvider after ORM init', async () => {
      tryImportMock.mockReturnValueOnce({});
      delete (globalThis as any).dynamicImportProvider;
      pathExistsMock.mockImplementation(async path => {
        const str = path as string;
        return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
      });

      await CLIHelper.registerTypeScriptSupport('tsconfig.json', loader);
      const provider = (globalThis as any).dynamicImportProvider;
      const orm = await CLIHelper.getORM(undefined, undefined, { discovery: { warnWhenNoEntities: false } });

      expect((globalThis as any).dynamicImportProvider).toBe(provider);
      await orm.close(true);
    });
  });

  test('dumpTable', async () => {
    const dumpSpy = vi.spyOn(CLIHelper, 'dump');
    dumpSpy.mockImplementation(() => void 0);
    CLIHelper.dumpTable({
      columns: ['Name', 'Executed at'],
      rows: [
        ['val 1', 'val 2'],
        ['val 3', 'val 4'],
        ['val 5', 'val 6'],
      ],
      empty: 'Empty...',
    });
    expect(dumpSpy.mock.calls[0][0]).toMatchInlineSnapshot(`
      "┌───────┬─────────────┐
      │ Name  │ Executed at │
      ├───────┼─────────────┤
      │ val 1 │ val 2       │
      │ val 3 │ val 4       │
      │ val 5 │ val 6       │
      └───────┴─────────────┘"
    `);
    CLIHelper.dumpTable({
      columns: ['Name', 'Executed at'],
      rows: [],
      empty: 'Empty...',
    });
    expect(dumpSpy.mock.calls[1][0]).toMatchInlineSnapshot(`"Empty..."`);
    dumpSpy.mockRestore();
  });

  test('isDBConnected', async () => {
    await expect(CLIHelper.isDBConnected(new Configuration({}, false))).resolves.toEqual(false);
    pathExistsMock.mockImplementation(async path => {
      const str = path as string;
      return str.includes('/mikro-orm.config.js') && !str.includes('/src/mikro-orm.config.js');
    });
    await expect(CLIHelper.isDBConnected(await CLIHelper.getConfiguration())).resolves.toEqual(true);
  });

  test('getConfigPaths', async () => {
    process.argv = ['node', 'start.js'];
    process.env.MIKRO_ORM_CLI_CONFIG = './override/orm-config.ts';
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      './override/orm-config.ts',
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './src/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);
    delete process.env.MIKRO_ORM_CLI_CONFIG;
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './src/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);

    process.env.MIKRO_ORM_CLI_PREFER_TS = '1';
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './src/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);
    delete process.env.MIKRO_ORM_CLI_PREFER_TS;

    pkg['mikro-orm'] = { preferTs: true };
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './src/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);
    pkg['mikro-orm'] = undefined;

    pathExistsMock.mockReturnValue(true);
    pkg['mikro-orm'] = { configPaths: ['orm-config'] };
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      'orm-config',
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './dist/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);

    // allows explicit opt-out
    pkg['mikro-orm'].preferTs = false;
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      'orm-config',
      './dist/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);

    pkg['mikro-orm'].preferTs = true;
    await expect(CLIHelper.getConfigPaths()).resolves.toEqual([
      'orm-config',
      './src/mikro-orm.config.ts',
      './mikro-orm.config.ts',
      './dist/mikro-orm.config.js',
      './mikro-orm.config.js',
    ]);
  });

  test('configures yargs instance', async () => {
    const cli = (await configure()) as any;
    expect(cli.$0).toBe('mikro-orm');
    expect(cli.getInternalMethods().getCommandInstance().getCommands()).toEqual([
      'cache:clear',
      'cache:generate',
      'compile',
      'discovery:export',
      'generate-entities',
      'database:create',
      'database:import',
      'seeder:run',
      'seeder:create',
      'encryption:generate-key',
      'encryption:reencrypt',
      'schema:create',
      'schema:drop',
      'schema:update',
      'schema:fresh',
      'migration:create',
      'migration:up',
      'migration:down',
      'migration:list',
      'migration:check',
      'migration:pending',
      'migration:fresh',
      'migration:log',
      'migration:unlog',
      'migration:rollup',
      'debug',
    ]);
  });
});
