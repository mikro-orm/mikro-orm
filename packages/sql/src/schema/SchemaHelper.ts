import {
  type Connection,
  type Dictionary,
  isRaw,
  type Options,
  type Transaction,
  type RawQueryFragment,
  type SequenceOptions,
  Utils,
} from '@mikro-orm/core';
import type { AbstractSqlConnection } from '../AbstractSqlConnection.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';
import type {
  CheckDef,
  Column,
  ForeignKey,
  IndexDef,
  Table,
  TableDifference,
  SqlTriggerDef,
  SqlRoutineDef,
} from '../typings.js';
import type { DatabaseSchema } from './DatabaseSchema.js';
import type { DatabaseTable } from './DatabaseTable.js';

/**
 * Flattens `;\n` boundaries and drops blank lines so the schema-generator's statement splitter
 * doesn't break the routine or trigger DDL apart — it treats both as statement/group separators.
 * Blank lines go first, otherwise a `;` followed by one would keep its newline. Like
 * `normalizeViewDefinition`, this is not string-literal aware, so a blank line inside a multi-line
 * literal is dropped too. Other whitespace is preserved.
 */
export function stripStatementNewlines(body: string): string {
  return body
    .split('\n')
    .filter(line => line.trim() !== '')
    .join('\n')
    .replace(/;[\t ]*\r?\n/g, '; ');
}

/**
 * Strips SQL line comments and blank lines from a view definition. Comments are dropped by the
 * database on `create view` anyway, and a `--` comment would otherwise comment out the rest of the
 * definition once newlines are collapsed; blank lines act as statement separators in the
 * schema-generator's statement splitter, which would break the view DDL apart.
 *
 * Comment stripping is not string-literal aware, so a `--` inside a string literal (or `a--b` style
 * arithmetic) is treated as a comment — an accepted tradeoff to avoid a full SQL tokenizer.
 * @see https://github.com/mikro-orm/mikro-orm/issues/7875
 */
export function normalizeViewDefinition(definition: string): string {
  return definition
    .replace(/--[^\n]*/g, '')
    .split('\n')
    .filter(line => line.trim() !== '')
    .join('\n')
    .trim();
}

/** Base class for database-specific schema helpers. Provides SQL generation for DDL operations. */
export abstract class SchemaHelper {
  constructor(protected readonly platform: AbstractSqlPlatform) {}

  /** Returns SQL to prepend to schema migration scripts (e.g., disabling FK checks). */
  getSchemaBeginning(_charset: string, disableForeignKeys?: boolean): string {
    if (disableForeignKeys) {
      return `${this.disableForeignKeysSQL()}\n`;
    }

    return '';
  }

  /** Returns SQL to disable foreign key checks. */
  disableForeignKeysSQL(): string {
    return '';
  }

  /** Returns SQL to re-enable foreign key checks. */
  enableForeignKeysSQL(): string {
    return '';
  }

  /** Returns SQL listing rows that violate foreign keys; when non-empty, migrations run with FK checks off and verify afterwards (SQLite). */
  getForeignKeyCheckSQL(): string {
    return '';
  }

  /** Returns SQL to append to schema migration scripts (e.g., re-enabling FK checks). */
  getSchemaEnd(disableForeignKeys?: boolean): string {
    if (disableForeignKeys) {
      return `${this.enableForeignKeysSQL()}\n`;
    }

    return '';
  }

  /** Sets the current schema for the session (e.g. `SET search_path`). */
  getSetSchemaSQL(_schema: string): string {
    return '';
  }

  /** Whether the driver supports setting a runtime schema per migration run. */
  supportsMigrationSchema(): boolean {
    return false;
  }

  /** Restores the session's schema to the connection's default after a migration. */
  getResetSchemaSQL(_defaultSchema: string): string {
    return '';
  }

  /**
   * Returns the SQL to try taking (without waiting) and to release the session-level lock serializing migration runs,
   * with `name` bound as the only parameter. The try query returns a truthy `locked` column when the lock was taken.
   * `undefined` means the driver has no lock primitive and runs are not serialized.
   */
  getMigrationLockSQL(): { acquire: string; release: string } | undefined {
    return undefined;
  }

  /** Returns `undefined` for schemaless drivers, throws for drivers that have schemas but no session switch. */
  resolveMigrationSchema(schema: string | undefined): string | undefined {
    if (!schema) {
      return undefined;
    }

    if (this.supportsMigrationSchema()) {
      return schema;
    }

    if (!this.platform.supportsSchemas()) {
      return undefined;
    }

    const driverName = this.platform.constructor.name.replace(/Platform$/, 'Driver');
    throw new Error(`Runtime schema for migrations is not supported by the ${driverName}`);
  }

  finalizeTable(table: DatabaseTable, charset: string, collate?: string): string {
    return '';
  }

  appendComments(table: DatabaseTable): string[] {
    return [];
  }

  /** Returns SQL that moves the autoincrement counter back to `sequence.startWith` after `clear()` truncated the table. */
  /* v8 ignore next */
  getResetSequenceSQL(
    tableName: string,
    schemaName: string | undefined,
    columnName: string,
    startWith: number,
  ): string {
    return '';
  }

  /** Maps the introspected start and increment of an autoincrement column to its `sequence` option, omitting defaults. */
  protected getIntrospectedSequence(start: unknown, increment: unknown): SequenceOptions | undefined {
    if (start == null) {
      return undefined;
    }

    const incrementBy = Number(increment ?? 1);
    const startWith = Number(start);
    const sequence: SequenceOptions = {};

    if (startWith !== (incrementBy < 0 ? -1 : 1)) {
      sequence.startWith = startWith;
    }

    if (incrementBy !== 1) {
      sequence.incrementBy = incrementBy;
    }

    return Utils.hasObjectKeys(sequence) ? sequence : undefined;
  }

  /** Renders the `start with … increment by …` clause for the `sequence` option of an autoincrement column. */
  protected getSequenceOptionsSQL(column: Column): string {
    const { startWith, incrementBy } = column.sequence ?? {};
    const descending = incrementBy != null && incrementBy < 0;
    // a sequence is bounded by 1 (ascending) or -1 (descending) by default, a start beyond that has to move the bound
    const bound =
      startWith != null &&
      (descending ? startWith > -1 && `maxvalue ${startWith}` : startWith < 1 && `minvalue ${startWith}`);

    return [startWith != null && `start with ${startWith}`, incrementBy != null && `increment by ${incrementBy}`, bound]
      .filter(Boolean)
      .join(' ');
  }

  supportsSchemaConstraints(): boolean {
    return true;
  }

