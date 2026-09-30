import {
  type AbstractSqlConnection,
  type CheckDef,
  type Column,
  type DatabaseSchema,
  type DatabaseTable,
  DateTimeType,
  type Dictionary,
  EnumType,
  type ForeignKey,
  type IndexDef,
  SchemaHelper,
  StringType,
  type Table,
  type TableDifference,
  TextType,
  type Transaction,
  type Type,
  type SqlRoutineDef,
  type SqlTriggerDef,
  Utils,
} from '@mikro-orm/sql';

function stripTypeLength(type: string): string {
  return type.replace(/\(\s*[^)]*\)\s*$/, '').trim();
}

/** Schema introspection helper for Oracle Database. */
export class OracleSchemaHelper extends SchemaHelper {
  static readonly DEFAULT_VALUES: Record<string, string[]> = {
    true: ['1'],
    false: ['0'],
    systimestamp: ['current_timestamp'],
    sysdate: ['current_timestamp'],
  };

  // `stripAutoNotNullFilter` unwraps balanced per-clause parens before calling `.exec`, so we
  // only need to match the bare form here.
  private static readonly AUTO_NOT_NULL_RE = /^"?([^"\s()]+)"?\s+is\s+not\s+null$/i;
  // Greedy `(.+)` so nested CASE expressions inside the predicate don't trip the match on
  // an inner `then <col> end`.
  private static readonly PARTIAL_INDEX_RE = /^\s*\(?\s*case\s+when\s+(.+)\s+then\s+"?([^"\s)]+)"?\s+end\s*\)?\s*$/is;

  override getDatabaseExistsSQL(name: string): string {
    return `select 1 from all_users where username = ${this.platform.quoteValue(name)}`;
  }

  override getSetSchemaSQL(schema: string): string {
    return `alter session set current_schema = ${this.quote(schema)}`;
  }

  override getResetSchemaSQL(defaultSchema: string): string {
    return `alter session set current_schema = ${this.quote(defaultSchema)}`;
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
    const schema = schemaName ?? this.platform.getDefaultSchemaName();
    const rows = await connection.execute<Dictionary[]>(
      `select 1 from all_tables where owner = ${this.platform.quoteValue(schema!)} and table_name = ${this.platform.quoteValue(tableName)}`,
      [],
      'all',
      ctx,
    );
    return rows.length > 0;
  }

  override async getAllTables(
    connection: AbstractSqlConnection,
    schemas?: string[],
    ctx?: Transaction,
  ): Promise<Table[]> {
    if (!schemas || schemas.length === 0) {
      return connection.execute<Table[]>(this.getListTablesSQL(), [], 'all', ctx);
    }

    const conditions = schemas.map(s => `at.owner = ${this.platform.quoteValue(s)}`).join(' or ');
    const sql = `select at.table_name, at.owner as schema_name, atc.comments as table_comment
      from all_tables at
      left join all_tab_comments atc on at.owner = atc.owner and at.table_name = atc.table_name
      where (${conditions})
      order by schema_name, at.table_name`;
    return connection.execute<Table[]>(sql, [], 'all', ctx);
  }

  override getListTablesSQL(schemaName?: string): string {
    /* v8 ignore next: nullish coalescing chain */
    const schema = schemaName ?? this.platform.getDefaultSchemaName() ?? '';

    /* v8 ignore next 7: Oracle always has a default schema from dbName */
    if (!schema) {
      return `select at.table_name, at.owner as schema_name, atc.comments as table_comment
        from all_tables at
        left join all_tab_comments atc on at.owner = atc.owner and at.table_name = atc.table_name
        where ${this.getIgnoredNamespacesConditionSQL('at.owner')}
        order by schema_name, at.table_name`;
    }

    return `select at.table_name, at.owner as schema_name, atc.comments as table_comment
      from all_tables at
      left join all_tab_comments atc on at.owner = atc.owner and at.table_name = atc.table_name
      where at.owner = ${this.platform.quoteValue(schema)}
      order by schema_name, at.table_name`;
  }

  override getListViewsSQL(): string {
    /* v8 ignore next: schema fallback */
    const schema = this.platform.getDefaultSchemaName() ?? '';
    return `select view_name, owner as schema_name, text as view_definition
      from all_views
      where owner = ${this.platform.quoteValue(schema)}
      order by view_name`;
  }

  override async loadViews(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    schemaName?: string,
    ctx?: Transaction,
  ): Promise<void> {
    const views = await connection.execute<{ view_name: string; schema_name: string; view_definition: string }[]>(
      this.getListViewsSQL(),
      [],
      'all',
      ctx,
    );

    for (const view of views) {
      const definition = view.view_definition?.trim();

      /* v8 ignore next 4: empty view definition edge case */
      if (definition) {
        const schemaName = view.schema_name === this.platform.getDefaultSchemaName() ? undefined : view.schema_name;
        schema.addView(view.view_name, schemaName, definition);
      }
    }
  }

  override async getNamespaces(connection: AbstractSqlConnection, ctx?: Transaction): Promise<string[]> {
    const sql = `select username as schema_name from all_users where ${this.getIgnoredNamespacesConditionSQL()} order by username`;
    const res = await connection.execute<{ schema_name: string }[]>(sql, [], 'all', ctx);
    return res.map(row => row.schema_name);
  }

  private getIgnoredNamespacesConditionSQL(column = 'username'): string {
    const ignored = [
      'PDBADMIN',
      'ORDS_METADATA',
      'ORDS_PUBLIC_USER',
      /* v8 ignore next */
      ...(this.platform.getConfig().get('schemaGenerator').ignoreSchema ?? []),
    ]
      .map(s => this.platform.quoteValue(s))
      .join(', ');

    return `${column} not in (${ignored}) and oracle_maintained = 'N'`;
  }

  override getDefaultEmptyString(): string {
    return 'null';
  }

  override normalizeDefaultValue(
    defaultValue: string,
    length: number,
    defaultValues: Dictionary<string[]> = {},
    stripQuotes = false,
  ): string | number {
    if (defaultValue == null) {
      return defaultValue;
    }

    // Trim whitespace that Oracle sometimes adds
    defaultValue = defaultValue.trim();

    let match = /^\((.*)\)$/.exec(defaultValue);

    if (match) {
      defaultValue = match[1];
    }

    match = /^\((.*)\)$/.exec(defaultValue);

    if (match) {
      defaultValue = match[1];
    }

    match = /^'(.*)'$/.exec(defaultValue);

    if (stripQuotes && match) {
      defaultValue = match[1];
    }

    // Normalize current_timestamp variants (Oracle uses CURRENT_TIMESTAMP, SYSTIMESTAMP, etc.)
    const lowerDefault = defaultValue.toLowerCase();
    if (lowerDefault === 'current_timestamp' || lowerDefault.startsWith('current_timestamp(')) {
      // Keep the precision if present
      return defaultValue.toLowerCase();
    }

    return super.normalizeDefaultValue(defaultValue, length, OracleSchemaHelper.DEFAULT_VALUES);
  }

  async getAllColumns(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<Column[]>> {
    const sql = `select
      atc.owner as schema_name,
      atc.table_name as table_name,
      atc.column_name as column_name,
      atc.data_default as column_default,
      acc.comments as column_comment,
      atc.nullable as is_nullable,
      lower(atc.data_type) as data_type,
      case when atc.virtual_column = 'YES' then atc.data_default else null end as generation_expression,
      case when atc.virtual_column = 'YES' then 'NO' else 'YES' end as is_persisted,
      atc.data_precision as numeric_precision,
      atc.data_scale as numeric_scale,
      case when atc.data_type like 'TIMESTAMP%' then atc.data_scale else null end as datetime_precision,
      atc.char_length as character_maximum_length,
      atc.data_length as data_length,
      atc.identity_column as is_identity,
      atc.column_id as ordinal_position,
      atc.collation as collation_name,
      regexp_substr(aic.identity_options, 'START WITH: (-?\\d+)', 1, 1, null, 1) as sequence_start,
      regexp_substr(aic.identity_options, 'INCREMENT BY: (-?\\d+)', 1, 1, null, 1) as sequence_increment
      from all_tab_cols atc
      left join all_col_comments acc on atc.owner = acc.owner and atc.table_name = acc.table_name and atc.column_name = acc.column_name
      left join all_tab_identity_cols aic on atc.owner = aic.owner and atc.table_name = aic.table_name and atc.column_name = aic.column_name
      where atc.hidden_column = 'NO'
      and (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(atc.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and atc.owner = ${this.platform.quoteValue(schema)})`).join(' or ')})
      order by atc.owner, atc.table_name, atc.column_id`;
    const allColumns = await connection.execute<any[]>(sql, [], 'all', ctx);
    const str = (val?: string | number) => (val != null ? '' + val : val);
    const ret = {} as Dictionary;

    for (const col of allColumns) {
      const mappedType = this.platform.getMappedType(col.data_type);
      const defaultValue = str(this.normalizeDefaultValue(col.column_default, col.length, {}));
      const increments = col.is_identity === 'YES' && connection.getPlatform().isNumericColumn(mappedType);
      const key = this.getTableKey(col);
      /* v8 ignore next */
      const generated = col.generation_expression
        ? `${col.generation_expression}${col.is_persisted ? ' persisted' : ''}`
        : undefined;
      let type = col.data_type;

      // Set length based on column type
      if (['varchar', 'varchar2', 'char'].includes(col.data_type)) {
        col.length = col.character_maximum_length;
      } else if (col.data_type === 'raw') {
        // RAW columns use data_length for their size (e.g., raw(16) for UUIDs)
        col.length = col.data_length;
      }

      if (mappedType instanceof DateTimeType) {
        col.length = col.datetime_precision;
      }

      /* v8 ignore next 2: length formatting branch */
      if (col.length != null && !type.endsWith(`(${col.length})`) && !['text', 'date'].includes(type)) {
        type += `(${col.length === -1 ? 'max' : col.length})`;
      }

      // Oracle uses 'number' for numeric types (not 'numeric')
      if (type === 'number' && col.numeric_precision != null && col.numeric_scale != null) {
        type += `(${col.numeric_precision}, ${col.numeric_scale})`;
      }

      if (type === 'float' && col.numeric_precision != null) {
        type += `(${col.numeric_precision})`;
      }

      ret[key] ??= [];
      ret[key].push({
        name: col.column_name,
        type: this.platform.isNumericColumn(mappedType)
          ? col.data_type.replace(/ unsigned$/, '').replace(/\(\d+\)$/, '')
          : type,
        mappedType,
        unsigned: col.data_type.endsWith(' unsigned'),
        length: col.length,
        default: increments ? undefined : this.wrap(defaultValue, mappedType),
        nullable: col.is_nullable === 'Y',
        autoincrement: increments,
        sequence: increments ? this.getIntrospectedSequence(col.sequence_start, col.sequence_increment) : undefined,
        precision: col.numeric_precision,
        scale: col.numeric_scale,
        comment: col.column_comment,
        // `USING_NLS_COMP` is the Oracle sentinel for "inherit from the session NLS settings", so
        // a column without an explicit `COLLATE` clause introspects as `USING_NLS_COMP` rather
        // than NULL. Treat it as "no explicit collation" so the comparator doesn't flag every
        // string column as changed when the database default is something else (e.g. `BINARY`).
        collation: col.collation_name && col.collation_name !== 'USING_NLS_COMP' ? col.collation_name : undefined,
        generated,
      });
    }

    return ret;
  }

  async getAllIndexes(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<IndexDef[]>> {
    // Query indexes and join with constraints to identify which indexes back PRIMARY KEY or UNIQUE constraints
    // Also join with all_ind_expressions to get function-based index expressions
    const sql = `select ind.table_owner as schema_name, ind.table_name, ind.index_name, aic.column_name,
      case ind.uniqueness when 'UNIQUE' then 'YES' else 'NO' end as is_unique,
      case when con.constraint_type = 'P' then 'YES' else 'NO' end as is_primary_key,
      con.constraint_type,
      con.constraint_name,
      aie.column_expression as expression
      from all_indexes ind
      join all_ind_columns aic on ind.owner = aic.index_owner and ind.index_name = aic.index_name
      left join all_constraints con on con.owner = ind.table_owner and con.index_name = ind.index_name and con.constraint_type in ('P', 'U')
      left join all_ind_expressions aie on ind.owner = aie.index_owner and ind.index_name = aie.index_name and aic.column_position = aie.column_position
      where (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(ind.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and ind.table_owner = ${this.platform.quoteValue(schema)})`).join(' or ')})
      order by ind.table_name, ind.index_name, aic.column_position`;
    const allIndexes = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const index of allIndexes) {
      const key = this.getTableKey(index);
      // If this index backs a PRIMARY KEY or UNIQUE constraint, mark it appropriately
      const isPrimary = index.constraint_type === 'P';
      const isUniqueConstraint = index.constraint_type === 'U';
      const isConstraintIndex = isPrimary || isUniqueConstraint;

      const partialMatch =
        typeof index.expression === 'string' ? OracleSchemaHelper.PARTIAL_INDEX_RE.exec(index.expression) : null;

      const indexDef: IndexDef = {
        columnNames: [partialMatch ? partialMatch[2] : index.column_name],
        keyName: index.index_name,
        unique: index.is_unique === 'YES',
        primary: isPrimary,
        constraint: isConstraintIndex || index.is_unique === 'YES',
      };

      /* v8 ignore start: function-based (non-partial) index branches */
      if (partialMatch) {
        indexDef.where = partialMatch[1].trim();
      } else if (index.expression) {
        indexDef.expression = index.expression;
      } else if (index.column_name?.match(/[(): ,"'`]/)) {
        indexDef.expression = this.getCreateIndexSQL(index.table_name, indexDef, true);
      }
      /* v8 ignore stop */

      ret[key] ??= [];
      ret[key].push(indexDef);
    }

    for (const key of Object.keys(ret)) {
      ret[key] = await this.mapIndexes(ret[key]);

      for (const idx of ret[key]) {
        if (idx.where) {
          const stripped = this.stripAutoNotNullFilter(idx.where, idx.columnNames, OracleSchemaHelper.AUTO_NOT_NULL_RE);
          if (stripped === '') {
            delete idx.where;
          } else {
            idx.where = stripped;
          }
        }
      }
    }

    return ret;
  }

  override mapForeignKeys(fks: any[], tableName: string, schemaName?: string): Dictionary {
    const ret = super.mapForeignKeys(fks, tableName, schemaName);

    for (const fk of Utils.values(ret)) {
      fk.columnNames = Utils.unique(fk.columnNames);
      fk.referencedColumnNames = Utils.unique(fk.referencedColumnNames);
    }

    return ret;
  }

  override createForeignKey(table: DatabaseTable, foreignKey: ForeignKey, alterTable = true, inline = false): string {
    // Oracle supports ON DELETE CASCADE and ON DELETE SET NULL, but not ON UPDATE
    const supportedDeleteRules = ['cascade', 'set null'];
    return super.createForeignKey(
      table,
      {
        ...foreignKey,
        updateRule: undefined,
        deleteRule: supportedDeleteRules.includes(foreignKey.deleteRule ?? '') ? foreignKey.deleteRule : undefined,
      },
      alterTable,
      inline,
    );
  }

  async getAllForeignKeys(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<Dictionary<ForeignKey>>> {
    const sql = `select fk_cons.constraint_name, fk_cons.table_name, fk_cons.owner as schema_name, fk_cols.column_name,
      fk_cons.r_owner as referenced_schema_name,
      pk_cols.column_name as referenced_column_name,
      pk_cons.table_name as referenced_table_name,
      'NO ACTION' as update_rule,
      fk_cons.delete_rule
      from all_constraints fk_cons
      join all_cons_columns fk_cols on fk_cons.owner = fk_cols.owner and fk_cons.constraint_name = fk_cols.constraint_name
      join all_constraints pk_cons on fk_cons.r_owner = pk_cons.owner and fk_cons.r_constraint_name = pk_cons.constraint_name
      join all_cons_columns pk_cols on pk_cons.owner = pk_cols.owner and pk_cons.constraint_name = pk_cols.constraint_name and fk_cols.position = pk_cols.position
      where fk_cons.constraint_type = 'R'
      and (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(fk_cons.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and fk_cons.owner = ${this.platform.quoteValue(schema)})`).join(' or ')})
      order by fk_cons.owner, fk_cons.table_name, fk_cons.constraint_name, pk_cols.position`;
    const allFks = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const fk of allFks) {
      const key = this.getTableKey(fk);
      ret[key] ??= [];
      ret[key].push(fk);
    }

    Object.keys(ret).forEach(key => {
      const [schemaName, tableName] = key.split('.');
      ret[key] = this.mapForeignKeys(ret[key], tableName, schemaName);
    });

    return ret;
  }

  private getEnumDefinitions(checks: CheckDef[]): Dictionary<string[]> {
    return checks.reduce(
      (o, item, index) => {
        // check constraints are defined as
        // `([type]='owner' OR [type]='manager' OR [type]='employee')`
        const m1 = item.definition?.match(/^check \((.*)\)/);
        let items = m1?.[1].split(' OR ');

        /* v8 ignore next */
        const hasItems = (items?.length ?? 0) > 0;

        /* v8 ignore next: enum parsing branch */
        if (item.columnName && hasItems) {
          items = items!
            .map(val => /^\(?'(.*)'/.exec(val.trim().replace(`"${item.columnName}"=`, ''))?.[1])
            .filter(Boolean) as string[];

          if (items.length > 0) {
            o[item.columnName] = items;
          }
        }

        return o;
      },
      {} as Dictionary<string[]>,
    );
  }

  private getChecksSQL(tablesBySchemas: Map<string | undefined, Table[]>): string {
    // Filter out NOT NULL constraints using search_condition_vc (Oracle 12c+)
    // NOT NULL constraints have expressions like '"column_name" IS NOT NULL'
    return `select con.constraint_name as name,
      con.owner schema_name,
      con.table_name table_name,
     (select case when count(acc.column_name) = 1 then min(acc.column_name) else null end
      from all_cons_columns acc
      where
        acc.owner = con.owner
        and acc.constraint_name = con.constraint_name
        and acc.table_name = con.table_name
     ) as column_name,
      con.search_condition_vc expression
      from all_constraints con
      where con.constraint_type = 'C'
      and con.search_condition_vc not like '%IS NOT NULL'
      and (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(con.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and con.owner = ${this.platform.quoteValue(schema)})`).join(' or ')})
      order by con.constraint_name`;
  }

  async getAllChecks(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<CheckDef[]>> {
    const sql = this.getChecksSQL(tablesBySchemas);
    const allChecks = await connection.execute<
      { name: string; column_name: string; schema_name: string; table_name: string; expression: string }[]
    >(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const check of allChecks) {
      const key = this.getTableKey(check);
      ret[key] ??= [];
      const expression = check.expression.replace(/^\((.*)\)$/, '$1');
      ret[key].push({
        name: check.name,
        columnName: check.column_name,
        definition: `check (${expression})`,
        expression,
      });
    }

    return ret;
  }

  async getDatabaseCollation(connection: AbstractSqlConnection, ctx?: Transaction): Promise<string | undefined> {
    const [row] = await connection.execute<{ collation: string }[]>(
      `select property_value as collation from database_properties where property_name = 'DEFAULT_COLLATION'`,
      [],
      'all',
      ctx,
    );
    return row?.collation;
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

    const tablesBySchema = this.getTablesGroupedBySchemas(tables);
    const columns = await this.getAllColumns(connection, tablesBySchema, ctx);
    const indexes = await this.getAllIndexes(connection, tablesBySchema, ctx);
    const checks = await this.getAllChecks(connection, tablesBySchema, ctx);
    const fks = await this.getAllForeignKeys(connection, tablesBySchema, ctx);
    const triggers = await this.getAllTriggers(connection, tablesBySchema, ctx);
    const dbCollation = await this.getDatabaseCollation(connection, ctx);

    for (const t of tables) {
      const key = this.getTableKey(t);
      const table = schema.addTable(t.table_name, t.schema_name, t.table_comment);
      table.collation = dbCollation;
      const pks = await this.getPrimaryKeys(connection, indexes[key], table.name, table.schema);
      const enums = this.getEnumDefinitions(checks[key] ?? []);
      table.init(columns[key], indexes[key], checks[key], pks, fks[key], enums);

      if (triggers[key]) {
        table.setTriggers(triggers[key]);
      }
    }
  }

  async getAllTriggers(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<SqlTriggerDef[]>> {
    // `trigger_body` is a LONG column, which node-oracledb fetches as a string
    const sql = `select trigger_name, table_owner as schema_name, table_name, trigger_type, triggering_event, when_clause, trigger_body
      from all_triggers
      where base_object_type = 'TABLE'
      and (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(', ')}) and table_owner = ${this.platform.quoteValue(schema)})`).join(' or ')})
      order by table_owner, table_name, trigger_name`;
    const allTriggers = await connection.execute<
      {
        trigger_name: string;
        schema_name: string;
        table_name: string;
        trigger_type: string;
        triggering_event: string;
        when_clause: string | null;
        trigger_body: string;
      }[]
    >(sql, [], 'all', ctx);
    const ret = {} as Dictionary<SqlTriggerDef[]>;

    for (const row of allTriggers) {
      const key = this.getTableKey(row);
      ret[key] ??= [];
      ret[key].push({
        name: row.trigger_name,
        // e.g. `BEFORE EACH ROW`, `AFTER STATEMENT`
        timing: row.trigger_type.replace(/\s+(each row|statement)$/i, '').toLowerCase() as SqlTriggerDef['timing'],
        events: row.triggering_event.toLowerCase().split(/\s+or\s+/) as SqlTriggerDef['events'],
        forEach: /\beach row$/i.test(row.trigger_type) ? 'row' : 'statement',
        body: this.stripRoutineBody(row.trigger_body),
        when: row.when_clause?.trim() || undefined,
      });
    }

    return ret;
  }

  override getPreAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    const ret: string[] = [];
    const indexes = tableDiff.fromTable.getIndexes();
    const parts = tableDiff.name.split('.');
    const tableName = parts.pop()!;
    const schemaName = parts.pop();
    const name =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;

    // indexes need to be first dropped to be able to change a column type
    const changedTypes = Object.values(tableDiff.changedColumns).filter(col => col.changedProperties.has('type'));

    for (const index of indexes) {
      // the index backing the primary key can't be dropped, the key constraint stays in place
      if (!index.primary && changedTypes.some(col => index.columnNames.includes(col.column.name))) {
        ret.push(this.getDropIndexSQL(name, index));
        this.skipDroppedIndex(tableDiff, index);
      }
    }

    return ret;
  }

  override getPostAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    const ret: string[] = [];
    const indexes = tableDiff.fromTable.getIndexes();
    const parts = tableDiff.name.split('.');
    const tableName = parts.pop()!;
    const schemaName = parts.pop();
    const name =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;

    // indexes need to be first dropped to be able to change a column type
    const changedTypes = Object.values(tableDiff.changedColumns).filter(col => col.changedProperties.has('type'));

    for (const index of indexes) {
      if (
        !index.primary &&
        this.isIndexKept(tableDiff, index) &&
        changedTypes.some(col => index.columnNames.includes(col.column.name))
      ) {
        this.append(ret, this.getCreateIndexSQL(name, index));
      }
    }

    return ret;
  }

  override getCreateNamespaceSQL(name: string): string {
    const rawPassword = this.platform.getConfig().get('password');
    /* v8 ignore start: password type and tableSpace fallback */
    const password = typeof rawPassword === 'string' ? rawPassword : 'Schema_' + Math.random().toString(36).slice(2);
    const tableSpace = this.platform.getConfig().get('schemaGenerator').tableSpace ?? 'users';
    /* v8 ignore stop */
    return [
      `create user ${this.quote(name)}`,
      `identified by ${this.quote(password)}`,
      `default tablespace ${this.quote(tableSpace)}`,
      `quota unlimited on ${this.quote(tableSpace)}`,
    ].join(' ');
  }

  override getDropNamespaceSQL(name: string): string {
    return `drop user ${this.quote(name)} cascade`;
  }

  override getDropIndexSQL(tableName: string, index: IndexDef): string {
    return `drop index ${this.quote(index.keyName)}`;
  }

  override dropIndex(table: string, index: IndexDef, oldIndexName = index.keyName): string {
    // the primary key constraint name is system generated unless named explicitly
    if (index.primary) {
      return `alter table ${this.quote(table)} drop primary key`;
    }

    return `drop index ${this.quote(oldIndexName)}`;
  }

  override getManagementDbName(): string {
    /* v8 ignore next: managementDbName fallback */
    return this.platform.getConfig().get('schemaGenerator', {} as Dictionary).managementDbName ?? 'system';
  }

  override getDatabaseNotExistsError(dbName: string): string {
    return 'ORA-01918';
  }

  override getCreateDatabaseSQL(name: string): string {
    return `create user ${this.quote(name)}`;
  }

  override getDropDatabaseSQL(name: string): string {
    return `drop user ${this.quote(name)} cascade`;
  }

  override getDropColumnsSQL(tableName: string, columns: Column[], schemaName?: string): string {
    /* v8 ignore next 3: schema prefix branch */
    const tableNameRaw = this.quote(
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName,
    );
    const drops: string[] = [];

    for (const column of columns) {
      drops.push(this.quote(column.name));
    }

    return `alter table ${tableNameRaw} drop (${drops.join(', ')})`;
  }

  override getRenameColumnSQL(tableName: string, oldColumnName: string, to: Column, schemaName?: string): string {
    /* v8 ignore next 2: schema prefix branch */
    const tableNameRaw =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;

    return `alter table ${this.quote(tableNameRaw)} rename column ${this.quote(oldColumnName)} to ${this.quote(to.name)}`;
  }

  override createTableColumn(
    column: Column,
    table: DatabaseTable,
    changedProperties?: Set<string>,
  ): string | undefined {
    const compositePK = table.getPrimaryKey()?.composite;
    const primaryKey = !changedProperties && !this.hasNonDefaultPrimaryKeyName(table);
    /* v8 ignore next: generated column branch */
    const columnType = column.generated ? `as ${column.generated}` : column.type;
    const col = [this.quote(column.name), columnType];

    Utils.runIfNotEmpty(() => col.push(this.getCollateSQL(column.collation!)), column.collation);
    const sequenceOptions = this.getSequenceOptionsSQL(column);
    Utils.runIfNotEmpty(
      () => col.push(`generated by default as identity${sequenceOptions ? ` (${sequenceOptions})` : ''}`),
      column.autoincrement,
    );
    /* v8 ignore next 3: default value branch */
    const useDefault = changedProperties
      ? false
      : column.default != null && column.default !== 'null' && !column.autoincrement;
    // const defaultName = this.platform.getConfig().getNamingStrategy().indexName(table.name, [column.name], 'default');
    Utils.runIfNotEmpty(() => col.push(`default ${column.default}`), useDefault);
    /* v8 ignore next 2: nullable/not-null branches */
    Utils.runIfNotEmpty(() => col.push('null'), column.nullable);
    Utils.runIfNotEmpty(() => col.push('not null'), !column.nullable && !column.generated);

    /* v8 ignore next 6: autoincrement PK branch depends on column diff state */
    if (
      column.autoincrement &&
      !column.generated &&
      !compositePK &&
      (!changedProperties || changedProperties.has('autoincrement') || changedProperties.has('type'))
    ) {
      Utils.runIfNotEmpty(() => col.push('primary key'), primaryKey && column.primary);
    }

    return col.join(' ');
  }

  override alterTableColumn(column: Column, table: DatabaseTable, changedProperties: Set<string>): string[] {
    const parts: string[] = [];
    const quotedTableName = table.getQuotedName();
    const isLob = (type?: string) => /^(n?clob|blob)\b/i.test(type ?? '');

    // MODIFY can't change a column to or from a LOB type, so the column is replaced by a new one
    if (changedProperties.has('type') && isLob(column.type) !== isLob(table.getColumn(column.name)?.type)) {
      const name = this.quote(column.name);
      const tmpName = this.quote(`${column.name}__tmp`);
      const colParts = [tmpName, column.type];
      Utils.runIfNotEmpty(() => colParts.push(this.getCollateSQL(column.collation!)), column.collation);
      parts.push(`alter table ${quotedTableName} add ${colParts.join(' ')}`);
      parts.push(`update ${quotedTableName} set ${tmpName} = ${name}`);
      parts.push(`alter table ${quotedTableName} drop column ${name}`);
      parts.push(`alter table ${quotedTableName} rename column ${tmpName} to ${name}`);

      const constraints: string[] = [];
      const hasDefault = column.default != null && column.default !== 'null';
      Utils.runIfNotEmpty(() => constraints.push(`default ${column.default}`), hasDefault);
      Utils.runIfNotEmpty(() => constraints.push('not null'), !column.nullable);
      Utils.runIfNotEmpty(
        () => parts.push(`alter table ${quotedTableName} modify ${name} ${constraints.join(' ')}`),
        constraints.length > 0,
      );
      Utils.runIfNotEmpty(() => {
        const comment = this.platform.quoteValue(this.processComment(column.comment!));
        parts.push(`comment on column ${quotedTableName}.${name} is ${comment}`);
      }, column.comment);

      return parts;
    }

    // Oracle uses MODIFY for column changes, and always requires the column type
    if (
      changedProperties.has('type') ||
      changedProperties.has('nullable') ||
      changedProperties.has('default') ||
      changedProperties.has('collation')
    ) {
      const colParts = [this.quote(column.name), column.type];

      // Oracle's MODIFY restates the column type, so re-emit COLLATE whenever the column has
      // one — even if the trigger was a nullable/default change — so we can't accidentally
      // drop the column collation by omitting it from the new type spec.
      Utils.runIfNotEmpty(() => colParts.push(this.getCollateSQL(column.collation!)), column.collation);

      if (changedProperties.has('default')) {
        if (column.default != null && column.default !== 'null') {
          colParts.push(`default ${column.default}`);
        } else {
          colParts.push('default null');
        }
      }

      if (changedProperties.has('nullable')) {
        colParts.push(column.nullable ? 'null' : 'not null');
      }

      parts.push(`alter table ${quotedTableName} modify ${colParts.join(' ')}`);
    }

    return parts;
  }

  override getCreateIndexSQL(tableName: string, index: IndexDef, partialExpression = false): string {
    if (index.expression && !partialExpression) {
      return index.expression;
    }

    const keyName = this.quote(index.keyName);
    /* v8 ignore next: deferred index branch */
    const defer = index.deferMode ? ` deferrable initially ${index.deferMode}` : '';
    const sql = `create ${index.unique ? 'unique ' : ''}index ${keyName} on ${this.quote(tableName)} `;

    if (index.expression && partialExpression) {
      return `${sql}(${index.expression})${defer}`;
    }

    return super.getCreateIndexSQL(tableName, index);
  }

  protected override getIndexColumns(index: IndexDef): string {
    if (index.where) {
      return this.emulatePartialIndexColumns(index);
    }

    return super.getIndexColumns(index);
  }

  /** Oracle has no native WHERE clause for indexes; the predicate is folded into CASE-WHEN columns. */
  protected override getIndexWhereClause(_index: IndexDef): string {
    return '';
  }

  override createIndex(index: IndexDef, table: DatabaseTable, createPrimary = false): string {
    if (index.primary) {
      return createPrimary ? super.createIndex(index, table, true) : '';
    }

    if (index.expression) {
      return index.expression;
    }

    // oracle creates an implicit index for unique constraints, so skip creating
    // a non-unique index when a unique index on the same columns already exists
    if (!index.unique) {
      const cols = index.columnNames.join(',');
      const hasUniqueIndex = table
        .getIndexes()
        .some(i => i.unique && i.keyName !== index.keyName && i.columnNames.join(',') === cols);

      if (hasUniqueIndex) {
        return '';
      }
    }

    const quotedTableName = table.getQuotedName();

    if (index.unique) {
      const nullableCols = index.columnNames.filter(column => table.getColumn(column)?.nullable);
      const autoNotNull = nullableCols.length
        ? nullableCols.map(c => `${this.quote(c)} is not null`).join(' and ')
        : '';

      if (index.where) {
        // Wrap the user predicate in parens before ANDing the auto-NOT-NULL guard — otherwise a
        // disjunctive `a = 1 or b = 2` would rebind as `a = 1 or (b = 2 and <col> is not null)`.
        const predicate = autoNotNull ? `(${index.where}) and ${autoNotNull}` : index.where;
        return `create unique index ${this.quote(index.keyName)} on ${quotedTableName} (${index.columnNames
          .map(c => `case when ${predicate} then ${this.quote(c)} end`)
          .join(', ')})`;
      }

      return `create unique index ${this.quote(index.keyName)} on ${quotedTableName} (${index.columnNames
        .map(c => {
          if (table.getColumn(c)?.nullable) {
            return `case when ${autoNotNull} then ${this.quote(c)} end`;
          }

          return this.quote(c);
        })
        .join(', ')})`;
    }

    return super.createIndex(index, table);
  }

  override dropForeignKey(tableName: string, constraintName: string): string {
    return `alter table ${this.quote(tableName)} drop constraint ${this.quote(constraintName)}`;
  }

  override dropViewIfExists(name: string, schema?: string): string {
    return `drop view if exists ${this.quoteTableName(name, schema)} cascade constraints`;
  }

  override dropTableIfExists(name: string, schema?: string): string {
    return `drop table if exists ${this.quoteTableName(name, schema)} cascade constraint`;
  }

  /** Oracle supports multiple events and both row and statement level in one trigger, but `instead of` works only on views and there is no `truncate` DML event. */
  override createTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    if (trigger.expression) {
      return trigger.expression;
    }

    if (trigger.timing === 'instead of') {
      throw new Error(
        `Oracle supports INSTEAD OF triggers only on views. Use BEFORE or AFTER for trigger "${trigger.name}".`,
      );
    }

    if (trigger.events.includes('truncate')) {
      throw new Error(
        `Oracle does not support TRUNCATE triggers. Remove the TRUNCATE event from trigger "${trigger.name}".`,
      );
    }

    if (trigger.when && trigger.forEach === 'statement') {
      throw new Error(`Oracle supports WHEN conditions only on row-level triggers (trigger "${trigger.name}").`);
    }

    const timing = trigger.timing.toUpperCase();
    const events = trigger.events.map(e => e.toUpperCase()).join(' OR ');
    const forEach = trigger.forEach === 'statement' ? '' : ' for each row';
    const when = trigger.when ? ` when (${trigger.when})` : '';
    return `create or replace trigger ${this.getTriggerName(table, trigger)} ${timing} ${events} on ${table.getQuotedName()}${forEach}${when} begin ${this.normalizeTriggerBody(trigger.body)} end;`;
  }

  /** Uses `IF EXISTS` (Oracle 23c+), same as the other drop statements. */
  override dropTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    return `drop trigger if exists ${this.getTriggerName(table, trigger)}`;
  }

  override triggerRowReference(row: 'new' | 'old', column: string): string {
    return `:${row}.${this.quote(column)}`;
  }

  private getTriggerName(table: DatabaseTable, trigger: SqlTriggerDef): string {
    const schema = table.schema === this.platform.getDefaultSchemaName() ? undefined : table.schema;
    return this.quote(schema, trigger.name);
  }

  override getAddColumnsSQL(table: DatabaseTable, columns: Column[]): string[] {
    const adds = columns
      .map(column => {
        return this.createTableColumn(column, table)!;
      })
      .join(', ');

    // Oracle requires parentheses when adding multiple columns
    const wrap = columns.length > 1 ? `(${adds})` : adds;

    return [`alter table ${table.getQuotedName()} add ${wrap}`];
  }

  override appendComments(table: DatabaseTable): string[] {
    const sql: string[] = [];

    if (table.comment) {
      const comment = this.platform.quoteValue(this.processComment(table.comment));
      sql.push(`comment on table ${table.getQuotedName()} is ${comment}`);
    }

    for (const column of table.getColumns()) {
      if (column.comment) {
        const comment = this.platform.quoteValue(this.processComment(column.comment));
        sql.push(`comment on column ${table.getQuotedName()}.${this.quote(column.name)} is ${comment}`);
      }
    }

    return sql;
  }

  override inferLengthFromColumnType(type: string): number | undefined {
    const match = /^(\w+)\s*\(\s*(-?\d+|max)\s*\)/.exec(type);

    if (!match) {
      return;
    }

    if (match[2] === 'max') {
      return -1;
    }

    return +match[2];
  }

  /* v8 ignore next 4: wrap is called by schema comparator internals */
  protected wrap(val: string | undefined, type: Type<unknown>): string | undefined {
    const stringType = type instanceof StringType || type instanceof TextType || type instanceof EnumType;
    return typeof val === 'string' && val.length > 0 && stringType ? this.platform.quoteValue(val) : val;
  }

  /** Oracle identifiers are upper-cased before quoting to match `USER_PROCEDURES` introspection. Cross-schema qualifier mirrors `OracleConnection.callRoutine`. */
  private qualifiedOracleRoutineName(routine: SqlRoutineDef): string {
    const name = this.quote(routine.name.toUpperCase());
    const defaultSchema = this.platform.getDefaultSchemaName();

    if (routine.schema && routine.schema !== defaultSchema) {
      return `${this.quote(routine.schema.toUpperCase())}.${name}`;
    }

    return name;
  }

  override createRoutine(routine: SqlRoutineDef): string {
    if (routine.expression) {
      return routine.expression;
    }

    const name = this.qualifiedOracleRoutineName(routine);
    const params = routine.params
      .map(p => {
        const dir = p.direction === 'in' ? 'IN' : p.direction === 'out' ? 'OUT' : 'IN OUT';
        // PL/SQL formal params require unconstrained types — `VARCHAR2`, not `VARCHAR2(255)`.
        return `${this.quote(p.name.toUpperCase())} ${dir} ${stripTypeLength(p.type)}`;
      })
      .join(', ');
    const argsClause = routine.params.length ? `(${params})` : '';
    const body = this.wrapRoutineBody(routine.body ?? '');

    if (routine.type === 'procedure') {
      return `create or replace procedure ${name}${argsClause} as ${body};`;
    }

    const returnType = stripTypeLength(routine.returns?.type ?? 'VARCHAR2');
    return `create or replace function ${name}${argsClause} return ${returnType} as ${body};`;
  }

  /** Uses `IF EXISTS` (Oracle 23c+); older versions can extend this helper. */
  override dropRoutine(routine: SqlRoutineDef): string {
    const kind = routine.type === 'procedure' ? 'procedure' : 'function';
    return `drop ${kind} if exists ${this.qualifiedOracleRoutineName(routine)}`;
  }

  override async getAllRoutines(connection: AbstractSqlConnection): Promise<SqlRoutineDef[]> {
    const sql = `
      select
        p.OBJECT_NAME as name,
        p.OBJECT_TYPE as kind,
        (
          select listagg(s.TEXT, '') within group (order by s.LINE)
          from USER_SOURCE s
          where s.NAME = p.OBJECT_NAME and s.TYPE = p.OBJECT_TYPE
        ) as source
      from USER_PROCEDURES p
      where p.OBJECT_TYPE in ('PROCEDURE', 'FUNCTION')
        and p.PROCEDURE_NAME is null
      order by p.OBJECT_NAME
    `;

    const [rows, paramsAndReturns] = await Promise.all([
      connection.execute<{ name: string; kind: 'PROCEDURE' | 'FUNCTION'; source: string }[]>(sql),
      this.getAllRoutineParams(connection),
    ]);
    const { params, returns } = paramsAndReturns;

    // Surface the connected user as the schema so the comparator's routineKey matches the
    // metadata side (which fills `schema` from `getDefaultSchemaName()` when not declared).
    const schemaName = this.platform.getDefaultSchemaName();

    return rows.map(row => ({
      name: row.name,
      schema: schemaName,
      type: row.kind.toLowerCase() as 'procedure' | 'function',
      body: this.unwrapPlSqlBody(row.source ?? ''),
      params: params.get(row.name) ?? [],
      returns: row.kind === 'FUNCTION' ? (returns.get(row.name) ?? { type: 'VARCHAR2', nullable: true }) : undefined,
    }));
  }

  private async getAllRoutineParams(connection: AbstractSqlConnection): Promise<{
    params: Map<string, SqlRoutineDef['params']>;
    returns: Map<string, NonNullable<SqlRoutineDef['returns']>>;
  }> {
    // POSITION = 0 / ARGUMENT_NAME = NULL is the function return type; `PACKAGE_NAME is null`
    // restricts to standalone routines so packaged ones don't leak through name collisions.
    const sql = `
      select
        OBJECT_NAME as routine_name,
        ARGUMENT_NAME as param_name,
        DATA_TYPE as type,
        IN_OUT as direction,
        POSITION as position
      from USER_ARGUMENTS
      where PACKAGE_NAME is null
      order by OBJECT_NAME, POSITION
    `;
    const rows = await connection.execute<
      {
        routine_name: string;
        param_name: string | null;
        type: string;
        direction: 'IN' | 'OUT' | 'IN/OUT';
        position: number;
      }[]
    >(sql);

    const params = new Map<string, SqlRoutineDef['params']>();
    const returns = new Map<string, NonNullable<SqlRoutineDef['returns']>>();
    for (const row of rows) {
      if (row.position === 0 && row.param_name == null) {
        returns.set(row.routine_name, { type: row.type, nullable: true });
        continue;
      }

      if (!params.has(row.routine_name)) {
        params.set(row.routine_name, []);
      }
      const direction = row.direction === 'IN/OUT' ? 'inout' : row.direction === 'OUT' ? 'out' : 'in';
      params.get(row.routine_name)!.push({
        name: row.param_name!,
        type: row.type,
        direction,
      });
    }

    return { params, returns };
  }

  private unwrapPlSqlBody(source: string): string {
    const match = /\b(?:as|is)\s+(?:begin\s+)?([\s\S]*?)\s*end\s*;?\s*$/i.exec(source.trim());
    return match ? match[1].trim() : source.trim();
  }
}
