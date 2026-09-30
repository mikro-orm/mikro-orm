import {
  CommitOrderCalculator,
  type ClearDatabaseOptions,
  TableNotFoundException,
  type CreateSchemaOptions,
  type Dictionary,
  type DropSchemaOptions,
  type EnsureDatabaseOptions,
  type EntityMetadata,
  type ISchemaGenerator,
  type MikroORM,
  type Options,
  type Transaction,
  type UpdateSchemaOptions,
  Utils,
} from '@mikro-orm/core';
import { AbstractSchemaGenerator } from '@mikro-orm/core/schema';
import type { DatabaseView, ForeignKey, SchemaDifference, TableDifference } from '../typings.js';
import { DatabaseSchema } from './DatabaseSchema.js';
import type { DatabaseTable } from './DatabaseTable.js';
import type { AbstractSqlDriver } from '../AbstractSqlDriver.js';
import { SchemaComparator } from './SchemaComparator.js';
import type { SchemaHelper } from './SchemaHelper.js';
import type { SqlEntityManager } from '../SqlEntityManager.js';

/** Generates and manages SQL database schemas based on entity metadata. Supports create, update, and drop operations. */
export class SqlSchemaGenerator extends AbstractSchemaGenerator<AbstractSqlDriver> implements ISchemaGenerator {
  protected readonly helper: SchemaHelper = this.platform.getSchemaHelper()!;
  protected readonly options: NonNullable<Options['schemaGenerator']> = this.config.get('schemaGenerator');
  protected lastEnsuredDatabase?: string;

  static register(orm: MikroORM): void {
    orm.config.registerExtension(
      '@mikro-orm/schema-generator',
      () => new SqlSchemaGenerator(orm.em as SqlEntityManager),
    );
  }

  override async create(options?: CreateSchemaOptions): Promise<void> {
    await this.ensureDatabase();
    const sql = await this.getCreateSchemaSQL(options);
    await this.execute(sql);
  }

  /**
   * Returns true if the database was created.
   */
  override async ensureDatabase(options?: EnsureDatabaseOptions): Promise<boolean> {
    await this.connection.ensureConnection();
    const dbName = this.config.get('dbName')!;

    if (this.lastEnsuredDatabase === dbName && !options?.forceCheck) {
      return true;
    }

    const exists = await this.helper.databaseExists(this.connection, dbName);
    this.lastEnsuredDatabase = dbName;

    if (!exists) {
      const managementDbName = this.helper.getManagementDbName();

      if (managementDbName) {
        this.config.set('dbName', managementDbName);
        await this.driver.reconnect({ skipOnConnect: true });
        await this.createDatabase(dbName, { skipOnConnect: true });
      }

      if (options?.create) {
        await this.create(options);
      }

      return true;
    }

    /* v8 ignore next */
    if (options?.clear) {
      await this.clear({ ...options, clearIdentityMap: false });
    }

    return false;
  }

  getTargetSchema(schema?: string, includeWildcardSchema = false): DatabaseSchema {
    const metadata = this.getOrderedMetadata(schema, includeWildcardSchema);
    const schemaName = schema ?? this.config.get('schema') ?? this.platform.getDefaultSchemaName();
    const target = DatabaseSchema.fromMetadata(metadata, this.platform, this.config, schemaName, this.em);
    const routines = this.config.getRoutines();

    if (routines.length > 0) {
      target.addRoutinesFromMetadata(routines, this.platform, this.em);
    }

    return target;
  }

  protected override getOrderedMetadata(schema?: string, includeWildcardSchema = false): EntityMetadata[] {
    const metadata = super.getOrderedMetadata(schema, includeWildcardSchema);

    // Filter out skipped tables
    return metadata.filter(meta => {
      const tableName = meta.tableName;
      const tableSchema = (meta.schema === '*' ? undefined : meta.schema) ?? schema ?? this.config.get('schema');
      return !this.isTableSkipped(tableName, tableSchema);
    });
  }