  async getPrimaryKeys(
    connection: AbstractSqlConnection,
    indexes: IndexDef[] = [],
    tableName: string,
    schemaName?: string,
  ): Promise<string[]> {
    const pks = indexes.filter(i => i.primary).map(pk => pk.columnNames);
    return Utils.flatten(pks);
  }

  inferLengthFromColumnType(type: string): number | undefined {
    const match = /^\w+\s*(?:\(\s*(\d+)\s*\)|$)/.exec(type);
    if (match?.[1] == null) {
      return;
    }

    return +match[1];
  }

  protected getTableKey(t: Table): string {
    const unquote = (str: string) => str.replace(/['"`]/g, '');
    const parts = t.table_name.split('.');

    if (parts.length > 1) {
      return `${unquote(parts[0])}.${unquote(parts[1])}`;
    }

    if (t.schema_name) {
      return `${unquote(t.schema_name)}.${unquote(t.table_name)}`;
    }

    return unquote(t.table_name);
  }

  getCreateNativeEnumSQL(name: string, values: unknown[], schema?: string): string {
    throw new Error('Not supported by given driver');
  }

  getDropNativeEnumSQL(name: string, schema?: string): string {
    throw new Error('Not supported by given driver');
  }

  getAlterNativeEnumSQL(name: string, schema?: string, value?: string, items?: string[], oldItems?: string[]): string {
    throw new Error('Not supported by given driver');
  }

  /** Loads table metadata (columns, indexes, foreign keys) from the database information schema. */
  abstract loadInformationSchema(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    tables: Table[],
    schemas?: string[],
    ctx?: Transaction,
  ): Promise<void>;

  /** Returns the SQL query to list all tables in the database. */
  getListTablesSQL(): string {
    throw new Error('Not supported by given driver');
  }

  /** Retrieves all tables from the database. */
  async getAllTables(connection: AbstractSqlConnection, schemas?: string[], ctx?: Transaction): Promise<Table[]> {
    return connection.execute<Table[]>(this.getListTablesSQL(), [], 'all', ctx);
  }

  /** Checks whether a specific table exists in a given schema (not the connection's current schema). */
  async tableExists(
    connection: AbstractSqlConnection,
    tableName: string,
    schemaName: string | undefined,
    ctx?: Transaction,
  ): Promise<boolean> {
    const qv = (v: string | undefined) => this.platform.quoteValue(v ?? '');
    const resolved = schemaName ?? this.platform.getDefaultSchemaName();
    const rows = await connection.execute<Dictionary[]>(
      `select 1 from information_schema.tables where table_schema = ${qv(resolved)} and table_name = ${qv(tableName)}`,
      [],
      'all',
      ctx,
    );
    return rows.length > 0;
  }

  getListViewsSQL(): string {
    throw new Error('Not supported by given driver');
  }

  async loadViews(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    schemaName?: string,
    ctx?: Transaction,
  ): Promise<void> {
    throw new Error('Not supported by given driver');
  }

  /** Returns SQL to rename a column in a table. */
  getRenameColumnSQL(tableName: string, oldColumnName: string, to: Column, schemaName?: string): string {
    tableName = this.quote(tableName);
    oldColumnName = this.quote(oldColumnName);
    const columnName = this.quote(to.name);

    const schemaReference = schemaName !== undefined && schemaName !== 'public' ? '"' + schemaName + '".' : '';
    const tableReference = schemaReference + tableName;

    return `alter table ${tableReference} rename column ${oldColumnName} to ${columnName}`;
  }

  /** Returns SQL to create an index on a table. */
  getCreateIndexSQL(tableName: string, index: IndexDef): string {
    /* v8 ignore next */
    if (index.expression) {
      return index.expression;
    }

    if (index.fillFactor != null && (index.fillFactor < 0 || index.fillFactor > 100)) {
      throw new Error(`fillFactor must be between 0 and 100, got ${index.fillFactor} for index '${index.keyName}'`);
    }

    tableName = this.quote(tableName);
    const keyName = this.quote(index.keyName);
    const defer = index.deferMode ? ` deferrable initially ${index.deferMode}` : '';
    const using = this.getIndexAccessMethodClause(index);
    let sql = `create ${index.unique ? 'unique ' : ''}index ${keyName} on ${tableName}${using}`;

    if (index.unique && index.constraint) {
      sql = `alter table ${tableName} add constraint ${keyName} unique`;
    }

    if (index.columnNames.some(column => column.includes('.'))) {
      // JSON columns can have unique index but not unique constraint, and we need to distinguish those, so we can properly drop them
      sql = `create ${index.unique ? 'unique ' : ''}index ${keyName} on ${tableName}${using}`;
      const columns = this.platform.getJsonIndexDefinition(index);
      return `${sql} (${columns.join(', ')})${this.getCreateIndexSuffix(index)}${this.getIndexWhereClause(index)}${defer}`;
    }

    // Build column list with advanced options
    const columns = this.getIndexColumns(index);
    sql += ` (${columns})`;

    // Add INCLUDE clause for covering indexes (PostgreSQL, MSSQL)
    if (index.include?.length) {
      sql += ` include (${index.include.map(c => this.quote(c)).join(', ')})`;
    }

    return sql + this.getCreateIndexSuffix(index) + this.getIndexWhereClause(index) + defer;
  }

  /**
   * Hook for adding driver-specific index options (e.g., fill factor for PostgreSQL).
   */
  protected getCreateIndexSuffix(_index: IndexDef): string {
    return '';
  }

  /**
   * Normalized index access method (e.g. `gin` on PostgreSQL), empty string when the
   * platform default applies. Used for both DDL emission and index diffing.
   */
  getIndexAccessMethod(_index: IndexDef): string {
    return '';
  }

  /** Emits the access method between the table name and the column list (e.g. ` using gin`). */
  protected getIndexAccessMethodClause(index: IndexDef): string {
    const method = this.getIndexAccessMethod(index);
    return method ? ` using ${method}` : '';
  }

  /**
   * Default emits ` where <predicate>` for partial indexes. Only Oracle overrides this to
   * return `''` (it emulates partials via CASE-WHEN columns). MySQL sidesteps the whole path
   * with its own `getCreateIndexSQL` that never calls this, and MariaDB refuses the feature
   * entirely via an override on `getIndexColumns`.
   */
  protected getIndexWhereClause(index: IndexDef): string {
    return index.where ? ` where ${index.where}` : '';
  }

  /**
   * Wraps each indexed column in `(CASE WHEN <predicate> THEN <col> END)` for dialects that
   * emulate partial indexes via functional indexes (MySQL/MariaDB/Oracle). Combined with NULL
   * being treated as distinct in unique indexes, this enforces uniqueness only where the
   * predicate holds. Throws if combined with the advanced `columns` option.
   */
  protected emulatePartialIndexColumns(index: IndexDef): string {
    if (index.columns?.length) {
      throw new Error(
        `Index '${index.keyName}': combining \`where\` with advanced \`columns\` options is not supported when emulating a partial index via functional expressions; use plain \`properties\` (or \`columnNames\`).`,
      );
    }

    const predicate = index.where!;
    return index.columnNames.map(c => `(case when ${predicate} then ${this.quote(c)} end)`).join(', ');
  }

  /**
   * Strips `<col> IS NOT NULL` clauses (with the dialect's identifier quoting) from an
   * introspected partial-index predicate when the column matches one of the index's own
   * columns. MikroORM auto-emits this guard for unique indexes on nullable columns
   * (MSSQL, Oracle) — it's an internal artifact, not user intent.
   *
   * Strips at most one guard per column (the tail-most occurrence), matching how MikroORM
   * appends a single guard per index column. This preserves user intent when they redundantly
   * include the same `<col> IS NOT NULL` in their predicate — the guard we added is removed,
   * their copy survives.
   */
  protected stripAutoNotNullFilter(filterDef: string, columnNames: string[], identifierPattern: RegExp): string {
    // Peel off any number of balanced wrapping paren layers. Introspection sources differ
    // (MSSQL `filter_definition` wraps once, Oracle `INDEX_EXPRESSIONS` typically not at all),
    // and a user `where` round-tripped through a dialect that double-wraps would otherwise slip
    // past the auto-NOT-NULL recognizer below.
    let inner = filterDef.trim();
    while (inner.startsWith('(') && inner.endsWith(')') && this.isBalancedWrap(inner)) {
      inner = inner.slice(1, -1).trim();
    }
    const clauses = this.splitTopLevelAnd(inner);
    const autoCol = (clause: string): string | null => {
      let trimmed = clause.trim();
      while (trimmed.startsWith('(') && trimmed.endsWith(')') && this.isBalancedWrap(trimmed)) {
        trimmed = trimmed.slice(1, -1).trim();
      }
      const match = identifierPattern.exec(trimmed);
      return match && columnNames.includes(match[1]) ? match[1] : null;
    };
    const seen = new Set<string>();
    const kept: string[] = [];
    for (let i = clauses.length - 1; i >= 0; i--) {
      const col = autoCol(clauses[i]);
      if (col && !seen.has(col)) {
        seen.add(col);
        continue;
      }
      kept.unshift(clauses[i]);
    }
    return kept.join(' and ').trim();
  }

  /**
   * Whether `[…]` is a quoted identifier (MSSQL convention). Other dialects either reuse
   * `[` for array literals/constructors or never produce it in introspected predicates,
   * so the default is `false` and the MSSQL helper opts in.
   */
  protected get bracketQuotedIdentifiers(): boolean {
    return false;
  }

  /**
   * Splits on top-level ` AND ` (case-insensitive), ignoring matches that sit inside string
   * literals, quoted identifiers, or parenthesized groups — so a predicate like
   * `'foo AND bar' = col` or `(a AND b) OR c` is not mis-split.
   */
  protected splitTopLevelAnd(s: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let quote: string | null = null;
    let start = 0;
    let i = 0;

    while (i < s.length) {
      const c = s[i];

      if (quote) {
        // Handle SQL's doubled-delimiter escape inside quoted strings/identifiers:
        // `'` → `''`, `"` → `""`, `` ` `` → ```` `` ````, MSSQL `]` → `]]`.
        if (c === quote && s[i + 1] === quote) {
          i += 2;
          continue;
        }
        if (c === quote) {
          quote = null;
        }
        i++;
        continue;
      }

      if (c === "'" || c === '"' || c === '`') {
        quote = c;
        i++;
        continue;
      }
      if (c === '[' && this.bracketQuotedIdentifiers) {
        quote = ']';
        i++;
        continue;
      }
      if (c === '(') {
        depth++;
        i++;
        continue;
      }
      if (c === ')') {
        depth--;
        i++;
        continue;
      }

      if (depth === 0 && /\s/.test(c)) {
        const m = /^\s+and\s+/i.exec(s.slice(i));
        if (m) {
          parts.push(s.slice(start, i).trim());
          i += m[0].length;
          start = i;
          continue;
        }
      }
      i++;
    }

    parts.push(s.slice(start).trim());
    return parts.filter(p => p.length > 0);
  }

  /** Returns true iff the leading `(` matches the trailing `)` (i.e. they wrap the whole string). */
  protected isBalancedWrap(s: string): boolean {
    let depth = 0;
    for (let i = 0; i < s.length; i++) {
      if (s[i] === '(') {
        depth++;
      } else if (s[i] === ')') {
        depth--;
        if (depth === 0 && i < s.length - 1) {
          return false;
        }
      }
    }
    return depth === 0;
  }

  /**
   * Build the column list for an index, supporting advanced options like sort order, nulls ordering, and collation.
   * Note: Prefix length is only supported by MySQL/MariaDB which override this method.
   */
  protected getIndexColumns(index: IndexDef): string {
    return index.columnNames
      .map(name => {
        const col = index.columns?.find(c => c.name === name);
        let colDef = this.quote(name);

        // Collation comes after column name (SQLite syntax: column COLLATE name)
        if (col?.collation) {
          colDef += ` collate ${col.collation}`;
        }

        // Sort order
        if (col?.sort) {
          colDef += ` ${col.sort}`;
        }

        // NULLS ordering (PostgreSQL)
        if (col?.nulls) {
          colDef += ` nulls ${col.nulls}`;
        }

        return colDef;
      })
      .join(', ');
  }

  /** Returns SQL to drop an index. */
  getDropIndexSQL(tableName: string, index: IndexDef): string {
    return `drop index ${this.quote(index.keyName)}`;
  }

  getRenameIndexSQL(tableName: string, index: IndexDef, oldIndexName: string): string[] {
    return [
      this.getDropIndexSQL(tableName, { ...index, keyName: oldIndexName }),
      this.getCreateIndexSQL(tableName, index),
    ];
  }

  /** Returns SQL statements to apply a table difference (add/drop/alter columns, indexes, foreign keys). */
  alterTable(diff: TableDifference, safe?: boolean): string[] {
    const ret: string[] = [];
    const [schemaName, tableName] = this.splitTableName(diff.name);

    if (this.platform.supportsNativeEnums()) {
      const changedNativeEnums: [enumName: string, itemsNew: string[], itemsOld: string[]][] = [];

      for (const { column, changedProperties } of Object.values(diff.changedColumns)) {
        if (!column.nativeEnumName) {
          continue;
        }

        const key =
          schemaName && schemaName !== this.platform.getDefaultSchemaName() && !column.nativeEnumName.includes('.')
            ? schemaName + '.' + column.nativeEnumName
            : column.nativeEnumName;

        if (changedProperties.has('enumItems') && key in diff.fromTable.nativeEnums) {
          changedNativeEnums.push([column.nativeEnumName, column.enumItems!, diff.fromTable.nativeEnums[key].items]);
        }
      }

      Utils.removeDuplicates(changedNativeEnums).forEach(([enumName, itemsNew, itemsOld]) => {
        // postgres allows only adding new items
        const newItems = itemsNew.filter(val => !itemsOld.includes(val));

        if (enumName.includes('.')) {
          const [enumSchemaName, rawEnumName] = enumName.split('.');
          ret.push(
            ...newItems.map(val => this.getAlterNativeEnumSQL(rawEnumName, enumSchemaName, val, itemsNew, itemsOld)),
          );
          return;
        }

        ret.push(...newItems.map(val => this.getAlterNativeEnumSQL(enumName, schemaName, val, itemsNew, itemsOld)));
      });
    }

    for (const index of Object.values(diff.removedIndexes)) {
      ret.push(this.dropIndex(diff.name, index));
    }

    for (const index of Object.values(diff.changedIndexes)) {
      ret.push(this.dropIndex(diff.name, index));
    }

    for (const check of Object.values(diff.removedChecks)) {
      ret.push(this.dropConstraint(diff.name, check.name));
    }

    for (const check of Object.values(diff.changedChecks)) {
      ret.push(this.dropConstraint(diff.name, check.name));
    }

    if (!safe) {
      for (const trigger of Object.values(diff.removedTriggers)) {
        ret.push(this.dropTrigger(diff.toTable, trigger));
      }
    }

    for (const trigger of Object.values(diff.changedTriggers)) {
      ret.push(this.dropTrigger(diff.toTable, trigger));
    }

    /* v8 ignore next */
    if (!safe && Object.values(diff.removedColumns).length > 0) {
      ret.push(this.getDropColumnsSQL(tableName, Object.values(diff.removedColumns), schemaName));
    }

    if (Object.values(diff.addedColumns).length > 0) {
      this.append(ret, this.getAddColumnsSQL(diff.toTable, Object.values(diff.addedColumns)));
    }

    for (const column of Object.values(diff.addedColumns)) {
      const foreignKey = Object.values(diff.addedForeignKeys).find(
        fk => fk.columnNames.length === 1 && fk.columnNames[0] === column.name,
      );

      if (foreignKey && this.options.createForeignKeyConstraints) {
        delete diff.addedForeignKeys[foreignKey.constraintName];
        ret.push(this.createForeignKey(diff.toTable, foreignKey));
      }
    }

    for (const { column, changedProperties } of Object.values(diff.changedColumns)) {
      if (changedProperties.size === 1 && changedProperties.has('comment') && !this.hasInlineColumnComment()) {
        continue;
      }

      if (changedProperties.size === 1 && changedProperties.has('enumItems') && column.nativeEnumName) {
        continue;
      }

      this.append(ret, this.alterTableColumn(column, diff.fromTable, changedProperties));
    }

    for (const { column } of Object.values(diff.changedColumns).filter(diff => diff.changedProperties.has('comment'))) {
      if (this.hasInlineColumnComment()) {
        continue; // handled via column update
      }

      ret.push(this.getChangeColumnCommentSQL(tableName, column, schemaName));
    }

    for (const [oldColumnName, column] of Object.entries(diff.renamedColumns)) {
      ret.push(this.getRenameColumnSQL(tableName, oldColumnName, column, schemaName));
    }

    for (const foreignKey of Object.values(diff.addedForeignKeys)) {
      ret.push(this.createForeignKey(diff.toTable, foreignKey));
    }

    for (const foreignKey of Object.values(diff.changedForeignKeys)) {
      ret.push(this.createForeignKey(diff.toTable, foreignKey));
    }

    for (const index of [...Object.values(diff.addedIndexes), ...Object.values(diff.changedIndexes)]) {
      const addedColumn = diff.addedColumns[index.columnNames[0]];

      // an added autoincrement PK column already declares the primary key inline
      if (
        index.primary &&
        !index.composite &&
        addedColumn?.autoincrement &&
        addedColumn.primary &&
        !this.hasNonDefaultPrimaryKeyName(diff.toTable)
      ) {
        continue;
      }

      ret.push(this.createIndex(index, diff.toTable, true));
    }

    for (const [oldIndexName, index] of Object.entries(diff.renamedIndexes)) {
      if (index.unique) {
        ret.push(this.dropIndex(diff.name, index, oldIndexName));
        ret.push(this.createIndex(index, diff.toTable));
      } else {
        ret.push(...this.getRenameIndexSQL(diff.name, index, oldIndexName));
      }
    }

    for (const check of Object.values(diff.addedChecks)) {
      ret.push(this.createCheck(diff.toTable, check));
    }

    for (const check of Object.values(diff.changedChecks)) {
      ret.push(this.createCheck(diff.toTable, check));
    }

    for (const trigger of Object.values(diff.addedTriggers)) {
      ret.push(this.createTrigger(diff.toTable, trigger));
    }

    for (const trigger of Object.values(diff.changedTriggers)) {
      ret.push(this.createTrigger(diff.toTable, trigger));
    }

    if ('changedComment' in diff) {
      ret.push(this.alterTableComment(diff.toTable, diff.changedComment));
    }

    this.append(ret, this.getRlsAlterSQL(diff, safe));

    return ret;
  }

  /** Returns SQL to add columns to an existing table. */
  getAddColumnsSQL(table: DatabaseTable, columns: Column[]): string[] {
    const adds = columns
      .map(column => {
        return `add ${this.createTableColumn(column, table)!}`;
      })
      .join(', ');

    const ret = [`alter table ${table.getQuotedName()} ${adds}`];

    if (!this.hasInlineColumnComment()) {
      for (const column of columns.filter(column => column.comment)) {
        ret.push(this.getChangeColumnCommentSQL(table.name, column, table.schema));
      }
    }

    return ret;
  }

  getDropColumnsSQL(tableName: string, columns: Column[], schemaName?: string): string {
    const name = this.quote(this.getTableName(tableName, schemaName));
    const drops = columns.map(column => `drop column ${this.quote(column.name)}`).join(', ');

    return `alter table ${name} ${drops}`;
  }

  hasNonDefaultPrimaryKeyName(table: DatabaseTable): boolean {
    const pkIndex = table.getPrimaryKey();

    if (!pkIndex || !this.platform.supportsCustomPrimaryKeyNames()) {
      return false;
    }

    const defaultName = this.platform.getDefaultPrimaryName(table.name, pkIndex.columnNames);

    return pkIndex?.keyName !== defaultName;
  }

  /** Returns the `constraint <name> ` prefix for a primary key definition, empty when the server assigns the default name on its own. */
  protected getPrimaryKeyConstraintPrefix(table: DatabaseTable, index: IndexDef): string {
    return this.hasNonDefaultPrimaryKeyName(table) ? `constraint ${this.quote(index.keyName)} ` : '';
  }

  /* v8 ignore next */
  castColumn(name: string, type: string): string {
    return '';
  }

  alterTableColumn(column: Column, table: DatabaseTable, changedProperties: Set<string>): string[] {
    const sql: string[] = [];
    const typeChanged = changedProperties.has('type') || changedProperties.has('collation');
    const defaultChanged = changedProperties.has('default');
    // Postgres can't implicitly cast a stored DEFAULT across array element types
    // (e.g. `'{}'::text[]` -> `numeric(3,2)[]`), so drop+re-set it around ALTER TYPE.
    const fromColumn = typeChanged ? table.getColumn(column.name) : undefined;
    const needsArrayDefaultRecast =
      typeChanged &&
      fromColumn?.default != null &&
      fromColumn.type.endsWith(']') &&
      column.type.endsWith(']') &&
      fromColumn.type !== column.type;
    const recastDefault = needsArrayDefaultRecast && !defaultChanged;

    // when the type and the default both change, the old default may not cast to the new type
    // (`'a'::character varying` -> `int`), so drop it before ALTER TYPE, the new one is set after
    const replaceDefault = defaultChanged && (column.default == null || fromColumn?.default != null);

    if (replaceDefault || needsArrayDefaultRecast) {
      sql.push(`alter table ${table.getQuotedName()} alter column ${this.quote(column.name)} drop default`);
    }

    if (typeChanged) {
      let type = column.type + (column.generated ? ` generated always as ${column.generated}` : '');

      if (column.nativeEnumName) {
        const parts = type.split('.');

        if (parts.length === 2 && parts[0] === '*' && table.schema) {
          type = `${table.schema}.${parts[1]}`;
        } else if (parts.length === 1) {
          type = this.getTableName(type, table.schema);
        }

        type = this.quote(type);
      }

      const collateClause = column.collation ? ` ${this.getCollateSQL(column.collation)}` : '';

      sql.push(
        `alter table ${table.getQuotedName()} alter column ${this.quote(column.name)} type ${type + collateClause + this.castColumn(column.name, type)}`,
      );
    }

    if ((defaultChanged && column.default != null) || recastDefault) {
      sql.push(
        `alter table ${table.getQuotedName()} alter column ${this.quote(column.name)} set default ${column.default}`,
      );
    }

    if (changedProperties.has('nullable')) {
      const action = column.nullable ? 'drop' : 'set';
      sql.push(`alter table ${table.getQuotedName()} alter column ${this.quote(column.name)} ${action} not null`);
    }

    return sql;
  }

  /** Returns the bare `collate <name>` clause for column DDL. Overridden by PostgreSQL to quote the identifier. */
  protected getCollateSQL(collation: string): string {
    this.platform.validateCollationName(collation);
    return `collate ${collation}`;
  }

  createTableColumn(column: Column, table: DatabaseTable, changedProperties?: Set<string>): string | undefined {
    const compositePK = table.getPrimaryKey()?.composite;
    const primaryKey = !changedProperties && !this.hasNonDefaultPrimaryKeyName(table);
    const columnType = column.type + (column.generated ? ` generated always as ${column.generated}` : '');
    const useDefault = column.default != null && column.default !== 'null' && !column.autoincrement;

    const col = [this.quote(column.name), columnType];
    Utils.runIfNotEmpty(() => col.push('unsigned'), column.unsigned && this.platform.supportsUnsigned());
    Utils.runIfNotEmpty(() => col.push(this.getCollateSQL(column.collation!)), column.collation);
    Utils.runIfNotEmpty(() => col.push('null'), column.nullable);
    Utils.runIfNotEmpty(() => col.push('not null'), !column.nullable && !column.generated);
    Utils.runIfNotEmpty(() => col.push('auto_increment'), column.autoincrement);
    Utils.runIfNotEmpty(
      () => col.push('unique'),
      column.autoincrement && !column.primary && (!changedProperties || changedProperties.has('autoincrement')),
    );

    if (
      column.autoincrement &&
      !column.generated &&
      !compositePK &&
      (!changedProperties || changedProperties.has('autoincrement') || changedProperties.has('type'))
    ) {
      Utils.runIfNotEmpty(() => col.push('primary key'), primaryKey && column.primary);
    }

    if (useDefault) {
      // https://dev.mysql.com/doc/refman/9.0/en/data-type-defaults.html
      // `tinytext`, `mediumtext`, `longblob` etc. follow the same rule as `text` and `blob`
      const baseType = column.type.toLowerCase().replace(/^(tiny|medium|long)/, '');
      const needsExpression = [
        'blob',
        'text',
        'json',
        'point',
        'linestring',
        'polygon',
        'multipoint',
        'multilinestring',
        'multipolygon',
        'geometrycollection',
      ].some(type => baseType.startsWith(type));
      const defaultSql = needsExpression && !column.default!.startsWith('(') ? `(${column.default})` : column.default;

      col.push(`default ${defaultSql}`);
    }

    Utils.runIfNotEmpty(() => col.push(column.extra!), column.extra);
    Utils.runIfNotEmpty(() => col.push(`comment ${this.platform.quoteValue(column.comment!)}`), column.comment);

    return col.join(' ');
  }

  /** Takes an index dropped ahead of `alterTable()` out of the diff, so it is only created there if the diff changes it. */
  protected skipDroppedIndex(diff: TableDifference, index: IndexDef): void {
    const changed = diff.changedIndexes[index.keyName] ?? diff.renamedIndexes[index.keyName];

    if (changed) {
      diff.addedIndexes[changed.keyName] = changed;
    }

    delete diff.removedIndexes[index.keyName];
    delete diff.changedIndexes[index.keyName];
    delete diff.renamedIndexes[index.keyName];
  }

  /** Whether an index dropped ahead of `alterTable()` is left as is by the diff, and so needs to be created again. */
  protected isIndexKept(diff: TableDifference, index: IndexDef): boolean {
    return diff.toTable.hasIndex(index.keyName) && !diff.addedIndexes[index.keyName];
  }

  getPreAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    return [];
  }

  getPostAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    return [];
  }

