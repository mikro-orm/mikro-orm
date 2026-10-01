import type {
  Constructor,
  IMigrationGenerator,
  IMigrationRunner,
  IMigrator,
  IMigratorStorage,
  MaybePromise,
  Migration,
  MigrationInfo,
  MigrationResult,
  MigrationRow,
  MigratorEvent,
} from '../typings.js';
import type { Transaction } from '../connections/Connection.js';
import type { Configuration, MigrationsOptions } from './Configuration.js';
import type { EntityManagerType, IDatabaseDriver } from '../drivers/IDatabaseDriver.js';
import { Utils } from './Utils.js';

interface RunnableMigration {
  name: string;
  path?: string;
  up: (afterRun?: (tx?: Transaction) => Promise<void>) => MaybePromise<void>;
  down: (afterRun?: (tx?: Transaction) => Promise<void>) => MaybePromise<void>;
}

type NormalizedMigrateOptions = {
  from?: string;
  /** After normalization, `to` is either a migration name (string) or `0` to revert all. */
  to?: string | 0;
  migrations?: string[];
  schema?: string;
};

type MigrateOptions = {
  from?: string | number;
  to?: string | number;
  migrations?: string[];
  transaction?: Transaction;
  schema?: string;
};

export abstract class AbstractMigrator<D extends IDatabaseDriver> implements IMigrator {
  protected runner!: IMigrationRunner;
  protected storage!: IMigratorStorage;
  protected generator!: IMigrationGenerator;
  protected readonly driver: D;
  protected readonly config: Configuration;
  protected readonly options: MigrationsOptions;
  protected absolutePath!: string;
  protected initialized = false;
  #pathsEnsured = false;
  readonly #listeners = new Map<string, Set<(event: MigrationInfo) => MaybePromise<void>>>();

  constructor(protected readonly em: D[typeof EntityManagerType]) {
    this.driver = this.em.getDriver() as D;
    this.config = this.em.config;
    this.options = this.config.get('migrations');
    this.initServices();
    this.registerDefaultListeners();
  }

  protected abstract createRunner(): IMigrationRunner;
  protected abstract createStorage(): IMigratorStorage;
  protected abstract getDefaultGenerator(): IMigrationGenerator;
  abstract create(
    path?: string,
    blank?: boolean,
    initial?: boolean,
    name?: string,
  ): Promise<{ fileName: string; code: string; diff: { up: string[]; down: string[] } }>;
  abstract checkSchema(): Promise<boolean>;
  abstract createInitial(
    path?: string,
    name?: string,
    blank?: boolean,
  ): Promise<{ fileName: string; code: string; diff: { up: string[]; down: string[] } }>;

  /**
   * @inheritDoc
   */
  on(eventName: MigratorEvent, listener: (event: MigrationInfo) => MaybePromise<void>): this {
    if (!this.#listeners.has(eventName)) {
      this.#listeners.set(eventName, new Set());
    }

    this.#listeners.get(eventName)!.add(listener);

    return this;
  }

  /**
   * @inheritDoc
   */
  off(eventName: MigratorEvent, listener: (event: MigrationInfo) => MaybePromise<void>): this {
    this.#listeners.get(eventName)?.delete(listener);
    return this;
  }

  /**
   * @inheritDoc
   */
  async getExecuted(options?: { schema?: string }): Promise<MigrationRow[]> {
    await this.init();
    const schema = options?.schema ?? this.options.schema;
    this.storage.setRunSchema?.(schema);

    try {
      return await this.storage.getExecutedMigrations();
    } finally {
      this.storage.unsetRunSchema?.();
    }
  }

  /**
   * @inheritDoc
   */
  async setBreakpoint(name: string, breakpoint = true, options?: { schema?: string }): Promise<void> {
    await this.init();
    this.storage.setRunSchema?.(options?.schema ?? this.options.schema);

    try {
      const fileName = /^\d{14}$/.test(name) ? this.getTimestampPrefix(name) : name;
      await this.storage.setBreakpoint({ name: fileName, breakpoint });
    } finally {
      this.storage.unsetRunSchema?.();
    }
  }