  override async getCreateSchemaSQL(options: CreateSchemaOptions = {}): Promise<string> {
    const toSchema = this.getTargetSchema(options.schema, options.includeWildcardSchema);
    const ret: string[] = [];

    for (const namespace of toSchema.getNamespaces()) {
      if (namespace === this.platform.getDefaultSchemaName()) {
        continue;
      }

      const sql = this.helper.getCreateNamespaceSQL(namespace);
      this.append(ret, sql);
    }

    if (this.platform.supportsNativeEnums()) {
      const created: string[] = [];

      for (const [enumName, enumOptions] of Object.entries(toSchema.getNativeEnums())) {
        /* v8 ignore next */
        if (created.includes(enumName)) {
          continue;
        }

        created.push(enumName);

        const sql = this.helper.getCreateNativeEnumSQL(
          enumOptions.name,
          enumOptions.items,
          this.getSchemaName(enumOptions, options),
        );
        this.append(ret, sql);
      }
    }

    for (const table of toSchema.getTables()) {
      this.append(ret, this.helper.createTable(table), true);
    }

    if (this.helper.supportsSchemaConstraints()) {
      for (const table of toSchema.getTables()) {
        const fks = Object.values(table.getForeignKeys()).map(fk => this.helper.createForeignKey(table, fk));
        this.append(ret, fks, true);
      }
    }

    // RLS policies are deferred until every table exists, so a policy expression can reference another table
    for (const table of toSchema.getTables()) {
      this.append(ret, this.helper.getRlsCreateSQL(table));
    }

    const sortedViews = this.sortViewsByDependencies(toSchema.getViews());
    for (const view of sortedViews) {
      this.appendViewCreation(ret, view);
    }

    for (const routine of toSchema.getRoutines()) {
      // pad=true so each routine is its own batch — MSSQL requires CREATE PROC to be first in a batch.
      this.append(ret, this.helper.createRoutine(routine), true);
    }

    return this.wrapSchema(ret, options);
  }

  override async drop(options: DropSchemaOptions = {}): Promise<void> {
    if (options.dropDb) {
      const name = this.config.get('dbName')!;
      return this.dropDatabase(name);
    }

    const sql = await this.getDropSchemaSQL(options);
    await this.execute(sql);
  }

  async createNamespace(name: string): Promise<void> {
    const sql = this.helper.getCreateNamespaceSQL(name);
    await this.execute(sql);
  }

  async dropNamespace(name: string): Promise<void> {
    const sql = this.helper.getDropNamespaceSQL(name);
    await this.execute(sql);
  }

  override async clear(options?: ClearDatabaseOptions): Promise<void> {
    // truncate by default, so no value is considered as true
    /* v8 ignore next */
    if (options?.truncate === false) {
      return super.clear(options);
    }

    if (this.options.disableForeignKeysForClear) {
      await this.execute(this.helper.disableForeignKeysSQL());
    }

    const schema = options?.schema ?? this.config.get('schema', this.platform.getDefaultSchemaName());

    for (const meta of this.getOrderedMetadataForClear(schema).reverse()) {
      try {
        await this.driver
          .createQueryBuilder(meta.class, this.em?.getTransactionContext(), 'write', false)
          .withSchema(schema)
          .truncate()
          .execute();

        // the counters of a TPT child's inherited columns (PK included) belong to the parent table
        const props = meta.tptParent ? (meta.ownProps ?? []) : meta.props;

        for (const prop of props.filter(prop => prop.autoincrement && prop.sequence?.startWith != null)) {
          const sql = this.helper.getResetSequenceSQL(
            meta.tableName,
            this.getSchemaName(meta, { schema }),
            prop.fieldNames[0],
            prop.sequence!.startWith!,
          );

          if (sql) {
            await this.execute(sql, { ctx: this.em?.getTransactionContext() });
          }
        }
      } catch (e) {
        if (this.platform.getExceptionConverter().convertException(e as Error) instanceof TableNotFoundException) {
          continue;
        }

        throw e;
      }
    }

    if (this.options.disableForeignKeysForClear) {
      await this.execute(this.helper.enableForeignKeysSQL());
    }

    if (options?.clearIdentityMap ?? true) {
      this.clearIdentityMap();
    }
  }