  /**
   * Generates a data-preserving rebuild for tables whose partitioning was added or changed. Empty by default;
   * only PostgreSQL introspects partitioning, so this is never invoked for other platforms.
   */
  getPartitioningRebuildSQL(
    rebuilds: { diff: TableDifference; inboundForeignKeys: { table: DatabaseTable; foreignKey: ForeignKey }[] }[],
    safe: boolean,
  ): string[] {
    return [];
  }

  getChangeColumnCommentSQL(tableName: string, to: Column, schemaName?: string): string {
    return '';
  }

  /** Whether the column comment is part of the column declaration, as opposed to a separate statement. */
  protected hasInlineColumnComment(): boolean {
    return false;
  }

  /** Row level security DDL for a freshly created table (enable/force + create policies). Postgres only. */
  getRlsCreateSQL(table: DatabaseTable): string[] {
    return [];
  }

  /** Drops removed/changed row level security policies; emitted in the pre-alter phase, before any column drop or type alter a policy expression can block. Postgres only. */
  getRlsDropSQL(diff: TableDifference, safe?: boolean): string[] {
    return [];
  }

  /** Row level security DDL for a table difference (enable/disable/force transitions + policy creation). Postgres only. */
  getRlsAlterSQL(diff: TableDifference, safe?: boolean): string[] {
    return [];
  }

