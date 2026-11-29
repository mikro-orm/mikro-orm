import {
  type Dictionary,
  EnumType,
  JsonType,
  StringType,
  TextType,
  type Transaction,
  type Type,
} from '@mikro-orm/core';
import type {
  CheckDef,
  Column,
  ForeignKey,
  IndexDef,
  Table,
  TableDifference,
  SqlTriggerDef,
  SqlRoutineDef,
} from '../../typings.js';
import type { AbstractSqlConnection } from '../../AbstractSqlConnection.js';
import { SchemaHelper } from '../../schema/SchemaHelper.js';
import type { DatabaseSchema } from '../../schema/DatabaseSchema.js';
import type { DatabaseTable } from '../../schema/DatabaseTable.js';

export class MySqlSchemaHelper extends SchemaHelper {
  readonly #cache: Dictionary = {};

  static readonly DEFAULT_VALUES = {
    'now()': ['now()', 'current_timestamp'],
    'current_timestamp(?)': ['current_timestamp(?)'],
    'curdate()': ['(current_date)', 'curdate()'],
    '0': ['0', 'false'],
  };

  // Greedy `(.+)` so nested CASE expressions inside the predicate don't trip the match on
  // an inner `then <col> end` — the trailing `$` anchor forces the regex engine to extend
  // the capture to the outermost case-end boundary.
  private static readonly PARTIAL_INDEX_RE = /^\s*\(\s*case\s+when\s+(.+)\s+then\s+`([^`]+)`\s+end\s*\)\s*$/is;

  override getSchemaBeginning(charset: string, disableForeignKeys?: boolean): string {
    if (disableForeignKeys) {
      return `set names ${charset};\n${this.disableForeignKeysSQL()}\n\n`;
    }

    return `set names ${charset};\n\n`;
  }

  override getSetSchemaSQL(schema: string): string {
    return `use ${this.quote(schema)}`;
  }

  override getResetSchemaSQL(defaultSchema: string): string {
    return `use ${this.quote(defaultSchema)}`;
  }

  override getMigrationLockSQL(): { acquire: string; release: string } {
    // `get_lock` names are server-wide and limited to 64 characters
    const name = `left(concat(database(), '.', ?), 64)`;
    return { acquire: `select get_lock(${name}, 0) as locked`, release: `select release_lock(${name})` };
  }

  override supportsMigrationSchema(): boolean {
    return true;
  }

  override async tableExists(
    connection: AbstractSqlConnection,
    tableName: string,
    schemaName: string | undefined,
    ctx?: Transaction,
  ): Promise<boolean> {
    // MySQL "schema" = database — when none is requested, probe the connection's current DB
    // via `schema()` rather than the base impl's `getDefaultSchemaName()` (which is undefined here).
    const schemaClause = schemaName
      ? `table_schema = ${this.platform.quoteValue(schemaName)}`
      : `table_schema = schema()`;
    const rows = await connection.execute<Dictionary[]>(
      `select 1 from information_schema.tables where ${schemaClause} and table_name = ${this.platform.quoteValue(tableName)}`,
      [],
      'all',
      ctx,
    );
    return rows.length > 0;
  }

  override disableForeignKeysSQL(): string {
    return 'set foreign_key_checks = 0;';
  }

  override enableForeignKeysSQL(): string {
    return 'set foreign_key_checks = 1;';
  }

  override getResetSequenceSQL(
    tableName: string,
    schemaName: string | undefined,
    columnName: string,
    startWith: number,
  ): string {
    return `alter table ${this.quote(this.getTableName(tableName, schemaName))} auto_increment = ${startWith}`;
  }

  override getAddColumnsSQL(table: DatabaseTable, columns: Column[]): string[] {
    const [sql, ...rest] = super.getAddColumnsSQL(table, columns);
    const startWith = columns.find(column => column.autoincrement)?.sequence?.startWith;

    // the table option numbers the existing rows of the added column from the declared start too
    return [startWith != null ? `${sql}, auto_increment = ${startWith}` : sql, ...rest];
  }

  override finalizeTable(table: DatabaseTable, charset: string, collate?: string): string {
    let sql = ` default character set ${charset}`;

    if (collate) {
      sql += ` collate ${collate}`;
    }

    sql += ' engine = InnoDB';
    const startWith = table.getColumns().find(column => column.autoincrement)?.sequence?.startWith;

    if (startWith != null) {
      sql += ` auto_increment = ${startWith}`;
    }

    if (table.comment) {
      sql += ` comment = ${this.platform.quoteValue(table.comment)}`;
    }

    return sql;
  }

  override getListTablesSQL(): string {
    return `select table_name as table_name, nullif(table_schema, schema()) as schema_name, table_comment as table_comment, table_collation as table_collation from information_schema.tables where table_type = 'BASE TABLE' and table_schema = schema() order by table_name`;
  }

  override getListViewsSQL(): string {
    return `select table_name as view_name, nullif(table_schema, schema()) as schema_name, view_definition from information_schema.views where table_schema = schema() order by table_name`;
  }

  override async loadViews(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    schemaName?: string,
    ctx?: Transaction,
  ): Promise<void> {
    const views = await connection.execute<
      { view_name: string; schema_name: string | null; view_definition?: string }[]
    >(this.getListViewsSQL(), [], 'all', ctx);

    for (const view of views) {
      // MySQL information_schema.views.view_definition requires SHOW VIEW privilege
      // and may return NULL. Use SHOW CREATE VIEW as fallback.
      let definition = view.view_definition?.trim();

      if (!definition) {
        const createView = await connection.execute<{ View: string; 'Create View': string }[]>(
          `show create view ${this.quoteTableName(view.view_name)}`,
          [],
          'all',
          ctx,
        );
        if (createView[0]?.['Create View']) {
          // Extract SELECT statement from CREATE VIEW ... AS SELECT ...
          const match = /\bAS\s+(.+)$/is.exec(createView[0]['Create View']);
          definition = match?.[1]?.trim();
        }
      }

      if (definition) {
        schema.addView(view.view_name, view.schema_name ?? undefined, definition);
      }
    }
  }

  override async loadInformationSchema(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    tables: Table[],
    schemas?: string[],
    ctx?: Transaction,
  ): Promise<void> {
    if (tables.length === 0) {
      return;
    }

    const columns = await this.getAllColumns(connection, tables, ctx);
    const indexes = await this.getAllIndexes(connection, tables, ctx);
    const checks = await this.getAllChecks(connection, tables, ctx);
    const fks = await this.getAllForeignKeys(connection, tables, ctx);
    const enums = await this.getAllEnumDefinitions(connection, tables, ctx);
    const triggers = await this.getAllTriggers(connection, tables);

    for (const t of tables) {
      const key = this.getTableKey(t);
      const table = schema.addTable(t.table_name, t.schema_name, t.table_comment);
      table.collation = (t as Table & { table_collation?: string }).table_collation ?? undefined;
      const pks = await this.getPrimaryKeys(connection, indexes[key], table.name, table.schema);
      table.init(columns[key], indexes[key], checks[key], pks, fks[key], enums[key]);

      if (triggers[key]) {
        table.setTriggers(triggers[key]);
      }
    }
  }

  async getAllIndexes(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<IndexDef[]>> {
    const sql = `select table_name as table_name, nullif(table_schema, schema()) as schema_name, index_name as index_name, non_unique as non_unique, column_name as column_name, index_type as index_type, sub_part as sub_part, collation as sort_order /*!80013 , expression as expression, is_visible as is_visible */
        from information_schema.statistics where table_schema = database()
        and table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')})
        order by schema_name, table_name, index_name, seq_in_index`;
    const allIndexes = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const index of allIndexes) {
      const key = this.getTableKey(index);
      const partialMatch =
        !index.column_name && typeof index.expression === 'string'
          ? MySqlSchemaHelper.PARTIAL_INDEX_RE.exec(index.expression)
          : null;
      const indexDef: IndexDef = {
        columnNames: [partialMatch ? partialMatch[2] : index.column_name],
        keyName: index.index_name,
        unique: !index.non_unique,
        primary: index.index_name === 'PRIMARY',
        constraint: !index.non_unique,
      };

      // Capture column options (prefix length, sort order)
      if (index.sub_part != null || index.sort_order === 'D') {
        indexDef.columns = [
          {
            name: index.column_name,
            ...(index.sub_part != null && { length: index.sub_part }),
            ...(index.sort_order === 'D' && { sort: 'DESC' as const }),
          },
        ];
      }

      // Capture index type for fulltext and spatial indexes
      if (index.index_type === 'FULLTEXT') {
        indexDef.type = 'fulltext';
      } else if (index.index_type === 'SPATIAL') {
        /* v8 ignore next */
        indexDef.type = 'spatial';
      }

      // Capture invisible flag (MySQL 8.0.13+)
      if (index.is_visible === 'NO') {
        indexDef.invisible = true;
      }

      if (partialMatch) {
        indexDef.where = partialMatch[1].trim();
      } else if (!index.column_name || index.expression?.match(/ where /i)) {
        indexDef.expression = index.expression; // required for the `getCreateIndexSQL()` call
        indexDef.expression = this.getCreateIndexSQL(index.table_name, indexDef, !!index.expression);
      }

      ret[key] ??= [];
      ret[key].push(indexDef);
    }

    for (const key of Object.keys(ret)) {
      ret[key] = await this.mapIndexes(ret[key]);
    }

    return ret;
  }

  override getCreateIndexSQL(tableName: string, index: IndexDef, partialExpression = false): string {
    /* v8 ignore next */
    if (index.expression && !partialExpression) {
      return index.expression;
    }

    tableName = this.quote(tableName);
    const keyName = this.quote(index.keyName);
    let sql = `alter table ${tableName} add ${index.unique ? 'unique' : 'index'} ${keyName} `;

    if (index.expression && partialExpression) {
      sql += `(${index.expression})`;
      return this.appendMySqlIndexSuffix(sql, index);
    }

    // JSON columns can have unique index but not unique constraint, and we need to distinguish those, so we can properly drop them
    if (index.columnNames.some(column => column.includes('.'))) {
      const columns = this.platform.getJsonIndexDefinition(index);
      sql = `alter table ${tableName} add ${index.unique ? 'unique ' : ''}index ${keyName} `;
      sql += `(${columns.join(', ')})`;
      return this.appendMySqlIndexSuffix(sql, index);
    }

    // Build column list with advanced options
    const columns = this.getIndexColumns(index);
    sql += `(${columns})`;

    return this.appendMySqlIndexSuffix(sql, index);
  }

  /**
   * Build the column list for a MySQL index. MySQL requires collation via an expression:
   * `(column COLLATE collation_name)`. Partial indexes (`where`) are emulated via functional
   * indexes — requires MySQL 8.0.13+. MariaDB does not support inline functional indexes
   * and overrides to throw at a higher level.
   */
  protected override getIndexColumns(index: IndexDef): string {
    if (index.where) {
      return this.emulatePartialIndexColumns(index);
    }

    return index.columnNames
      .map(name => {
        const col = index.columns?.find(c => c.name === name);
        const quotedName = this.quote(name);

        // MySQL supports collation via expression: (column_name COLLATE collation_name)
        // When collation is specified, wrap in parentheses as an expression
        if (col?.collation) {
          let expr = col.length ? `${quotedName}(${col.length})` : quotedName;
          expr = `(${expr} collate ${col.collation})`;
          // Sort order comes after the expression
          if (col.sort) {
            expr += ` ${col.sort}`;
          }
          return expr;
        }

        // Standard column definition without collation
        let colDef = quotedName;

        // MySQL supports prefix length
        if (col?.length) {
          colDef += `(${col.length})`;
        }

        // MySQL supports sort order
        if (col?.sort) {
          colDef += ` ${col.sort}`;
        }

        return colDef;
      })
      .join(', ');
  }

  /**
   * Append MySQL-specific index suffixes like INVISIBLE.
   */
  protected appendMySqlIndexSuffix(sql: string, index: IndexDef): string {
    // MySQL 8.0+ supports INVISIBLE indexes
    if (index.invisible) {
      sql += ' invisible';
    }

    return sql;
  }

  async getAllColumns(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<Column[]>> {
    const sql = `select c.table_name as table_name,
      nullif(c.table_schema, schema()) as schema_name,
      c.column_name as column_name,
      c.column_default as column_default,
      nullif(c.column_comment, '') as column_comment,
      c.is_nullable as is_nullable,
      c.data_type as data_type,
      c.column_type as column_type,
      c.column_key as column_key,
      c.extra as extra,
      c.generation_expression as generation_expression,
      c.numeric_precision as numeric_precision,
      c.numeric_scale as numeric_scale,
      ifnull(c.datetime_precision, c.character_maximum_length) length,
      nullif(c.collation_name, t.table_collation) as collation_name
      from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.table_schema = database() and c.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name))})
      order by c.ordinal_position`;
    const allColumns = await connection.execute<any[]>(sql, [], 'all', ctx);
    const str = (val?: string | number) => (val != null ? '' + val : val);
    const extra = (val: string) =>
      val.replace(/auto_increment|default_generated|(stored|virtual) generated/i, '').trim() || undefined;
    const ret = {} as Dictionary;

    for (const col of allColumns) {
      const mappedType = this.platform.getMappedType(col.column_type);
      const defaultValue = str(
        this.normalizeDefaultValue(
          mappedType.compareAsType() === 'boolean' && ['0', '1'].includes(col.column_default)
            ? ['false', 'true'][+col.column_default]
            : col.column_default,
          col.length,
        ),
      );
      const key = this.getTableKey(col);
      const generated = col.generation_expression
        ? `(${col.generation_expression.replaceAll(`\\'`, `'`)}) ${col.extra.match(/stored generated/i) ? 'stored' : 'virtual'}`
        : undefined;
      ret[key] ??= [];
      ret[key].push({
        name: col.column_name,
        type: this.platform.isNumericColumn(mappedType)
          ? col.column_type.replace(/ unsigned$/, '').replace(/\(\d+\)$/, '')
          : col.column_type,
        mappedType,
        unsigned: col.column_type.endsWith(' unsigned'),
        length: col.length,
        default: this.wrap(defaultValue, mappedType),
        nullable: col.is_nullable === 'YES',
        primary: col.column_key === 'PRI',
        unique: col.column_key === 'UNI',
        autoincrement: col.extra === 'auto_increment',
        precision: col.numeric_precision,
        scale: col.numeric_scale,
        comment: col.column_comment,
        collation: col.collation_name ?? undefined,
        extra: extra(col.extra),
        generated,
      });
    }

    return ret;
  }

  async getAllChecks(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<CheckDef[]>> {
    /* v8 ignore next */
    if (!(await this.supportsCheckConstraints(connection, ctx))) {
      return {};
    }

    const sql = this.getChecksSQL(tables);
    const allChecks = await connection.execute<
      { name: string; column_name: string; schema_name: string; table_name: string; expression: string }[]
    >(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const check of allChecks) {
      const key = this.getTableKey(check);
      // string literals come back escaped twice, decoded one level the same as the defaults in `wrap()`
      const expression = check.expression.replace(/\\(.)/gs, '$1');
      ret[key] ??= [];
      ret[key].push({
        name: check.name,
        columnName: check.column_name,
        definition: `check ${expression}`,
        expression: expression.replace(/^\((.*)\)$/, '$1'),
      });
    }

    return ret;
  }

  /** Generates SQL to create MySQL triggers. MySQL requires one trigger per event. */
  override createTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    if (trigger.expression) {
      return trigger.expression;
    }

    /* v8 ignore next 3 */
    if (trigger.timing === 'instead of') {
      throw new Error(`MySQL does not support INSTEAD OF triggers. Use BEFORE or AFTER for trigger "${trigger.name}".`);
    }

    /* v8 ignore next 5 */
    if (trigger.forEach === 'statement') {
      throw new Error(
        `MySQL does not support FOR EACH STATEMENT triggers. Use FOR EACH ROW for trigger "${trigger.name}".`,
      );
    }

    const timing = trigger.timing.toUpperCase();
    const ret: string[] = [];

    for (const event of trigger.events) {
      const name = trigger.events.length > 1 ? `${trigger.name}_${event}` : trigger.name;
      ret.push(
        `create trigger ${this.quote(name)} ${timing} ${event.toUpperCase()} on ${table.getQuotedName()} for each ROW begin ${this.normalizeTriggerBody(trigger.body)} end`,
      );
    }

    return ret.join(';\n');
  }

  override createRoutine(routine: SqlRoutineDef): string {
    if (routine.expression) {
      return routine.expression;
    }

    const name = this.quote(routine.name);
    // MySQL functions reject direction prefixes (function params are always IN); procedures use them.
    const params = routine.params
      .map(p => {
        const dir = routine.type === 'procedure' ? `${p.direction.toUpperCase()} ` : '';
        return `${dir}${this.quote(p.name)} ${p.type}`;
      })
      .join(', ');
    const determinism =
      routine.deterministic === true ? ' deterministic' : routine.deterministic === false ? ' not deterministic' : '';
    const dataAccess = this.formatDataAccess(routine.dataAccess);
    const security =
      routine.security === 'definer'
        ? ' sql security definer'
        : routine.security === 'invoker'
          ? ' sql security invoker'
          : '';
    const comment = routine.comment ? ` comment ${this.platform.quoteValue(routine.comment)}` : '';
    const body = this.wrapRoutineBody(routine.body ?? '');

    if (routine.type === 'procedure') {
      return `create procedure ${name}(${params})${determinism}${dataAccess}${security}${comment} ${body}`;
    }

    const returnType = routine.returns?.type ?? 'text';
    return `create function ${name}(${params}) returns ${returnType}${determinism}${dataAccess}${security}${comment} ${body}`;
  }

  override dropRoutine(routine: SqlRoutineDef): string {
    const kind = routine.type === 'procedure' ? 'procedure' : 'function';
    return `drop ${kind} if exists ${this.quote(routine.name)}`;
  }

  override async getAllRoutines(connection: AbstractSqlConnection): Promise<SqlRoutineDef[]> {
    const sql = `
      select
        r.routine_name as name,
        r.routine_schema as schema_name,
        lower(r.routine_type) as type,
        r.routine_definition as body,
        r.dtd_identifier as return_type,
        r.is_deterministic as is_deterministic,
        r.sql_data_access as sql_data_access,
        r.security_type as security_type,
        r.routine_comment as comment
      from information_schema.routines r
      where r.routine_schema = database()
        and r.routine_type in ('PROCEDURE', 'FUNCTION')
      order by r.routine_name
    `;

    const [rows, params] = await Promise.all([
      connection.execute<
        {
          name: string;
          schema_name: string;
          type: 'procedure' | 'function';
          body: string;
          return_type: string | null;
          is_deterministic: 'YES' | 'NO';
          sql_data_access: string;
          security_type: 'INVOKER' | 'DEFINER';
          comment: string;
        }[]
      >(sql),
      this.getAllRoutineParams(connection),
    ]);

    return rows.map(row => ({
      name: row.name,
      type: row.type,
      // MySQL has no schema namespace for routines — undefined matches the metadata side.
      schema: undefined,
      body: this.stripRoutineBody(row.body ?? ''),
      deterministic: row.is_deterministic === 'YES',
      dataAccess: this.parseDataAccess(row.sql_data_access),
      security: row.security_type === 'DEFINER' ? 'definer' : 'invoker',
      comment: row.comment || undefined,
      params: params.get(row.name) ?? [],
      returns: row.type === 'function' && row.return_type ? { type: row.return_type } : undefined,
    }));
  }

  private async getAllRoutineParams(connection: AbstractSqlConnection): Promise<Map<string, SqlRoutineDef['params']>> {
    const sql = `
      select
        specific_name as routine_name,
        parameter_name as name,
        parameter_mode as direction,
        dtd_identifier as type,
        ordinal_position as position
      from information_schema.parameters
      where specific_schema = database()
        and parameter_name is not null
      order by specific_name, ordinal_position
    `;
    const rows = await connection.execute<
      {
        routine_name: string;
        name: string;
        direction: 'IN' | 'OUT' | 'INOUT';
        type: string;
        position: number;
      }[]
    >(sql);

    const out = new Map<string, SqlRoutineDef['params']>();
    for (const row of rows) {
      if (!out.has(row.routine_name)) {
        out.set(row.routine_name, []);
      }
      out.get(row.routine_name)!.push({
        name: row.name,
        type: row.type,
        direction: row.direction.toLowerCase() as 'in' | 'out' | 'inout',
      });
    }

    return out;
  }

  private formatDataAccess(access?: SqlRoutineDef['dataAccess']): string {
    switch (access) {
      case 'no-sql':
        return ' no sql';
      case 'reads-sql-data':
        return ' reads sql data';
      case 'modifies-sql-data':
        return ' modifies sql data';
      case 'contains-sql':
        return ' contains sql';
      default:
        return '';
    }
  }

  private parseDataAccess(access: string): SqlRoutineDef['dataAccess'] {
    return access.toLowerCase().replace(/\s+/g, '-') as SqlRoutineDef['dataAccess'];
  }

  async getAllTriggers(connection: AbstractSqlConnection, tables: Table[]): Promise<Dictionary<SqlTriggerDef[]>> {
    const names = tables.map(t => this.platform.quoteValue(t.table_name)).join(', ');
    const sql = `select trigger_name as trigger_name, event_object_table as table_name, nullif(event_object_schema, schema()) as schema_name,
      event_manipulation as event, action_timing as timing,
      action_orientation as for_each, action_statement as body
    from information_schema.triggers
    where event_object_schema = database()
      and event_object_table in (${names})
    order by trigger_name, event_manipulation`;

    const allTriggers = await connection.execute<any[]>(sql);
    const ret = {} as Dictionary<SqlTriggerDef[]>;

    // First pass: collect all raw trigger names per table to detect multi-event groups.
    // A base name is only used for grouping if multiple triggers share it (e.g. trg_multi_insert + trg_multi_update).
    const namesByTable = new Map<string, string[]>();
    for (const row of allTriggers) {
      const key = this.getTableKey(row);
      namesByTable.set(key, [...(namesByTable.get(key) ?? []), row.trigger_name]);
    }

    const triggerMap = new Map<string, SqlTriggerDef>();
    for (const row of allTriggers) {
      const key = this.getTableKey(row);
      const eventLower = row.event.toLowerCase();
      const tableNames = namesByTable.get(key) ?? [];

      // Only strip event suffix when another trigger with the same base exists for this table
      const candidateBase = row.trigger_name.endsWith(`_${eventLower}`)
        ? row.trigger_name.slice(0, -eventLower.length - 1)
        : null;
      const baseName =
        candidateBase && tableNames.some(n => n !== row.trigger_name && n.startsWith(`${candidateBase}_`))
          ? candidateBase
          : row.trigger_name;
      const dedupeKey = `${key}:${baseName}`;

      if (triggerMap.has(dedupeKey)) {
        const existing = triggerMap.get(dedupeKey)!;
        const event = eventLower as SqlTriggerDef['events'][number];
        if (!existing.events.includes(event)) {
          existing.events.push(event);
        }
        continue;
      }

      ret[key] ??= [];
      // Strip BEGIN/END wrapper from MySQL action_statement
      let body = row.body ?? '';
      const beginEndMatch = /^\s*begin\s+([\s\S]*)\s*end\s*$/i.exec(body);
      if (beginEndMatch) {
        body = beginEndMatch[1].trim().replace(/;\s*$/, '');
      }

      const trigger: SqlTriggerDef = {
        name: baseName,
        timing: row.timing.toLowerCase() as SqlTriggerDef['timing'],
        events: [eventLower as SqlTriggerDef['events'][number]],
        forEach: (row.for_each ?? 'row').toLowerCase() as SqlTriggerDef['forEach'],
        body,
      };
      ret[key].push(trigger);
      triggerMap.set(dedupeKey, trigger);
    }

    return ret;
  }

  async getAllForeignKeys(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<Dictionary<ForeignKey>>> {
    const sql = `select k.constraint_name as constraint_name, nullif(k.table_schema, schema()) as schema_name, k.table_name as table_name, k.column_name as column_name, k.referenced_table_name as referenced_table_name, k.referenced_column_name as referenced_column_name, c.update_rule as update_rule, c.delete_rule as delete_rule
        from information_schema.key_column_usage k
        inner join information_schema.referential_constraints c on c.constraint_name = k.constraint_name and c.table_name = k.table_name
        where k.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')})
        and k.table_schema = database() and c.constraint_schema = database() and k.referenced_column_name is not null
        order by constraint_name, k.ordinal_position`;
    const allFks = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const fk of allFks) {
      const key = this.getTableKey(fk);
      ret[key] ??= [];
      ret[key].push(fk);
    }

    Object.keys(ret).forEach(key => {
      const parts = key.split('.');
      /* v8 ignore next */
      const schemaName = parts.length > 1 ? parts[0] : undefined;
      ret[key] = this.mapForeignKeys(ret[key], key, schemaName);
    });

    return ret;
  }

  override alterTable(diff: TableDifference, safe?: boolean): string[] {
    const ret = super.alterTable(diff, safe);
    const prefix = `alter table ${this.quote(diff.toTable.getShortestName())} `;
    const mergeable = (sql: string) => sql.startsWith(prefix) && ret.includes(sql);
    const fks = Object.values(diff.fromTable.getForeignKeys())
      .map(fk => fk.columnNames[0])
      .filter(col => !diff.removedColumns[col]);
    const changed = Object.values(diff.changedIndexes);
    const drops = [...Object.values(diff.removedIndexes), ...changed.map(idx => diff.fromTable.getIndex(idx.keyName)!)]
      .filter(idx => !idx.primary && fks.includes(idx.columnNames[0]))
      .map(idx => this.dropIndex(diff.name, idx))
      .filter(mergeable);
    const creates = [...Object.values(diff.addedIndexes), ...changed]
      .map(idx => this.createIndex(idx, diff.toTable, true))
      .filter(mergeable);

    if (drops.length === 0 || creates.length === 0) {
      return ret;
    }

    // an index backing a foreign key can only be dropped in the same statement that adds its replacement
    const merged = prefix + [...drops, ...creates].map(sql => sql.slice(prefix.length)).join(', ');

    return ret.flatMap(sql => {
      if (sql === creates[0]) {
        return [merged];
      }

      return drops.includes(sql) || creates.includes(sql) ? [] : [sql];
    });
  }

  override getPreAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    // Dropping primary keys requires to unset autoincrement attribute on the particular column first.
    const pk = Object.values(tableDiff.removedIndexes).find(idx => idx.primary);

    if (!pk || safe) {
      return [];
    }

    return pk.columnNames
      .filter(col => tableDiff.fromTable.hasColumn(col))
      .map(col => tableDiff.fromTable.getColumn(col)!)
      .filter(col => col.autoincrement)
      .map(
        col =>
          `alter table \`${tableDiff.name}\` modify \`${col.name}\` ${this.getColumnDeclarationSQL({ ...col, autoincrement: false })}`,
      );
  }

  override getRenameColumnSQL(tableName: string, oldColumnName: string, to: Column): string {
    tableName = this.quote(tableName);
    oldColumnName = this.quote(oldColumnName);
    const columnName = this.quote(to.name);

    return `alter table ${tableName} change ${oldColumnName} ${columnName} ${this.getColumnDeclarationSQL(to)}`;
  }

  override getRenameIndexSQL(tableName: string, index: IndexDef, oldIndexName: string): string[] {
    tableName = this.quote(tableName);
    oldIndexName = this.quote(oldIndexName);
    const keyName = this.quote(index.keyName);

    return [`alter table ${tableName} rename index ${oldIndexName} to ${keyName}`];
  }

  protected override hasInlineColumnComment(): boolean {
    return true;
  }

  override getChangeColumnCommentSQL(tableName: string, to: Column, schemaName?: string): string {
    tableName = this.quote(tableName);
    const columnName = this.quote(to.name);

    return `alter table ${tableName} modify ${columnName} ${this.getColumnDeclarationSQL(to)}`;
  }

  override alterTableColumn(column: Column, table: DatabaseTable, changedProperties: Set<string>): string[] {
    const col = this.createTableColumn(column, table, changedProperties);
    return [`alter table ${table.getQuotedName()} modify ${col}`];
  }

  // MySQL MODIFY/CHANGE resets omitted column attributes to the table default, so collation must
  // be re-emitted on rename and comment-only paths to preserve a non-default column collation.
  private getColumnDeclarationSQL(col: Column): string {
    let ret = col.type;
    ret += col.unsigned ? ' unsigned' : '';
    ret += col.autoincrement ? ' auto_increment' : '';
    ret += col.collation ? ` ${this.getCollateSQL(col.collation)}` : '';
    ret += ' ';
    ret += col.nullable ? 'null' : 'not null';
    ret += col.default ? ' default ' + col.default : '';
    ret += col.comment ? ` comment ${this.platform.quoteValue(col.comment)}` : '';

    return ret;
  }

  async getAllEnumDefinitions(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<Dictionary<string[]>>> {
    const sql = `select column_name as column_name, column_type as column_type, table_name as table_name
      from information_schema.columns
      where data_type = 'enum' and table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and table_schema = database()`;
    const enums = await connection.execute<any[]>(sql, [], 'all', ctx);

    return enums.reduce(
      (o, item) => {
        const key = this.getTableKey(item);
        o[key] ??= {};
        // items can hold commas, doubled quotes and backslash escapes
        o[key][item.column_name] = [...item.column_type.matchAll(/'((?:''|\\.|[^'\\])*)'/g)].map(
          ([, value]: string[]) => this.unescapeDefault(value.replaceAll("''", "'")),
        );
        return o;
      },
      {} as Dictionary<string[]>,
    );
  }

  private async supportsCheckConstraints(connection: AbstractSqlConnection, ctx?: Transaction): Promise<boolean> {
    if (this.#cache.supportsCheckConstraints != null) {
      return this.#cache.supportsCheckConstraints;
    }

    const sql = `select 1 from information_schema.tables where table_name = 'CHECK_CONSTRAINTS' and table_schema = 'information_schema'`;
    const res = await connection.execute(sql, [], 'all', ctx);

    return (this.#cache.supportsCheckConstraints = res.length > 0);
  }

  protected getChecksSQL(tables: Table[]): string {
    return `select cc.constraint_schema as table_schema, tc.table_name as table_name, cc.constraint_name as name, cc.check_clause as expression
      from information_schema.check_constraints cc
      join information_schema.table_constraints tc
        on tc.constraint_schema = cc.constraint_schema
        and tc.constraint_name = cc.constraint_name
        and constraint_type = 'CHECK'
      where tc.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name))}) and tc.constraint_schema = database()
      order by tc.constraint_name`;
  }

  override normalizeDefaultValue(defaultValue: string, length: number): string | number {
    return super.normalizeDefaultValue(defaultValue, length, MySqlSchemaHelper.DEFAULT_VALUES);
  }

  protected wrap(val: string | null | undefined, type: Type<unknown>): string | null | undefined {
    if (typeof val !== 'string' || val.length === 0) {
      return val;
    }

    // text/blob literal defaults come back escaped twice with a charset introducer, e.g. `_utf8mb4\'it\\\'s\'` (JSON is parsed by the comparator)
    const expression = type instanceof JsonType ? null : /^_\w+\\'(.*)\\'$/s.exec(val);

    if (expression) {
      return this.platform.quoteDefaultValue(this.unescapeDefault(expression[1].replace(/\\(.)/gs, '$1')));
    }

    const stringType = type instanceof StringType || type instanceof TextType || type instanceof EnumType;
    return stringType ? this.platform.quoteDefaultValue(val) : val;
  }

  override normalizeExpression(expr: string): string {
    // `\'` and `''` are the same quote inside a literal
    return expr.replace(/\\(.)/gs, (escape, char: string) => (char === "'" ? "''" : escape));
  }

  /** Decodes the backslash escapes of an introspected string literal. */
  override unescapeDefault(val: string): string {
    const sqlEscapes: Dictionary<string> = { 0: '\0', b: '\b', n: '\n', r: '\r', t: '\t', Z: '\x1a' };
    return val.replace(/\\(.)/gs, (_, char: string) => sqlEscapes[char] ?? char);
  }
}