  /**
   * @inheritDoc
   */
  async getPending(options?: { schema?: string }): Promise<MigrationInfo[]> {
    await this.init();
    const schema = options?.schema ?? this.options.schema;
    this.storage.setRunSchema?.(schema);

    try {
      const all = await this.discoverMigrations();
      const executed = new Set(await this.storage.executed());
      return all.filter(m => !executed.has(m.name)).map(m => ({ name: m.name, path: m.path }));
    } finally {
      this.storage.unsetRunSchema?.();
    }
  }

  /**
   * @inheritDoc
   */
  async up(options?: string | string[] | MigrateOptions): Promise<MigrationInfo[]> {
    return this.runMigrations('up', options);
  }

  /**
   * @inheritDoc
   */
  async down(options?: string | string[] | Omit<MigrateOptions, 'from'>): Promise<MigrationInfo[]> {
    return this.runMigrations('down', options);
  }

  /**
   * @inheritDoc
   */
  async rollup(migrations?: string[]): Promise<MigrationResult> {
    await this.init();
    const { fs } = await import('@mikro-orm/core/fs-utils');

    const all = await this.discoverMigrations();
    const executed = await this.storage.getExecutedMigrations();
    const executedNames = executed.map(row => this.storage.getMigrationName(row.name));
    const executedSet = new Set(executedNames);

    let toRollup: RunnableMigration[];

    if (migrations && migrations.length > 0) {
      const requested = new Set(this.resolveNames(migrations, all));
      toRollup = all.filter(m => requested.has(m.name));
      const notExecuted = toRollup.filter(m => !executedSet.has(m.name));

      if (notExecuted.length > 0) {
        throw new Error(
          `Cannot roll up migrations that have not been executed: ${notExecuted.map(m => m.name).join(', ')}`,
        );
      }
    } else {
      toRollup = all.filter(m => executedSet.has(m.name));
    }

    if (toRollup.length < 2) {
      throw new Error('At least 2 executed migrations are required for rollup');
    }

    this.assertNoBreakpoint(
      executed,
      toRollup.map(migration => migration.name),
      'roll up',
    );

    const withoutPath = toRollup.filter(m => !m.path);

    if (withoutPath.length > 0) {
      throw new Error(
        `Cannot roll up migrations without file paths (class-based migrations): ${withoutPath.map(m => m.name).join(', ')}`,
      );
    }

    const upBodies: string[] = [];
    const downBodies: string[] = [];
    const placeholder = `__mikro_orm_rollup_${Date.now()}__`;

    for (const migration of toRollup) {
      const source = await fs.readFile(migration.path!);
      const upBody = this.extractMethodBody(source, 'up');
      const downBody = this.extractMethodBody(source, 'down');

      if (upBody) {
        upBodies.push(`    // --- merged from ${migration.name} ---\n${upBody}`);
      }

      if (downBody) {
        downBodies.unshift(`    // --- merged from ${migration.name} ---\n${downBody}`);
      }
    }

    const diff = {
      up: [placeholder],
      down: downBodies.length > 0 ? [placeholder] : [],
    };
    const [templateCode, fileName] = await this.generator.generate(diff);
    const placeholderRe = new RegExp(`^.*${placeholder}.*$`, 'm');
    let code = templateCode.replace(placeholderRe, upBodies.join('\n'));

    if (downBodies.length > 0) {
      code = code.replace(placeholderRe, downBodies.join('\n'));
    }

    await fs.writeFile(fs.normalizePath(this.absolutePath, fileName), code, { flush: true });

    const updateStorage = async () => {
      for (const migration of toRollup) {
        await this.storage.unlogMigration({ name: migration.name });
      }

      await this.storage.logMigration({ name: fileName.replace(/\.[jt]s$/, '') });
    };

    if (this.options.transactional) {
      await this.driver.getConnection().transactional(async trx => {
        this.storage.setMasterMigration(trx);

        try {
          await updateStorage();
        } finally {
          this.storage.unsetMasterMigration();
        }
      });
    } else {
      await updateStorage();
    }

    await Promise.all(toRollup.map(migration => fs.unlink(migration.path!)));

    return { fileName, code, diff: { up: [], down: [] } };
  }