  async getNamespaces(connection: AbstractSqlConnection, ctx?: Transaction): Promise<string[]> {
    return [];
  }

  protected async mapIndexes(indexes: IndexDef[]): Promise<IndexDef[]> {
    const map = {} as Dictionary;

    indexes.forEach(index => {
      if (map[index.keyName]) {
        if (index.columnNames.length > 0) {
          map[index.keyName].composite = true;
          map[index.keyName].columnNames.push(index.columnNames[0]);
        }

        // Merge columns array for advanced column options (sort, length, collation, etc.)
        if (index.columns?.length) {
          map[index.keyName].columns ??= [];
          map[index.keyName].columns.push(index.columns[0]);
        }

        // Merge INCLUDE columns
        if (index.include?.length) {
          map[index.keyName].include ??= [];
          map[index.keyName].include!.push(index.include[0]);
        }
      } else {
        map[index.keyName] = index;
      }
    });

    return Object.values(map);
  }

  mapForeignKeys(fks: any[], tableName: string, schemaName?: string): Dictionary {
    return fks.reduce((ret, fk: any) => {
      if (ret[fk.constraint_name]) {
        ret[fk.constraint_name].columnNames.push(fk.column_name);
        ret[fk.constraint_name].referencedColumnNames.push(fk.referenced_column_name);
      } else {
        ret[fk.constraint_name] = {
          columnNames: [fk.column_name],
          constraintName: fk.constraint_name,
          localTableName: schemaName ? `${schemaName}.${tableName}` : tableName,
          referencedTableName: fk.referenced_schema_name
            ? `${fk.referenced_schema_name}.${fk.referenced_table_name}`
            : fk.referenced_table_name,
          referencedColumnNames: [fk.referenced_column_name],
          updateRule: fk.update_rule.toLowerCase(),
          deleteRule: fk.delete_rule.toLowerCase(),
          deferMode: fk.defer_mode,
        };
      }

      return ret;
    }, {});
  }