  override async getDropSchemaSQL(options: Omit<DropSchemaOptions, 'dropDb'> = {}): Promise<string> {
    await this.ensureDatabase();
    const metadata = this.getOrderedMetadata(options.schema).reverse();
    const schemas = this.getTargetSchema(options.schema).getNamespaces();
    const schema = await DatabaseSchema.create(
      this.connection,
      this.platform,
      this.config,
      options.schema,
      schemas,
      undefined,
      this.options.skipTables,
      this.options.skipViews,
    );
    const ret: string[] = [];

    // Drop views first (views may depend on tables)
    // Drop in reverse dependency order (dependent views first)
    const targetSchema = this.getTargetSchema(options.schema);
    const sortedViews = this.sortViewsByDependencies(targetSchema.getViews()).reverse();
    for (const view of sortedViews) {
      if (view.materialized) {
        this.append(ret, this.helper.dropMaterializedViewIfExists(view.name, view.schema));
      } else {
        this.append(ret, this.helper.dropViewIfExists(view.name, view.schema));
      }
    }

    // Drop routines before tables - most stored routines reference table columns.
    for (const routine of targetSchema.getRoutines()) {
      this.append(ret, this.helper.dropRoutine(routine), true);
    }

    // remove FKs explicitly if we can't use a cascading statement and we don't disable FK checks (we need this for circular relations)
    for (const meta of metadata) {
      if (!this.platform.usesCascadeStatement() && (!this.options.disableForeignKeys || options.dropForeignKeys)) {
        const table = schema.getTable(meta.tableName);

        if (!table) {
          continue;
        }

        const foreignKeys = Object.values(table.getForeignKeys());

        for (const fk of foreignKeys) {
          this.append(ret, this.helper.dropForeignKey(table.getShortestName(), fk.constraintName));
        }
      }
    }

    for (const meta of metadata) {
      this.append(ret, this.helper.dropTableIfExists(meta.tableName, this.getSchemaName(meta, options)));
    }

    if (this.platform.supportsNativeEnums()) {
      for (const enumOptions of Object.values(schema.getNativeEnums())) {
        const sql = this.helper.getDropNativeEnumSQL(enumOptions.name, this.getSchemaName(enumOptions, options));
        this.append(ret, sql);
      }
    }

    if (options.dropMigrationsTable) {
      const [schema, name] = this.helper.splitQualifiedName(this.config.get('migrations').tableName!);
      this.append(ret, this.helper.dropTableIfExists(name, schema ?? this.config.get('schema')));
    }

    return this.wrapSchema(ret, options);
  }

  private getSchemaName(meta: { schema?: string }, options: { schema?: string }): string | undefined {
    const schemaName = options.schema ?? this.config.get('schema');
    /* v8 ignore next */
    const resolvedName = meta.schema && meta.schema === '*' ? schemaName : (meta.schema ?? schemaName);

    // skip default schema name
    if (resolvedName === this.platform.getDefaultSchemaName()) {
      return undefined;
    }

    return resolvedName;
  }

  override async update(options: UpdateSchemaOptions<DatabaseSchema> = {}): Promise<void> {
    const sql = await this.getUpdateSchemaSQL(options);
    await this.execute(sql);
  }

  override async getUpdateSchemaSQL(options: UpdateSchemaOptions<DatabaseSchema> = {}): Promise<string> {
    await this.ensureDatabase();
    const { fromSchema, toSchema } = await this.prepareSchemaForComparison(options);
    const comparator = new SchemaComparator(this.platform);
    const diffUp = comparator.compare(fromSchema, toSchema);

    return this.diffToSQL(diffUp, options);
  }