  /**
   * Extracts the body of a method from migration source code using brace counting.
   * Returns the raw lines between the opening and closing braces, or empty string if not found.
   * @internal
   */
  private extractMethodBody(source: string, methodName: string): string {
    const lines = source.split('\n');
    // match method declarations, not occurrences in comments/strings — require preceding whitespace or keyword
    const methodPattern = new RegExp(`^\\s+(?:override\\s+|async\\s+)*${methodName}\\s*\\(`);
    let methodLine = -1;

    for (let i = 0; i < lines.length; i++) {
      if (methodPattern.test(lines[i])) {
        methodLine = i;
        break;
      }
    }

    if (methodLine === -1) {
      return '';
    }

    let braceCount = 0;
    let bodyStart = -1;
    let bodyEnd = -1;
    let bodyStartCol = -1;
    let bodyEndCol = -1;
    let inBacktick = false;
    let inBlockComment = false;
    // stack tracks brace depth at which each template expression `${...}` was entered
    const templateExprStack: number[] = [];

    for (let i = methodLine; i < lines.length; i++) {
      const line = lines[i];

      for (let j = 0; j < line.length; j++) {
        // handle multi-line block comments
        if (inBlockComment) {
          if (line[j] === '*' && j + 1 < line.length && line[j + 1] === '/') {
            inBlockComment = false;
            j++;
          }

          continue;
        }

        // handle multi-line template literals
        if (inBacktick) {
          if (line[j] === '\\') {
            j++;
          } else if (line[j] === '`') {
            inBacktick = false;
          } else if (line[j] === '$' && j + 1 < line.length && line[j + 1] === '{') {
            // entering template expression — resume brace counting
            templateExprStack.push(braceCount);
            inBacktick = false;
            j++; // skip the {
            braceCount++;
          }

          continue;
        }

        const ch = line[j];

        // single/double quoted strings (single-line only)
        if (ch === "'" || ch === '"') {
          const quote = ch;
          j++;

          while (j < line.length) {
            if (line[j] === '\\') {
              j++;
            } else if (line[j] === quote) {
              break;
            }

            j++;
          }

          continue;
        }

        // template literal start
        if (ch === '`') {
          inBacktick = true;
          continue;
        }

        // single-line comment
        if (ch === '/' && j + 1 < line.length && line[j + 1] === '/') {
          break;
        }

        // block comment start
        if (ch === '/' && j + 1 < line.length && line[j + 1] === '*') {
          inBlockComment = true;
          j++;
          continue;
        }

        if (ch === '{') {
          if (braceCount === 0) {
            bodyStart = i;
            bodyStartCol = j + 1;
          }

          braceCount++;
        } else if (ch === '}') {
          braceCount--;

          // closing a template expression — re-enter backtick mode
          if (templateExprStack.length > 0 && braceCount === templateExprStack[templateExprStack.length - 1]) {
            templateExprStack.pop();
            inBacktick = true;
            continue;
          }

          if (braceCount === 0) {
            bodyEnd = i;
            bodyEndCol = j;
            break;
          }
        }
      }

      if (bodyEnd !== -1) {
        break;
      }
    }

    if (bodyStart === -1 || bodyEnd === -1) {
      return '';
    }

    // single-line method body: extract content between braces on the same line
    if (bodyStart === bodyEnd) {
      const content = lines[bodyStart].slice(bodyStartCol, bodyEndCol).trim();
      return content ? `    ${content}` : '';
    }

    return lines.slice(bodyStart + 1, bodyEnd).join('\n');
  }

  abstract getStorage(): IMigratorStorage;

  /**
   * @inheritDoc
   */
  async logMigration(name: string): Promise<void> {
    await this.init();
    await this.storage.ensureTable?.();
    await this.storage.logMigration({ name });
  }

  /**
   * @inheritDoc
   */
  async unlogMigration(name: string): Promise<void> {
    await this.init();
    await this.storage.ensureTable?.();
    const normalized = this.storage.getMigrationName(name);
    this.assertNoBreakpoint(await this.storage.getExecutedMigrations(), [normalized], 'unlog');
    await this.storage.unlogMigration({ name });
  }

  protected async init(): Promise<void> {
    if (this.initialized) {
      return;
    }

    this.initialized = true;
    await this.initPaths();
  }