  /**
   * Rewrites the parts of a user-provided expression the database stores in a different form, so that
   * `SchemaComparator.diffExpression()` compares it to the introspected definition on equal footing.
   */
  normalizeExpression(expr: string): string {
    return expr;
  }

  /** Whether two default expressions that differ as strings are the same expression printed back by the database. */
  isSameDefaultExpression(from: string, to: string): boolean {
    return false;
  }

  /** Decodes the content of an introspected string literal, the inverse of `Platform.quoteDefaultValue()`. */
  unescapeDefault(val: string): string {
    return val.replaceAll("''", "'");
  }

  normalizeDefaultValue(
    defaultValue: string | RawQueryFragment,
    length?: number,
    defaultValues: Dictionary<string[]> = {},
  ): string | number {
    if (defaultValue == null) {
      return defaultValue;
    }

    if (isRaw(defaultValue)) {
      return this.platform.formatQuery(defaultValue.sql, defaultValue.params);
    }

    const genericValue = defaultValue.replace(/\(\d+\)/, '(?)').toLowerCase();
    const norm = defaultValues[genericValue];

    if (!norm) {
      return defaultValue;
    }

    return norm[0].replace('(?)', length != null ? `(${length})` : '');
  }

  getCreateDatabaseSQL(name: string): string {
    name = this.quote(name);
    // two line breaks to force separate execution
    return `create database ${name};\n\nuse ${name}`;
  }