  override async getUpdateSchemaMigrationSQL(
    options: UpdateSchemaOptions<DatabaseSchema> = {},
  ): Promise<{ up: string; down: string }> {
    if (!options.fromSchema) {
      await this.ensureDatabase();
    }

    const { fromSchema, toSchema } = await this.prepareSchemaForComparison(options);
    const comparator = new SchemaComparator(this.platform);
    const diffUp = comparator.compare(fromSchema, toSchema);
    const diffDown = comparator.compare(toSchema, fromSchema, diffUp);

    return {
      up: this.diffToSQL(diffUp, options),
      down: this.platform.supportsDownMigrations() ? this.diffToSQL(diffDown, options) : '',
    };
  }

  private async prepareSchemaForComparison(options: UpdateSchemaOptions<DatabaseSchema>) {
    options.safe ??= false;
    options.dropTables ??= true;
    const toSchema = this.getTargetSchema(options.schema, options.includeWildcardSchema);
    const schemas = toSchema.getNamespaces();
    const fromSchema =
      options.fromSchema ??
      (await DatabaseSchema.create(
        this.connection,
        this.platform,
        this.config,
        options.schema,
        schemas,
        undefined,
        this.options.skipTables,
        this.options.skipViews,
      ));

    // Always load DB routines so orphans are detected when the user removes the last metadata
    // routine. Dialects without routine support return []; that's the silent-skip path.
    if (options.fromSchema == null) {
      await fromSchema.loadRoutines(this.connection, this.platform, [...schemas]);
    }
    const wildcardSchemaTables = options.includeWildcardSchema
      ? []
      : [...this.metadata.getAll().values()].filter(meta => meta.schema === '*').map(meta => meta.tableName);
    fromSchema.prune(options.schema, wildcardSchemaTables);
    toSchema.prune(options.schema, wildcardSchemaTables);

    return { fromSchema, toSchema };
  }