  /** Resolves the migrations path (including source folder auto-detection) without touching the filesystem. */
  protected async resolvePaths(): Promise<void> {
    if (this.absolutePath || this.options.migrationsList) {
      return;
    }

    const { fs } = await import('@mikro-orm/core/fs-utils');
    this.detectSourceFolder(fs);

    /* v8 ignore next */
    const key = this.config.get('preferTs', Utils.detectTypeScriptSupport()) && this.options.pathTs ? 'pathTs' : 'path';
    this.absolutePath = fs.absolutePath(this.options[key]!, this.config.get('baseDir'));
  }

  protected async initPaths(): Promise<void> {
    await this.resolvePaths();

    if (this.#pathsEnsured || this.options.migrationsList) {
      return;
    }

    this.#pathsEnsured = true;
    const { fs } = await import('@mikro-orm/core/fs-utils');

    try {
      fs.ensureDir(this.absolutePath);
    } catch {
      // read-only filesystem — read-only operations (e.g. `getPending` with a
      // snapshot) may still succeed; write operations will fail on their own
    }
  }

  protected initServices(): void {
    this.runner = this.createRunner();
    this.storage = this.createStorage();

    if (this.options.generator) {
      this.generator = new this.options.generator(this.driver, this.config.getNamingStrategy(), this.options);
    } else {
      this.generator = this.getDefaultGenerator();
    }
  }

  protected resolve(params: { name: string; path: string }): RunnableMigration {
    const createMigrationHandler = async (method: 'up' | 'down', afterRun?: (tx?: Transaction) => Promise<void>) => {
      const { fs } = await import('@mikro-orm/core/fs-utils');
      const migration = await fs.dynamicImport(params.path);
      const MigrationClass = Object.values(migration).find(
        cls => typeof cls === 'function' && typeof cls.constructor === 'function',
      ) as Constructor<Migration>;
      const instance = new MigrationClass(this.driver, this.config);

      await this.runner.run(instance, method, afterRun);
    };

    return {
      name: this.storage.getMigrationName(params.name),
      path: params.path,
      up: afterRun => createMigrationHandler('up', afterRun),
      down: afterRun => createMigrationHandler('down', afterRun),
    };
  }

  protected initialize(MigrationClass: Constructor<Migration>, name?: string): RunnableMigration {
    const instance = new MigrationClass(this.driver, this.config);

    return {
      // the constructor name is the last resort, minifiers can mangle it (e.g. when bundling)
      name: this.storage.getMigrationName(name ?? instance.name ?? MigrationClass.name),
      up: afterRun => this.runner.run(instance, 'up', afterRun),
      down: afterRun => this.runner.run(instance, 'down', afterRun),
    };
  }

  /**
   * Checks if `src` folder exists, it so, tries to adjust the migrations and seeders paths automatically to use it.
   * If there is a `dist` or `build` folder, it will be used for the JS variant (`path` option), while the `src` folder will be
   * used for the TS variant (`pathTs` option).
   *
   * If the default folder exists (e.g. `/migrations`), the config will respect that, so this auto-detection should not
   * break existing projects, only help with the new ones.
   */
  private detectSourceFolder(fs: { pathExists(path: string): boolean }): void {
    const baseDir = this.config.get('baseDir');
    const defaultPath = './migrations';

    if (!fs.pathExists(baseDir + '/src')) {
      this.options.path ??= defaultPath;
      return;
    }

    const exists = fs.pathExists(`${baseDir}/${defaultPath}`);
    const distDir = fs.pathExists(baseDir + '/dist');
    const buildDir = fs.pathExists(baseDir + '/build');
    // if neither `dist` nor `build` exist, we use the `src` folder as it might be a JS project without building, but with `src` folder
    /* v8 ignore next */
    const path = distDir ? './dist' : buildDir ? './build' : './src';

    // only if the user did not provide any values and if the default path does not exist
    if (!this.options.path && !this.options.pathTs && !exists) {
      this.options.path = `${path}/migrations`;
      this.options.pathTs = './src/migrations';
    }
  }

  private registerDefaultListeners(): void {
    /* v8 ignore else */
    if (!this.options.silent) {
      const logger = this.config.getLogger();
      this.on('migrating', event => logger.log('migrator', `Processing '${event.name}'`, { enabled: true }));
      this.on('migrated', event => logger.log('migrator', `Applied '${event.name}'`, { enabled: true }));
      this.on('reverting', event => logger.log('migrator', `Processing '${event.name}'`, { enabled: true }));
      this.on('reverted', event => logger.log('migrator', `Reverted '${event.name}'`, { enabled: true }));
    }
  }