  getDropDatabaseSQL(name: string): string {
    return `drop database if exists ${this.quote(name)}`;
  }

  /* v8 ignore next */
  getCreateNamespaceSQL(name: string): string {
    return `create schema if not exists ${this.quote(name)}`;
  }

  /* v8 ignore next */
  getDropNamespaceSQL(name: string): string {
    return `drop schema if exists ${this.quote(name)}`;
  }

  getDatabaseExistsSQL(name: string): string {
    return `select 1 from information_schema.schemata where schema_name = '${name}'`;
  }

  getDatabaseNotExistsError(dbName: string): string {
    return `Unknown database '${dbName}'`;
  }

  getManagementDbName(): string {
    return 'information_schema';
  }

  getDefaultEmptyString(): string {
    return "''";
  }

  async databaseExists(connection: Connection, name: string): Promise<boolean> {
    try {
      const res = await connection.execute(this.getDatabaseExistsSQL(name));
      return res.length > 0;
    } catch (e) {
      if (e instanceof Error && e.message.includes(this.getDatabaseNotExistsError(name))) {
        return false;
      }

      /* v8 ignore next */
      throw e;
    }
  }

  append(array: string[], sql: string | string[], pad = false): void {
    const length = array.length;

    for (const row of Utils.asArray(sql)) {
      if (!row) {
        continue;
      }

      let tmp = row.trim();

      if (!tmp.endsWith(';')) {
        tmp += ';';
      }

      array.push(tmp);
    }

    if (pad && array.length > length) {
      array.push('');
    }
  }