  diffToSQL(
    schemaDiff: SchemaDifference,
    options: { wrap?: boolean; safe?: boolean; dropTables?: boolean; schema?: string },
  ): string {
    const ret: string[] = [];
    (globalThis as Dictionary).idx = 0;

    if (this.platform.supportsSchemas()) {
      for (const newNamespace of schemaDiff.newNamespaces) {
        const sql = this.helper.getCreateNamespaceSQL(newNamespace);
        this.append(ret, sql);
      }
    }

    if (this.platform.supportsNativeEnums()) {
      for (const newNativeEnum of schemaDiff.newNativeEnums) {
        const sql = this.helper.getCreateNativeEnumSQL(
          newNativeEnum.name,
          newNativeEnum.items,
          this.getSchemaName(newNativeEnum, options),
        );
        this.append(ret, sql);
      }
    }

    // Drop removed and changed views first (before modifying tables they may depend on)
    // Drop in reverse dependency order (dependent views first)
    if (options.dropTables && !options.safe) {
      const sortedRemovedViews = this.sortViewsByDependencies(Object.values(schemaDiff.removedViews)).reverse();
      for (const view of sortedRemovedViews) {
        if (view.materialized) {
          this.append(ret, this.helper.dropMaterializedViewIfExists(view.name, view.schema));
        } else {
          this.append(ret, this.helper.dropViewIfExists(view.name, view.schema));
        }
      }
    }

    // Drop changed views (they will be recreated after table changes)
    // Also in reverse dependency order
    const changedViewsFrom = Object.values(schemaDiff.changedViews).map(v => v.from);
    const sortedChangedViewsFrom = this.sortViewsByDependencies(changedViewsFrom).reverse();
    for (const view of sortedChangedViewsFrom) {
      if (view.materialized) {
        this.append(ret, this.helper.dropMaterializedViewIfExists(view.name, view.schema));
      } else {
        this.append(ret, this.helper.dropViewIfExists(view.name, view.schema));
      }
    }

    if (!options.safe && this.options.createForeignKeyConstraints) {
      for (const orphanedForeignKey of schemaDiff.orphanedForeignKeys) {
        const [schemaName, tableName] = this.helper.splitTableName(orphanedForeignKey.localTableName, true);
        /* v8 ignore next */
        const name = (schemaName ? schemaName + '.' : '') + tableName;
        this.append(ret, this.helper.dropForeignKey(name, orphanedForeignKey.constraintName));
      }

      if (schemaDiff.orphanedForeignKeys.length > 0) {
        ret.push('');
      }
    }

    for (const newTable of Object.values(schemaDiff.newTables)) {
      this.append(ret, this.helper.createTable(newTable, true), true);
    }

    if (options.dropTables && !options.safe) {
      for (const table of Object.values(schemaDiff.removedTables)) {
        // Drop triggers before the table so driver-specific cleanup runs (e.g. PostgreSQL function removal)
        for (const trigger of table.getTriggers()) {
          this.append(ret, this.helper.dropTrigger(table, trigger));
        }

        this.append(ret, this.helper.dropTableIfExists(table.name, table.schema));
      }

      if (Utils.hasObjectKeys(schemaDiff.removedTables)) {
        ret.push('');
      }
    }

    // Tables whose partitioning was added/changed can't be altered in place — they are rebuilt as a unit
    // (the helper handles the data-preserving swap), so keep them out of the regular alter passes.
    const changedTables = Object.values(schemaDiff.changedTables);
    const dropsTables = !!options.dropTables && !options.safe;
    const partitioningRebuilds = changedTables
      .filter(changedTable => changedTable.changedPartitioning)
      .map(diff => ({ diff, inboundForeignKeys: this.getInboundForeignKeys(schemaDiff, diff.toTable, dropsTables) }));
    const alteredTables = changedTables.filter(changedTable => !changedTable.changedPartitioning);

    // before the rebuild, so inbound FKs the referencing table drops or changes are gone by then
    for (const changedTable of alteredTables) {
      this.append(ret, this.preAlterTable(changedTable, options.safe!), true);
    }

    this.append(ret, this.helper.getPartitioningRebuildSQL(partitioningRebuilds, options.safe!), true);

    for (const changedTable of alteredTables) {
      this.append(ret, this.helper.alterTable(changedTable, options.safe), true);
    }

    for (const changedTable of alteredTables) {
      this.append(ret, this.helper.getPostAlterTable(changedTable, options.safe!), true);
    }

    // after the alters, so a new table's FK can reference a unique constraint an existing table gains in the same diff
    if (this.helper.supportsSchemaConstraints()) {
      for (const newTable of Object.values(schemaDiff.newTables)) {
        const sql: string[] = [];

        if (this.options.createForeignKeyConstraints) {
          const fks = Object.values(newTable.getForeignKeys()).map(fk => this.helper.createForeignKey(newTable, fk));
          this.append(sql, fks);
        }

        for (const check of newTable.getChecks()) {
          this.append(sql, this.helper.createCheck(newTable, check));
        }

        for (const trigger of newTable.getTriggers()) {
          this.append(sql, this.helper.createTrigger(newTable, trigger));
        }

        this.append(sql, this.helper.getRlsCreateSQL(newTable));

        this.append(ret, sql, true);
      }
    }

    if (!options.safe && this.platform.supportsNativeEnums()) {
      for (const removedNativeEnum of schemaDiff.removedNativeEnums) {
        this.append(ret, this.helper.getDropNativeEnumSQL(removedNativeEnum.name, removedNativeEnum.schema));
      }
    }

    if (options.dropTables && !options.safe) {
      for (const removedNamespace of schemaDiff.removedNamespaces) {
        const sql = this.helper.getDropNamespaceSQL(removedNamespace);
        this.append(ret, sql);
      }
    }

    const sortedNewViews = this.sortViewsByDependencies(Object.values(schemaDiff.newViews));
    for (const view of sortedNewViews) {
      this.appendViewCreation(ret, view);
    }

    const changedViews = Object.values(schemaDiff.changedViews).map(v => v.to);
    const sortedChangedViews = this.sortViewsByDependencies(changedViews);
    for (const view of sortedChangedViews) {
      this.appendViewCreation(ret, view);
    }

    if (options.dropTables && !options.safe) {
      for (const routine of Object.values(schemaDiff.removedRoutines)) {
        this.append(ret, this.helper.dropRoutine(routine), true);
      }
    }

    for (const change of Object.values(schemaDiff.changedRoutines)) {
      this.append(ret, this.helper.dropRoutine(change.from), true);
      this.append(ret, this.helper.createRoutine(change.to), true);
    }

    for (const routine of Object.values(schemaDiff.newRoutines)) {
      this.append(ret, this.helper.createRoutine(routine), true);
    }

    return this.wrapSchema(ret, options);
  }