  private async emit(event: string, data: MigrationInfo): Promise<void> {
    for (const listener of this.#listeners.get(event) ?? []) {
      await listener(data);
    }
  }

  protected async discoverMigrations(): Promise<RunnableMigration[]> {
    if (this.options.migrationsList) {
      return this.options.migrationsList.map(migration => {
        if (typeof migration === 'function') {
          return this.initialize(migration);
        }

        return this.initialize(migration.class, migration.name);
      });
    }

    const { fs } = await import('@mikro-orm/core/fs-utils');
    const pattern = fs.normalizePath(this.absolutePath, this.options.glob!);
    const files: string[] = fs.glob(pattern).sort();

    return files.map(filePath =>
      this.resolve({
        name: filePath.replace(/\\/g, '/').split('/').pop()!,
        path: filePath,
      }),
    );
  }

  private async executeMigrations(
    method: 'up' | 'down',
    options: NormalizedMigrateOptions = {},
  ): Promise<MigrationInfo[]> {
    const all = await this.discoverMigrations();
    let toRun: RunnableMigration[];

    if (method === 'up') {
      toRun = this.filterUp(all, new Set(await this.storage.executed()), options);
    } else {
      toRun = this.filterDown(all, await this.storage.getExecutedMigrations(), options);
    }

    const result: MigrationInfo[] = [];
    const eventBefore: MigratorEvent = method === 'up' ? 'migrating' : 'reverting';
    const eventAfter: MigratorEvent = method === 'up' ? 'migrated' : 'reverted';

    for (const migration of toRun) {
      const event: MigrationInfo = { name: migration.name, path: migration.path };
      await this.emit(eventBefore, event);
      // log inside the runner's tx (if any) so a logMigration failure rolls the migration back
      await migration[method](async tx => {
        if (method === 'up') {
          await this.storage.logMigration({ name: migration.name }, tx);
        } else {
          await this.storage.unlogMigration({ name: migration.name }, tx);
        }
      });

      await this.emit(eventAfter, event);
      result.push(event);
    }

    return result;
  }

  private filterUp(
    all: RunnableMigration[],
    executed: Set<string>,
    options: NormalizedMigrateOptions,
  ): RunnableMigration[] {
    let pending = all.filter(m => !executed.has(m.name));

    if (options.migrations) {
      const set = new Set(this.resolveNames(options.migrations, all));
      return pending.filter(m => set.has(m.name));
    }

    if (options.from) {
      const [from] = this.resolveNames([options.from], all);
      const idx = all.findIndex(m => m.name === from);
      const names = new Set(all.slice(idx + 1).map(m => m.name));
      pending = pending.filter(m => names.has(m.name));
    }

    if (options.to && typeof options.to === 'string') {
      const [to] = this.resolveNames([options.to], all);
      const idx = all.findIndex(m => m.name === to);
      const names = new Set(all.slice(0, idx + 1).map(m => m.name));
      pending = pending.filter(m => names.has(m.name));
    }

    return pending;
  }

  private filterDown(
    all: RunnableMigration[],
    executed: MigrationRow[],
    options: NormalizedMigrateOptions,
  ): RunnableMigration[] {
    const migrationMap = new Map(all.map(m => [m.name, m]));
    const executedReversed = executed.map(row => this.storage.getMigrationName(row.name)).reverse();
    const known = executedReversed.map(name => ({ name }));
    let names: string[];

    if (options.migrations) {
      const set = new Set(this.resolveNames(options.migrations, known));
      names = executedReversed.filter(name => set.has(name));
    } else if (options.to === 0) {
      names = executedReversed;
    } else if (options.to) {
      const [to] = this.resolveNames([options.to], known);
      names = executedReversed.slice(0, executedReversed.indexOf(to));
    } else {
      names = executedReversed.slice(0, 1);
    }

    this.assertNoBreakpoint(executed, names, 'revert');
    const missing = options.migrations ? names.filter(name => !migrationMap.has(name)) : [];

    if (missing.length > 0) {
      throw new Error(`Migrations not found: ${missing.join(', ')}`);
    }

    return names.map(name => migrationMap.get(name)!).filter(Boolean);
  }