  /** Returns SQL statements to create a table with all its columns, primary key, indexes, and checks. */
  createTable(table: DatabaseTable, alter?: boolean): string[] {
    let sql = `create table ${table.getQuotedName()} (`;

    const columns = table.getColumns();
    const lastColumn = columns[columns.length - 1].name;

    for (const column of columns) {
      const col = this.createTableColumn(column, table);

      if (col) {
        const comma = column.name === lastColumn ? '' : ', ';
        sql += col + comma;
      }
    }

    const primaryKey = table.getPrimaryKey();
    const createPrimary =
      !table.getColumns().some(c => c.autoincrement && c.primary) || this.hasNonDefaultPrimaryKeyName(table);

    if (createPrimary && primaryKey) {
      const name = this.getPrimaryKeyConstraintPrefix(table, primaryKey);
      sql += `, ${name}primary key (${primaryKey.columnNames.map(c => this.quote(c)).join(', ')})`;
    }

    sql += ')';
    sql += this.finalizeTable(
      table,
      this.platform.getConfig().get('charset'),
      this.platform.getConfig().get('collate'),
    );

    const ret: string[] = [];
    this.append(ret, sql);
    this.append(ret, this.appendComments(table));

    for (const index of table.getIndexes()) {
      this.append(ret, this.createIndex(index, table));
    }

    if (!alter) {
      for (const check of table.getChecks()) {
        this.append(ret, this.createCheck(table, check));
      }

      for (const trigger of table.getTriggers()) {
        this.append(ret, this.createTrigger(table, trigger));
      }

      // RLS policies can reference other tables, so they are deferred until every table exists (see the
      // callers of getRlsCreateSQL in SqlSchemaGenerator) rather than emitted inline here
    }

    return ret;
  }

  alterTableComment(table: DatabaseTable, comment?: string): string {
    return `alter table ${table.getQuotedName()} comment = ${this.platform.quoteValue(comment ?? '')}`;
  }

  /** Returns SQL to create a foreign key constraint on a table. */
  createForeignKey(table: DatabaseTable, foreignKey: ForeignKey, alterTable = true, inline = false): string {
    if (!this.options.createForeignKeyConstraints) {
      return '';
    }

    const constraintName = this.quote(foreignKey.constraintName);
    const columnNames = foreignKey.columnNames.map(c => this.quote(c)).join(', ');
    const referencedColumnNames = foreignKey.referencedColumnNames.map(c => this.quote(c)).join(', ');
    const referencedTableName = this.quote(this.getReferencedTableName(foreignKey.referencedTableName, table.schema));
    const sql: string[] = [];

    if (alterTable) {
      sql.push(`alter table ${table.getQuotedName()} add`);
    }

    sql.push(`constraint ${constraintName}`);

    if (!inline) {
      sql.push(`foreign key (${columnNames})`);
    }

    sql.push(`references ${referencedTableName} (${referencedColumnNames})`);

    if (foreignKey.localTableName !== foreignKey.referencedTableName || this.platform.supportsMultipleCascadePaths()) {
      if (foreignKey.updateRule) {
        sql.push(`on update ${foreignKey.updateRule}`);
      }

      if (foreignKey.deleteRule) {
        sql.push(`on delete ${foreignKey.deleteRule}`);
      }
    }

    if (foreignKey.deferMode) {
      sql.push(`deferrable initially ${foreignKey.deferMode}`);
    }

    return sql.join(' ');
  }

  splitTableName(name: string, skipDefaultSchema = false): [string | undefined, string] {
    const parts = name.split('.');
    const tableName = parts.pop()!;
    let schemaName = parts.pop();

    if (skipDefaultSchema && schemaName === this.platform.getDefaultSchemaName()) {
      schemaName = undefined;
    }

    return [schemaName, tableName];
  }

  /** Splits a developer-supplied name on the last dot, the qualifier can have more parts (`database.schema`). */
  splitQualifiedName(name: string): [string | undefined, string] {
    const index = name.lastIndexOf('.');
    return index === -1 ? [undefined, name] : [name.substring(0, index), name.substring(index + 1)];
  }

  getReferencedTableName(referencedTableName: string, schema?: string): string {
    const [schemaName, tableName] = this.splitTableName(referencedTableName);
    schema = schemaName ?? schema ?? this.platform.getConfig().get('schema');

    /* v8 ignore next */
    if (schema && schemaName === '*') {
      return `${schema}.${referencedTableName.replace(/^\*\./, '')}`;
    }

    return this.getTableName(tableName, schema);
  }

  createIndex(index: IndexDef, table: DatabaseTable, createPrimary = false): string {
    if (index.primary && !createPrimary) {
      return '';
    }

    if (index.expression) {
      return index.expression;
    }

    const columns = index.columnNames.map(c => this.quote(c)).join(', ');
    const defer = index.deferMode ? ` deferrable initially ${index.deferMode}` : '';

    if (index.primary) {
      const keyName = this.getPrimaryKeyConstraintPrefix(table, index);
      return `alter table ${table.getQuotedName()} add ${keyName}primary key (${columns})${defer}`;
    }

    if (index.type === 'fulltext') {
      const columns = index.columnNames.map(name => ({ name, type: table.getColumn(name)!.type }));

      if (this.platform.supportsCreatingFullTextIndex()) {
        return this.platform.getFullTextIndexExpression(index.keyName, table.schema, table.name, columns);
      }
    }

    return this.getCreateIndexSQL(table.getShortestName(), index);
  }

  createCheck(table: DatabaseTable, check: CheckDef): string {
    const expression = check.expression as string;
    const body = this.isRawConstraintBody(expression) ? expression : `check (${expression})`;
    return `alter table ${table.getQuotedName()} add constraint ${this.quote(check.name)} ${body}`;
  }

  /** True for `@Check` expressions that are a full table-constraint body (e.g. PostgreSQL `exclude using gist (...)`) and must be emitted verbatim instead of wrapped in `check (...)`. */
  private isRawConstraintBody(expression: string): boolean {
    return /^\s*exclude\b/i.test(expression);
  }

  /**
   * Generates SQL to create a database trigger on a table.
   * Override in driver-specific helpers for custom DDL (e.g., PostgreSQL function wrapping).
   */
  /* v8 ignore next 10 */
  createTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    if (trigger.expression) {
      return trigger.expression;
    }