  /**
   * Collects foreign keys from other tables that reference `table` (self-references are excluded — those travel with the rebuild).
   * Foreign keys the referencing table drops or changes in the same diff are left to its own alter, and those of dropped tables are skipped.
   */
  private getInboundForeignKeys(
    schemaDiff: SchemaDifference,
    table: DatabaseTable,
    dropsTables: boolean,
  ): { table: DatabaseTable; foreignKey: ForeignKey }[] {
    const unqualified = (name: string) => name.split('.').pop();
    const targetName = unqualified(table.name);
    const ret: { table: DatabaseTable; foreignKey: ForeignKey }[] = [];

    for (const other of schemaDiff.fromSchema.getTables()) {
      if (
        (other.name === table.name && other.schema === table.schema) ||
        (dropsTables && other.getShortestName() in schemaDiff.removedTables)
      ) {
        continue;
      }

      const otherDiff = schemaDiff.changedTables[other.getShortestName(false)];

      for (const foreignKey of Object.values(other.getForeignKeys())) {
        const name = foreignKey.constraintName;

        if (otherDiff && (name in otherDiff.removedForeignKeys || name in otherDiff.changedForeignKeys)) {
          continue;
        }

        if (unqualified(foreignKey.referencedTableName) === targetName) {
          ret.push({ table: other, foreignKey });
        }
      }
    }

    return ret;
  }

  /**
   * We need to drop foreign keys first for all tables to allow dropping PK constraints.
   */
  private preAlterTable(diff: TableDifference, safe: boolean): string[] {
    const ret: string[] = [];
    // removed/changed policies must be dropped before any column type alter, including the pre-alter
    // uuid-to-text cast on postgres — a policy expression blocks type changes on the columns it references
    this.append(ret, this.helper.getRlsDropSQL(diff, safe));
    this.append(ret, this.helper.getPreAlterTable(diff, safe));

    for (const foreignKey of Object.values(diff.removedForeignKeys)) {
      ret.push(this.helper.dropForeignKey(diff.toTable.getShortestName(), foreignKey.constraintName));
    }

    for (const foreignKey of Object.values(diff.changedForeignKeys)) {
      ret.push(this.helper.dropForeignKey(diff.toTable.getShortestName(), foreignKey.constraintName));
    }

    return ret;
  }

  /**
   * creates new database and connects to it
   */
  override async createDatabase(name?: string, options?: { skipOnConnect?: boolean }): Promise<void> {
    name ??= this.config.get('dbName')!;
    const sql = this.helper.getCreateDatabaseSQL(name);

    if (sql) {
      await this.execute(sql);
    }

    this.config.set('dbName', name);
    await this.driver.reconnect(options);
  }