  private assertNoBreakpoint(executed: MigrationRow[], names: string[], operation: string): void {
    const index = executed.findLastIndex(row => row.breakpoint);

    if (index < 0) {
      return;
    }

    const requested = new Set(names);

    for (let i = 0; i <= index; i++) {
      if (requested.has(this.storage.getMigrationName(executed[i].name))) {
        const name = this.storage.getMigrationName(executed[index].name);
        throw new Error(
          `Cannot ${operation} migrations at or before breakpoint '${name}'. Remove the breakpoint first.`,
        );
      }
    }
  }

  /** Resolves requested names to the known ones, a (partial) timestamp matches by prefix. */
  private resolveNames(requested: string[], known: { name: string }[]): string[] {
    const names = new Set(known.map(m => m.name));
    const notFound: string[] = [];
    const resolved = requested.map(input => {
      const name = input.replace(/\.[jt]s$/, '');

      if (names.has(name)) {
        return name;
      }

      const isTimestamp = /^\d{1,14}$/.test(name);
      const fileName = isTimestamp ? this.getTimestampPrefix(name) : name;

      if (names.has(fileName)) {
        return fileName;
      }

      const matches = isTimestamp ? [...names].filter(n => n.startsWith(fileName)) : [];

      if (matches.length > 1) {
        throw new Error(`Migration name '${name}' is ambiguous, it matches: ${matches.sort().join(', ')}`);
      }

      if (matches.length === 0) {
        notFound.push(fileName);
      }

      return matches[0];
    });

    if (notFound.length > 0) {
      throw new Error(`Migrations not found: ${notFound.join(', ')}`);
    }

    return resolved;
  }

  private getTimestampPrefix(timestamp: string): string {
    // custom `fileName` can require the name or use a default one, so provide it and cut everything after the timestamp
    const fileName = this.options.fileName!(timestamp, 'name');
    const idx = fileName.lastIndexOf(timestamp);

    return idx === -1 ? this.options.fileName!(timestamp) : fileName.slice(0, idx + timestamp.length);
  }

  private prefix<T extends string | string[] | MigrateOptions>(options?: T): NormalizedMigrateOptions {
    const base: NormalizedMigrateOptions = {};

    if (this.options.schema) {
      base.schema = this.options.schema;
    }

    if (typeof options === 'string' || Array.isArray(options)) {
      return { ...base, migrations: Utils.asArray(options) };
    }

    if (!options) {
      return base;
    }

    const result: NormalizedMigrateOptions = base;

    if (options.migrations) {
      result.migrations = options.migrations;
    }

    if (options.from) {
      result.from = String(options.from);
    }

    if (options.to && options.to !== 0) {
      result.to = String(options.to);
    } else if (options.to === 0) {
      result.to = 0;
    }

    if (options.schema !== undefined) {
      result.schema = options.schema;
    }

    return result;
  }

  protected async runMigrations(
    method: 'up' | 'down',
    options?: string | string[] | MigrateOptions,
  ): Promise<MigrationInfo[]> {
    await this.init();
    const normalized = this.prefix(options);
    this.runner.setRunSchema?.(normalized.schema);
    this.storage.setRunSchema?.(normalized.schema);

    try {
      if (!this.options.transactional || !this.options.allOrNothing) {
        return await this.executeMigrations(method, normalized);
      }

      if (Utils.isObject<MigrateOptions>(options) && options.transaction) {
        return await this.runInTransaction(options.transaction, method, normalized);
      }

      return await this.driver.getConnection().transactional(trx => this.runInTransaction(trx, method, normalized));
    } finally {
      this.runner.unsetRunSchema?.();
      this.storage.unsetRunSchema?.();
    }
  }

  private async runInTransaction(trx: Transaction, method: 'up' | 'down', options: NormalizedMigrateOptions) {
    this.runner.setMasterMigration(trx);
    this.storage.setMasterMigration(trx);

    try {
      return await this.executeMigrations(method, options);
    } finally {
      this.runner.unsetMasterMigration();
      this.storage.unsetMasterMigration();
    }
  }
}