    const timing = trigger.timing.toUpperCase();
    const events = trigger.events.map(e => e.toUpperCase()).join(' OR ');
    const forEach = trigger.forEach === 'statement' ? 'STATEMENT' : 'ROW';
    const when = trigger.when ? ` when (${trigger.when})` : '';
    return `create trigger ${this.quote(trigger.name)} ${timing} ${events} on ${table.getQuotedName()} for each ${forEach}${when} begin ${this.normalizeTriggerBody(trigger.body)} end`;
  }

  /**
   * Generates SQL to drop a database trigger from a table.
   * Override in driver-specific helpers for custom DDL.
   */
  dropTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    if (trigger.events.length > 1) {
      return trigger.events
        .map(event => `drop trigger if exists ${this.quote(`${trigger.name}_${event}`)}`)
        .join(';\n');
    }

    return `drop trigger if exists ${this.quote(trigger.name)}`;
  }

  /** Renders a reference to a column of the trigger's `new`/`old` pseudo-row. */
  triggerRowReference(row: 'new' | 'old', column: string): string {
    return `${row}.${this.quote(column)}`;
  }

  /** Adapts a DML statement built via the query builder to the dialect's trigger semantics. */
  formatTriggerStatement(sql: string, _table: DatabaseTable): string {
    return sql;
  }

  /** Completes a trigger body built via the query builder, e.g. with the `return` statement PostgreSQL requires. */
  finalizeTriggerBody(body: string): string {
    return body;
  }

  /** Default no-op so SQLite/libSQL silent-skip routine DDL; routine-capable dialects override. */
  createRoutine(_routine: SqlRoutineDef): string {
    return '';
  }

  dropRoutine(_routine: SqlRoutineDef): string {
    return '';
  }

  async getAllRoutines(_connection: AbstractSqlConnection, _schemas: string[] = []): Promise<SqlRoutineDef[]> {
    return [];
  }

  /** Flattens internal `;\n` so the statement splitter doesn't tear the DDL, and ensures exactly one trailing `;` for the enclosing `begin ... end` block. */
  protected normalizeTriggerBody(body: string): string {
    const trimmed = stripStatementNewlines(body).trim();
    return /;\s*$/.test(trimmed) ? trimmed : `${trimmed};`;
  }

  /** Wraps the body in `BEGIN ... END` if not already, and flattens internal `;\n` so the schema-generator's statement splitter doesn't tear the DDL. */
  protected wrapRoutineBody(body: string): string {
    const trimmed = stripStatementNewlines(body).trim();

    if (/^begin\b/i.test(trimmed)) {
      return trimmed;
    }

    const withSemi = /;\s*$/.test(trimmed) ? trimmed : `${trimmed};`;
    return `begin ${withSemi} end`;
  }

  protected stripRoutineBody(body: string): string {
    const match = /^\s*begin\s+([\s\S]*?)\s*end\s*;?\s*$/i.exec(body.trim());

    if (match) {
      return match[1].trim().replace(/;\s*$/, '');
    }

    return body.trim();
  }

  /** T-SQL requires `@name` inside the body; PG/MySQL/Oracle use the bare name. */
  routineParamReference(name: string): string {
    return name;
  }

  /** T-SQL doesn't distinguish `OUT` from `INOUT` in the catalog — overrides fold `'out'` into `'inout'`. */
  normaliseRoutineParamDirection(direction: 'in' | 'out' | 'inout'): 'in' | 'out' | 'inout' {
    return direction;
  }

  protected qualifiedRoutineName(routine: SqlRoutineDef): string {
    const defaultSchema = this.platform.getDefaultSchemaName();

    if (routine.schema && routine.schema !== defaultSchema) {
      return `${this.quote(routine.schema)}.${this.quote(routine.name)}`;
    }

    return this.quote(routine.name);
  }

  /** @internal */
  getTableName(table: string, schema?: string): string {
    if (schema && schema !== this.platform.getDefaultSchemaName()) {
      return `${schema}.${table}`;
    }

    return table;
  }

  getTablesGroupedBySchemas(tables: Table[]): Map<string | undefined, Table[]> {
    return tables.reduce((acc, table) => {
      const schemaTables = acc.get(table.schema_name);
      if (!schemaTables) {
        acc.set(table.schema_name, [table]);
        return acc;
      }
      schemaTables.push(table);
      return acc;
    }, new Map<string | undefined, Table[]>());
  }

  get options(): NonNullable<Options['schemaGenerator']> {
    return this.platform.getConfig().get('schemaGenerator');
  }

  protected processComment(comment: string): string {
    return comment;
  }

  protected quote(...keys: (string | undefined)[]): string {
    // DDL is not a query template, so question marks need no escaping there
    return this.platform.quoteIdentifier(keys.filter(Boolean).join('.')).replaceAll('\\?', '?');
  }

  /** A dot in the name stays inside the identifier in the default schema only, elsewhere it can be a `database.schema.table` qualifier. */
  protected quoteTableName(name: string, schema?: string): string {
    if (schema && schema !== this.platform.getDefaultSchemaName()) {
      return this.quote(schema, name);
    }

    return this.platform.quoteQualifiedName(name);
  }

  dropForeignKey(tableName: string, constraintName: string): string {
    return `alter table ${this.quote(tableName)} drop foreign key ${this.quote(constraintName)}`;
  }

  dropIndex(table: string, index: IndexDef, oldIndexName = index.keyName): string {
    if (index.primary) {
      return `alter table ${this.quote(table)} drop primary key`;
    }

    return `alter table ${this.quote(table)} drop index ${this.quote(oldIndexName)}`;
  }

  dropConstraint(table: string, name: string): string {
    return `alter table ${this.quote(table)} drop constraint ${this.quote(name)}`;
  }

  /** Returns SQL to drop a table if it exists. */
  dropTableIfExists(name: string, schema?: string): string {
    let sql = `drop table if exists ${this.quoteTableName(name, schema)}`;

    if (this.platform.usesCascadeStatement()) {
      sql += ' cascade';
    }

    return sql;
  }

  createView(name: string, schema: string | undefined, definition: string): string {
    const viewName = this.quoteTableName(name, schema);
    return `create view ${viewName} as ${definition}`;
  }

  dropViewIfExists(name: string, schema?: string): string {
    let sql = `drop view if exists ${this.quoteTableName(name, schema)}`;

    if (this.platform.usesCascadeStatement()) {
      sql += ' cascade';
    }

    return sql;
  }

  createMaterializedView(name: string, schema: string | undefined, definition: string, withData = true): string {
    throw new Error('Not supported by given driver');
  }

  dropMaterializedViewIfExists(name: string, schema?: string): string {
    throw new Error('Not supported by given driver');
  }

  refreshMaterializedView(name: string, schema?: string, concurrently = false): string {
    throw new Error('Not supported by given driver');
  }

  getListMaterializedViewsSQL(): string {
    throw new Error('Not supported by given driver');
  }

  async loadMaterializedViews(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    schemaName?: string,
    ctx?: Transaction,
  ): Promise<void> {
    throw new Error('Not supported by given driver');
  }
}