  override async dropDatabase(name?: string): Promise<void> {
    name ??= this.config.get('dbName')!;
    this.config.set('dbName', this.helper.getManagementDbName());
    await this.driver.reconnect();
    await this.execute(this.helper.getDropDatabaseSQL(name));
    this.config.set('dbName', name);
  }

  override async execute(sql: string, options: { wrap?: boolean; ctx?: Transaction } = {}) {
    options.wrap ??= false;
    const lines = this.splitOutsideLiterals(this.wrapSchema(sql, options), '\n');
    const groups: string[][] = [];
    let i = 0;

    for (const line of lines) {
      const stmt = line.trim();

      if (stmt === '') {
        if (groups[i]?.length > 0) {
          i++;
        }

        continue;
      }

      // same boundary an empty line creates, for statements that have to start their own batch
      if (groups[i]?.length > 0 && this.startsBatch(stmt, groups[i].at(-1)!)) {
        i++;
      }

      groups[i] ??= [];
      groups[i].push(stmt);
    }

    if (groups.length === 0) {
      return;
    }

    if (this.platform.supportsMultipleStatements()) {
      for (const group of groups) {
        const query = group.join('\n');
        await this.driver.execute(query);
      }

      return;
    }

    const statements = groups.flatMap(group => {
      return this.splitOutsideLiterals(group.join('\n'), ';\n')
        .map(s => s.trim())
        .filter(s => s);
    });
    const [off, on] = [this.helper.disableForeignKeysSQL(), this.helper.enableForeignKeysSQL()];
    const has = (sql: string) => statements.some(stmt => stmt.replace(/;$/, '') === sql.replace(/;$/, ''));

    if (!this.helper.getForeignKeyCheckSQL() || !has(off) || !has(on)) {
      await Utils.runSerial(statements, stmt => this.driver.execute(stmt));
      return;
    }

    // sqlite ignores the FK switch inside a transaction, so it goes around the one that rolls back a failed rebuild
    await this.driver.execute(off);

    try {
      await this.connection.transactional(trx => {
        return Utils.runSerial(statements, stmt => this.driver.execute(stmt, undefined, undefined, trx));
      });
    } finally {
      await this.driver.execute(on);
    }
  }

  /** Splits the SQL on the separator, keeping the separators that fall inside a string literal. */
  private splitOutsideLiterals(sql: string, separator: string): string[] {
    const [idOpen, idClose] = this.platform.quoteIdentifier('');
    // mysql escapes quotes as `\'`, the other dialects double them, which pairs up on its own
    const esc = this.platform.quoteValue(`'`).includes(`\\'`) ? '\\\\.|' : '';
    // complete literals, quoted identifiers and `--` comments, so that an apostrophe inside an
    // identifier or a comment is not mistaken for one opening a literal
    const tokens = new RegExp(`'(?:${esc}[^'])*'|\\${idOpen}[^\\${idClose}]*\\${idClose}|--[^\n]*`, 'g');
    const parts: string[] = [];

    for (const chunk of sql.split(separator)) {
      const prev = parts.at(-1);

      // whatever quote is left once the complete tokens are gone opened a literal we are still inside of
      if (prev?.replace(tokens, '').includes(`'`)) {
        parts[parts.length - 1] = prev + separator + chunk;
      } else {
        parts.push(chunk);
      }
    }

    return parts;
  }

  /** Whether the statement has to be the first one in a query batch, e.g. `create trigger` on MSSQL. `previous` is the line before it in the current batch. */
  protected startsBatch(_statement: string, _previous: string): boolean {
    return false;
  }

  async dropTableIfExists(name: string, schema?: string): Promise<void> {
    const [schemaName, tableName] = schema ? [schema, name] : this.helper.splitQualifiedName(name);
    const sql = this.helper.dropTableIfExists(tableName, schemaName);
    return this.execute(sql);
  }

  private wrapSchema(sql: string | string[], options: { wrap?: boolean }): string {
    const array = Utils.asArray(sql);

    if (array.length === 0) {
      return '';
    }

    if (array[array.length - 1] === '') {
      array.pop();
    }

    if (options.wrap === false) {
      return array.join('\n') + '\n';
    }

    let ret = this.helper.getSchemaBeginning(this.config.get('charset'), this.options.disableForeignKeys);

    ret += array.join('\n') + '\n';
    ret += this.helper.getSchemaEnd(this.options.disableForeignKeys);

    return ret;
  }

  private append(array: string[], sql: string | string[], pad?: boolean): void {
    return this.helper.append(array, sql, pad);
  }

  private matchName(name: string, nameToMatch: string | RegExp): boolean {
    return typeof nameToMatch === 'string'
      ? name.toLocaleLowerCase() === nameToMatch.toLocaleLowerCase()
      : nameToMatch.test(name);
  }

  private isTableSkipped(tableName: string, schemaName?: string): boolean {
    const skipTables = this.options.skipTables;
    if (!skipTables || skipTables.length === 0) {
      return false;
    }

    const fullTableName = schemaName ? `${schemaName}.${tableName}` : tableName;
    return skipTables.some(pattern => this.matchName(tableName, pattern) || this.matchName(fullTableName, pattern));
  }

  /**
   * Sorts views by their dependencies so that views depending on other views are created after their dependencies.
   * Uses topological sort based on view definition string matching.
   */
  private sortViewsByDependencies(views: DatabaseView[]): DatabaseView[] {
    if (views.length <= 1) {
      return views;
    }

    // Use CommitOrderCalculator for topological sort
    const calc = new CommitOrderCalculator();

    // Map views to numeric indices for the calculator
    const viewToIndex = new Map<DatabaseView, number>();
    const indexToView = new Map<number, DatabaseView>();

    for (let i = 0; i < views.length; i++) {
      viewToIndex.set(views[i], i);
      indexToView.set(i, views[i]);
      calc.addNode(i);
    }

    // Check each view's definition for references to other view names
    for (const view of views) {
      const definition = view.definition.toLowerCase();
      const viewIndex = viewToIndex.get(view)!;

      for (const otherView of views) {
        if (otherView === view) {
          continue;
        }

        // Check if the definition references the other view's name
        // Use word boundary matching to avoid false positives
        const patterns = [new RegExp(`\\b${this.escapeRegExp(otherView.name.toLowerCase())}\\b`)];

        if (otherView.schema) {
          patterns.push(
            new RegExp(`\\b${this.escapeRegExp(`${otherView.schema}.${otherView.name}`.toLowerCase())}\\b`),
          );
        }

        for (const pattern of patterns) {
          if (pattern.test(definition)) {
            // view depends on otherView, so otherView must come first
            // addDependency(from, to) puts `from` before `to` in result
            const otherIndex = viewToIndex.get(otherView)!;
            calc.addDependency(otherIndex, viewIndex, 1);
            break;
          }
        }
      }
    }

    // Sort and map back to views
    return calc.sort().map(index => indexToView.get(index)!);
  }

  private appendViewCreation(ret: string[], view: DatabaseView): void {
    if (view.materialized) {
      this.append(
        ret,
        this.helper.createMaterializedView(view.name, view.schema, view.definition, view.withData ?? true),
      );
      // Skip indexes for WITH NO DATA views — they have no data to index yet.
      // Indexes will be created on the next schema:update after REFRESH populates data.
      if (view.withData !== false) {
        const viewName = this.helper.getTableName(view.name, view.schema);
        for (const index of view.indexes ?? []) {
          this.append(ret, this.helper.getCreateIndexSQL(viewName, index));
        }
      }
    } else {
      this.append(ret, this.helper.createView(view.name, view.schema, view.definition), true);
    }
  }

  private escapeRegExp(string: string): string {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
}

// for back compatibility
export { SqlSchemaGenerator as SchemaGenerator };
