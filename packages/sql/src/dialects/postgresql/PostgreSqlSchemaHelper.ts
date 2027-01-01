import {
  DecimalType,
  DeferMode,
  type Dictionary,
  DoubleType,
  type EntityProperty,
  EnumType,
  FloatType,
  type IndexColumnOptions,
  type Transaction,
  Type,
  Utils,
} from '@mikro-orm/core';
import { SchemaHelper, stripStatementNewlines } from '../../schema/SchemaHelper.js';
import type { AbstractSqlConnection } from '../../AbstractSqlConnection.js';
import type {
  CheckDef,
  Column,
  ForeignKey,
  IndexDef,
  Table,
  TableDifference,
  TablePartitioning,
  SqlPolicyDef,
  SqlTriggerDef,
  SqlRoutineDef,
} from '../../typings.js';
import type { DatabaseSchema } from '../../schema/DatabaseSchema.js';
import type { DatabaseTable } from '../../schema/DatabaseTable.js';
import { normalizePartitionBound, normalizePartitionDefinition } from '../../schema/partitioning.js';

/** PostGIS system views that should be automatically ignored */
const POSTGIS_VIEWS = ['geography_columns', 'geometry_columns'];

/** Dollar-quote delimiter, e.g. `$$` or `$body$`, captured so `split` keeps it. */
const DOLLAR_QUOTE_TAG = /(\$(?:[A-Za-z_]\w*)?\$)/;

/** pg-added `(<operand>)::type` cast in a check body, including multi word types like `double precision`. */
const CHECK_CAST_RE = /\(([^()]*)\)::\w+(?: precision| varying| with(?:out)? time zone)?(?:\[\])?/g;

/** String literal, captured so `split` keeps it, with the `::type` cast PostgreSQL prints after it. */
const LITERAL_WITH_CAST_RE =
  /('(?:[^']|'')*')(?:::[\w.]+(?: varying| precision)?(?:\([\d, ]+\))?(?: with(?:out)? time zone)?(?:\[\])?)?/i;

/**
 * PostgreSQL prints `interval '1 minute'` back as `'00:01:00'`, so the literal is reformatted the same way.
 * Only non-negative `<n> <unit>` lists are handled, anything else has to be written the way PostgreSQL prints it.
 */
function normalizeIntervalLiteral(literal: string): string | undefined {
  // `[field, factor]` into the months, days and microseconds triple PostgreSQL stores an interval as
  const units: Dictionary<[number, number]> = {
    year: [0, 12],
    yr: [0, 12],
    y: [0, 12],
    month: [0, 1],
    mon: [0, 1],
    week: [1, 7],
    w: [1, 7],
    day: [1, 1],
    d: [1, 1],
    hour: [2, 3_600_000_000],
    hr: [2, 3_600_000_000],
    h: [2, 3_600_000_000],
    minute: [2, 60_000_000],
    min: [2, 60_000_000],
    m: [2, 60_000_000],
    second: [2, 1_000_000],
    sec: [2, 1_000_000],
    s: [2, 1_000_000],
    millisecond: [2, 1_000],
    msec: [2, 1_000],
    ms: [2, 1_000],
    microsecond: [2, 1],
    usec: [2, 1],
    us: [2, 1],
  };
  const parts = [0, 0, 0];
  // longer spellings first, so `ms`/`msec` are not read as `m` + plural `s`
  const unitRe =
    /(\d+(?:\.\d+)?) *(milliseconds?|microseconds?|msecs?|usecs?|years?|months?|mons?|weeks?|days?|hours?|minutes?|seconds?|yrs?|hrs?|mins?|secs?|ms|us|[ywdhms])\b/g;
  const rest = literal.toLowerCase().replace(unitRe, (_, qty: string, unit: string) => {
    const [field, factor] = units[unit] ?? units[unit.slice(0, -1)];
    parts[field] += +qty * factor;
    return '';
  });

  if (rest.trim() || !Number.isInteger(parts[0]) || !Number.isInteger(parts[1])) {
    return undefined;
  }

  const [months, days] = parts;
  const micros = Math.round(parts[2]);
  const fields = (
    [
      [Math.trunc(months / 12), 'year'],
      [months % 12, 'mon'],
      [days, 'day'],
    ] as const
  )
    .filter(([v]) => v > 0)
    .map(([v, u]) => `${v} ${u}${v === 1 ? '' : 's'}`);

  if (micros || !fields.length) {
    const s = Math.floor(micros / 1_000_000);
    const time = [s / 3600, (s / 60) % 60, s % 60].map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
    fields.push(time + String((micros % 1_000_000) / 1_000_000).slice(1));
  }

  return fields.join(' ');
}

export class PostgreSqlSchemaHelper extends SchemaHelper {
  static readonly DEFAULT_VALUES = {
    'now()': ['now()', 'current_timestamp'],
    'current_timestamp(?)': ['current_timestamp(?)'],
    "('now'::text)::timestamp(?) with time zone": ['current_timestamp(?)'],
    "('now'::text)::timestamp(?) without time zone": ['current_timestamp(?)'],
    'null::character varying': ['null'],
    'null::timestamp with time zone': ['null'],
    'null::timestamp without time zone': ['null'],
  };

  private static readonly PARTIAL_WHERE_RE = /\swhere\s+(.+)$/is;
  private static readonly FUNCTIONAL_COL_RE = /[(): ,"'`]/;

  override getSchemaBeginning(charset: string, disableForeignKeys?: boolean): string {
    if (disableForeignKeys) {
      return `set names '${charset}';\n${this.disableForeignKeysSQL()}\n\n`;
    }

    return `set names '${charset}';\n\n`;
  }

  override getSetSchemaSQL(schema: string): string {
    // session-level `SET` (not `SET LOCAL`) so it also works outside a transaction; the runner
    // emits `getResetSchemaSQL` afterwards to avoid leaking onto the pooled connection
    return `set search_path to ${this.quote(schema)}`;
  }

  override getResetSchemaSQL(_defaultSchema: string): string {
    return 'reset search_path';
  }

  override getMigrationLockSQL(): { acquire: string; release: string } | undefined {
    // advisory locks are scoped to the current database
    return {
      acquire: 'select pg_try_advisory_lock(hashtext(?)) as locked',
      release: 'select pg_advisory_unlock(hashtext(?))',
    };
  }

  override supportsMigrationSchema(): boolean {
    return true;
  }

  override getCreateDatabaseSQL(name: string): string {
    return `create database ${this.quote(name)}`;
  }

  override getListTablesSQL(): string {
    // The `pg_inherits` anti-join compares on (schema, table) pairs so cross-schema child
    // partitions are excluded even when their schema is not on the session `search_path`
    // (in which case `inhrelid::regclass::text` renders as `schema.name` rather than bare `name`,
    // breaking a plain `table_name not in (...)` predicate).
    return (
      `select table_name, table_schema as schema_name, ` +
      `(select pg_catalog.obj_description(c.oid) from pg_catalog.pg_class c
          where c.oid = (select format('%I.%I', table_schema, table_name)::regclass::oid) and c.relname = table_name) as table_comment ` +
      `from information_schema.tables t ` +
      `where ${this.getIgnoredNamespacesConditionSQL('table_schema')} ` +
      `and table_name != 'geometry_columns' and table_name != 'spatial_ref_sys' and table_type != 'VIEW' ` +
      `and not exists (` +
      `select 1 from pg_inherits i ` +
      `join pg_class c on c.oid = i.inhrelid ` +
      `join pg_namespace n on n.oid = c.relnamespace ` +
      `where c.relname = t.table_name and n.nspname = t.table_schema` +
      `) ` +
      `order by table_name`
    );
  }

  private getIgnoredViewsCondition(): string {
    return POSTGIS_VIEWS.map(v => `table_name != '${v}'`).join(' and ');
  }

  override getListViewsSQL(): string {
    return (
      `select table_name as view_name, table_schema as schema_name, view_definition ` +
      `from information_schema.views ` +
      `where ${this.getIgnoredNamespacesConditionSQL('table_schema')} ` +
      `and ${this.getIgnoredViewsCondition()} ` +
      `order by table_name`
    );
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
      const definition = view.view_definition?.trim().replace(/;$/, '') ?? '';

      if (definition) {
        schema.addView(view.view_name, view.schema_name, definition);
      }
    }
  }

  override getListMaterializedViewsSQL(): string {
    return (
      `select matviewname as view_name, schemaname as schema_name, definition as view_definition, ispopulated as is_populated ` +
      `from pg_matviews ` +
      `where ${this.getIgnoredNamespacesConditionSQL('schemaname')} ` +
      `order by matviewname`
    );
  }

  override async loadMaterializedViews(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    schemaName?: string,
    ctx?: Transaction,
  ): Promise<void> {
    const views = await connection.execute<
      {
        view_name: string;
        schema_name: string;
        view_definition: string;
        is_populated: boolean;
      }[]
    >(this.getListMaterializedViewsSQL(), [], 'all', ctx);

    if (views.length === 0) {
      return;
    }

    const tables = views.map(v => ({ table_name: v.view_name, schema_name: v.schema_name }) as Table);
    const indexes = await this.getAllIndexes(connection, tables, ctx);

    for (let i = 0; i < views.length; i++) {
      const definition = views[i].view_definition?.trim().replace(/;$/, '') ?? '';
      if (definition) {
        const dbView = schema.addView(
          views[i].view_name,
          views[i].schema_name,
          definition,
          true,
          views[i].is_populated,
        );
        const key = this.getTableKey(tables[i]);
        if (indexes[key]?.length) {
          dbView.indexes = indexes[key];
        }
      }
    }
  }

  override createMaterializedView(
    name: string,
    schema: string | undefined,
    definition: string,
    withData = true,
  ): string {
    const viewName = this.quoteTableName(name, schema);
    const dataClause = withData ? ' with data' : ' with no data';
    return `create materialized view ${viewName} as ${definition}${dataClause}`;
  }

  override createTable(table: DatabaseTable, alter?: boolean): string[] {
    const partitioning = table.getPartitioning();
    const [createTable, ...rest] = super.createTable(table, alter);
    // `serial` columns can't declare sequence options inline, so alter the implicit sequence right after creating the table
    const sequences = table
      .getColumns()
      .filter(column => column.autoincrement && !column.generated && this.getSequenceOptionsSQL(column))
      .map(column => {
        const sequence = `pg_get_serial_sequence(${this.platform.quoteValue(table.getQuotedName())}, ${this.platform.quoteValue(column.name)})`;
        const { startWith = -1, incrementBy = 1 } = column.sequence!;
        // `alter sequence` keeps the ascending bounds of the serial, so a descending one gets the bounds and start of a fresh sequence
        const options =
          incrementBy < 0
            ? `no minvalue maxvalue ${Math.max(startWith, -1)} start with ${startWith} increment by ${incrementBy}`
            : this.getSequenceOptionsSQL(column);
        return `do $$ begin execute format('alter sequence %s ${options} restart', ${sequence}); end $$`;
      });

    if (!partitioning) {
      return [createTable, ...sequences, ...rest];
    }

    const partitions = partitioning.partitions.map(partition => {
      const partitionName = this.quoteTableName(partition.name, partition.schema ?? table.schema);
      return `create table ${partitionName} partition of ${table.getQuotedName()} ${partition.bound}`;
    });

    // SchemaHelper.append() always terminates the CREATE TABLE with `;`; we rely on that to splice
    // the `partition by ...` clause in before the terminator. Use slice instead of replace() so that
    // regex replacement tokens like `$$`, `$&`, or `$1` inside user-supplied expressions (e.g., a
    // callback that returns a dollar-quoted literal) are not interpreted as back-references.
    const spliced = `${createTable.slice(0, -1)} partition by ${partitioning.definition};`;
    return [spliced, ...sequences, ...rest, ...partitions];
  }

  override getResetSequenceSQL(
    tableName: string,
    schemaName: string | undefined,
    columnName: string,
    startWith: number,
  ): string {
    const table = this.platform.quoteValue(this.quote(this.getTableName(tableName, schemaName)));
    // `truncate … restart identity` goes back to the start the sequence was created with, which the metadata may not match
    return `select setval(pg_get_serial_sequence(${table}, ${this.platform.quoteValue(columnName)}), ${startWith}, false)`;
  }

  override dropMaterializedViewIfExists(name: string, schema?: string): string {
    return `drop materialized view if exists ${this.quoteTableName(name, schema)} cascade`;
  }

  override refreshMaterializedView(name: string, schema?: string, concurrently = false): string {
    const concurrent = concurrently ? ' concurrently' : '';
    return `refresh materialized view${concurrent} ${this.quoteTableName(name, schema)}`;
  }

  override async getNamespaces(connection: AbstractSqlConnection, ctx?: Transaction): Promise<string[]> {
    const sql =
      `select schema_name from information_schema.schemata ` +
      `where ${this.getIgnoredNamespacesConditionSQL()} ` +
      `order by schema_name`;
    const res = await connection.execute<{ schema_name: string }[]>(sql, [], 'all', ctx);

    return res.map(row => row.schema_name);
  }

  private getIgnoredNamespacesConditionSQL(column = 'schema_name'): string {
    const ignored = [
      'information_schema',
      'tiger',
      'topology',
      /* v8 ignore next */
      ...(this.platform.getConfig().get('schemaGenerator').ignoreSchema ?? []),
    ]
      .map(s => this.platform.quoteValue(s))
      .join(', ');

    const ignoredPrefixes = ['pg_', 'crdb_', '_timescaledb_'].map(p => `"${column}" not like '${p}%'`).join(' and ');

    return `${ignoredPrefixes} and "${column}" not in (${ignored})`;
  }

  override async loadInformationSchema(
    schema: DatabaseSchema,
    connection: AbstractSqlConnection,
    tables: Table[],
    schemas?: string[],
    ctx?: Transaction,
  ): Promise<void> {
    schemas ??= tables.length === 0 ? [schema.name] : tables.map(t => t.schema_name!);
    const nativeEnums = await this.getNativeEnumDefinitions(connection, schemas, ctx);
    schema.setNativeEnums(nativeEnums);

    if (tables.length === 0) {
      return;
    }

    const tablesBySchema = this.getTablesGroupedBySchemas(tables);

    const columns = await this.getAllColumns(connection, tablesBySchema, nativeEnums, ctx);
    const indexes = await this.getAllIndexes(connection, tables, ctx);
    const checks = await this.getAllChecks(connection, tablesBySchema, ctx);
    const fks = await this.getAllForeignKeys(connection, tablesBySchema, ctx);
    const partitionings = await this.getPartitions(connection, tablesBySchema, ctx);
    const triggers = await this.getAllTriggers(connection, tablesBySchema);
    const policies = await this.getAllPolicies(connection, tablesBySchema, ctx);
    const dbCollation = await this.getDatabaseCollation(connection, ctx);

    for (const t of tables) {
      const key = this.getTableKey(t);
      const table = schema.addTable(t.table_name, t.schema_name, t.table_comment);
      table.collation = dbCollation;
      const pks = await this.getPrimaryKeys(connection, indexes[key], table.name, table.schema);
      const enums = this.getEnumDefinitions(checks[key] ?? [], columns[key] ?? []);

      if (columns[key]) {
        table.init(columns[key], indexes[key], checks[key], pks, fks[key], enums);
      }

      if (triggers[key]) {
        table.setTriggers(triggers[key]);
      }

      const rls = policies[key];

      if (rls) {
        table.setPolicies(rls.policies);
        table.rlsEnabled = rls.enabled;
        table.rlsForced = rls.forced;
      }

      table.setPartitioning(partitionings[key]);
    }
  }

  /**
   * Introspects direct partitions only: the `pg_inherits` join surfaces a parent's children but
   * does not recurse into sub-partitioning (e.g. hash-of-range). Declarative `partitionBy`
   * metadata does not express multi-level partitioning either, so grandchildren are intentionally
   * invisible to schema diffing.
   *
   * Entries with an undefined schema bucket are resolved against `current_schema()` so they do
   * not match same-named tables in unrelated schemas.
   */
  async getPartitions(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<TablePartitioning>> {
    // Collapse every (schema, table) pair into a single `values (...)` relation and join against
    // the catalog, instead of building an OR-tree of per-schema `in (...)` predicates. This keeps
    // the query size O(pairs) rather than O(schemas × predicate_overhead) and stays sargable when
    // many schemas are in play.
    const pairs = [...tablesBySchemas.entries()].flatMap(([schema, tables]) =>
      tables.map(t => {
        const schemaLiteral = schema == null ? 'null::text' : `${this.platform.quoteValue(schema)}::text`;
        return `(${schemaLiteral}, ${this.platform.quoteValue(t.table_name)})`;
      }),
    );

    if (pairs.length === 0) {
      return {} as Dictionary<TablePartitioning>;
    }

    const sql = `with targets(schema_name, table_name) as (values ${pairs.join(', ')})
      select parent_ns.nspname as schema_name,
      parent.relname as table_name,
      pg_get_partkeydef(parent.oid) as partition_definition,
      child_ns.nspname as partition_schema_name,
      child.relname as partition_name,
      pg_get_expr(child.relpartbound, child.oid) as partition_bound
      from targets
      join pg_class parent on parent.relname = targets.table_name
      join pg_namespace parent_ns on parent_ns.oid = parent.relnamespace
        and parent_ns.nspname = coalesce(targets.schema_name, current_schema())
      join pg_partitioned_table partitioned on partitioned.partrelid = parent.oid
      left join pg_inherits inherits on inherits.inhparent = parent.oid
      left join pg_class child on child.oid = inherits.inhrelid
      left join pg_namespace child_ns on child_ns.oid = child.relnamespace
      order by parent_ns.nspname, parent.relname, child_ns.nspname, child.relname`;
    const rows = await connection.execute<
      {
        schema_name: string;
        table_name: string;
        partition_definition: string;
        partition_schema_name?: string;
        partition_name?: string;
        partition_bound?: string;
      }[]
    >(sql, [], 'all', ctx);
    const ret = {} as Dictionary<TablePartitioning>;

    for (const row of rows) {
      const key = this.getTableKey(row);
      ret[key] ??= { definition: normalizePartitionDefinition(row.partition_definition), partitions: [] };

      if (row.partition_name && row.partition_bound) {
        ret[key].partitions.push({
          name: row.partition_name,
          schema: row.partition_schema_name,
          bound: normalizePartitionBound(row.partition_bound),
        });
      }
    }

    return ret;
  }

  async getAllIndexes(
    connection: AbstractSqlConnection,
    tables: Table[],
    ctx?: Transaction,
  ): Promise<Dictionary<IndexDef[]>> {
    const sql = this.getIndexesSQL(tables);
    const unquote = (str: string) => str.replace(/['"`]/g, '');
    const allIndexes = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    for (const index of allIndexes) {
      const key = this.getTableKey(index);

      // Extract INCLUDE columns from expression first, to filter them from key columns
      const includeMatch = index.expression?.match(/include\s*\(([^)]+)\)/i);
      const includeColumns = includeMatch ? includeMatch[1].split(',').map((col: string) => unquote(col.trim())) : [];

      // Filter out INCLUDE columns from the column definitions to get only key columns
      const keyColumnDefs = index.index_def.filter((col: string) => !includeColumns.includes(unquote(col)));

      // Parse sort order and NULLS ordering from the full expression
      // pg_get_indexdef individual columns don't include sort modifiers, so we parse from full expression
      const columns = this.parseIndexColumnsFromExpression(index.expression, keyColumnDefs, unquote);
      const columnNames = columns.map(col => col.name);
      const hasAdvancedColumnOptions = columns.some(col => col.sort || col.nulls || col.collation);

      const indexDef: IndexDef = {
        columnNames,
        composite: columnNames.length > 1,
        // JSON columns can have unique index but not unique constraint, and we need to distinguish those, so we can properly drop them
        constraint: index.contype === 'u',
        keyName: index.constraint_name,
        unique: index.unique,
        primary: index.primary,
      };

      // Add columns array if there are advanced options
      if (hasAdvancedColumnOptions) {
        indexDef.columns = columns;
      }

      if (index.condeferrable) {
        indexDef.deferMode = index.condeferred ? DeferMode.INITIALLY_DEFERRED : DeferMode.INITIALLY_IMMEDIATE;
      }

      const hasFunctionalColumns = index.index_def.some((col: string) =>
        PostgreSqlSchemaHelper.FUNCTIONAL_COL_RE.exec(col),
      );
      const whereMatch = hasFunctionalColumns
        ? null
        : PostgreSqlSchemaHelper.PARTIAL_WHERE_RE.exec(index.expression ?? '');

      if (hasFunctionalColumns) {
        // Functional-column expression can't be diffed structurally — keep the whole CREATE
        // statement (WHERE included) on `expression`; don't try to split the predicate.
        indexDef.expression = index.expression;
      } else if (whereMatch) {
        let where = whereMatch[1].trim();
        if (where.startsWith('(') && where.endsWith(')') && this.isBalancedWrap(where)) {
          where = where.slice(1, -1).trim();
        }
        indexDef.where = where;
      }

      if (index.deferrable) {
        indexDef.deferMode = index.initially_deferred ? DeferMode.INITIALLY_DEFERRED : DeferMode.INITIALLY_IMMEDIATE;
      }

      // Extract fillFactor from reloptions
      if (index.reloptions) {
        const fillFactorMatch = index.reloptions.find((opt: string) => opt.startsWith('fillfactor='));
        if (fillFactorMatch) {
          indexDef.fillFactor = parseInt(fillFactorMatch.split('=')[1], 10);
        }
      }

      // Add INCLUDE columns (already extracted above)
      if (includeColumns.length > 0) {
        indexDef.include = includeColumns;
      }

      // Add index type if not btree (the default)
      if (index.index_type && index.index_type !== 'btree') {
        indexDef.type = index.index_type;
      }

      ret[key] ??= [];
      ret[key].push(indexDef);
    }

    return ret;
  }

  /**
   * Parses column definitions from the full CREATE INDEX expression.
   * Since pg_get_indexdef(oid, col_num, true) doesn't include sort modifiers,
   * we extract them from the full expression instead.
   *
   * We use columnDefs (from individual pg_get_indexdef calls) as the source
   * of column names, and find their modifiers in the expression.
   */
  private parseIndexColumnsFromExpression(
    expression: string,
    columnDefs: string[],
    unquote: (s: string) => string,
  ): IndexColumnOptions[] {
    // Extract just the column list from the expression (between first parens after USING)
    // Pattern: ... USING method (...columns...) [INCLUDE (...)] [WHERE ...]
    // Note: pg_get_indexdef always returns a valid expression with USING clause
    const usingMatch = /using\s+\w+\s*\(/i.exec(expression)!;
    const startIdx = usingMatch.index + usingMatch[0].length - 1; // Position of opening (
    const columnsStr = this.extractParenthesizedContent(expression, startIdx);

    // Use the column names from columnDefs and find their modifiers in the expression
    return columnDefs.map(colDef => {
      const name = unquote(colDef);
      const result: IndexColumnOptions = { name };

      // Match the column (quoted or unquoted) as a whole list item, so `id` never matches inside `author_id`
      const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const colPattern = new RegExp(`(?:^|,)\\s*"?${escapedName}"?(?=\\s|,|$)\\s*([^,)]*?)(?:,|$)`, 'i');
      const colMatch = columnsStr.match(colPattern);

      if (colMatch) {
        const modifiers = colMatch[1];

        // Extract sort order (PostgreSQL omits ASC in output as it's the default)
        if (/\bdesc\b/i.test(modifiers)) {
          result.sort = 'DESC';
        }

        // Extract NULLS ordering
        const nullsMatch = /nulls\s+(first|last)/i.exec(modifiers);
        if (nullsMatch) {
          result.nulls = nullsMatch[1].toUpperCase() as 'FIRST' | 'LAST';
        }

        // Extract collation
        const collateMatch = /collate\s+"?([^"\s,)]+)"?/i.exec(modifiers);
        if (collateMatch) {
          result.collation = collateMatch[1];
        }
      }

      return result;
    });
  }

  /**
   * Extracts the content inside parentheses starting at the given position.
   * Handles nested parentheses correctly.
   */
  private extractParenthesizedContent(str: string, startIdx: number): string {
    let depth = 0;
    const start = startIdx + 1;

    for (let i = startIdx; i < str.length; i++) {
      if (str[i] === '(') {
        depth++;
      } else if (str[i] === ')') {
        depth--;
        if (depth === 0) {
          return str.slice(start, i);
        }
      }
    }

    return '';
  }

  async getAllColumns(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    nativeEnums?: Dictionary<{ name: string; schema?: string; items: string[] }>,
    ctx?: Transaction,
  ): Promise<Dictionary<Column[]>> {
    const sql = `select table_schema as schema_name, table_name, column_name,
      column_default,
      is_nullable,
      udt_name,
      udt_schema,
      pg_catalog.format_type(pga.atttypid, pga.atttypmod) format_type,
      coalesce(datetime_precision, character_maximum_length) length,
      atttypmod custom_length,
      numeric_precision,
      numeric_scale,
      data_type,
      is_identity,
      identity_generation,
      generation_expression,
      pg_catalog.col_description(pgc.oid, cols.ordinal_position::int) column_comment,
      coll.collname as collation_name,
      seq.seqstart as sequence_start,
      seq.seqincrement as sequence_increment
      from information_schema.columns cols
      join pg_namespace pgn on pgn.nspname = cols.table_schema
      join pg_class pgc on pgc.relnamespace = pgn.oid and cols.table_name = pgc.relname
      join pg_attribute pga on pgc.oid = pga.attrelid and cols.column_name = pga.attname
      left join pg_collation coll on pga.attcollation = coll.oid and coll.collname <> 'default'
      left join pg_sequence seq on seq.seqrelid = pg_get_serial_sequence(quote_ident(cols.table_schema) || '.' || quote_ident(cols.table_name), cols.column_name)::regclass
      where (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(table_schema = ${this.platform.quoteValue(schema)} and table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(',')}))`).join(' or ')})
      order by ordinal_position`;

    const allColumns = await connection.execute<any[]>(sql, [], 'all', ctx);
    const str = (val: string | number | undefined) => (val != null ? '' + val : val);
    const ret = {} as Dictionary;

    for (const col of allColumns) {
      const mappedType = connection.getPlatform().getMappedType(col.data_type);
      const increments =
        (col.column_default?.includes('nextval') || col.is_identity === 'YES') &&
        connection.getPlatform().isNumericColumn(mappedType);
      const key = this.getTableKey(col);
      ret[key] ??= [];
      let type = col.data_type.toLowerCase() === 'array' ? col.udt_name.replace(/^_(.*)$/, '$1[]') : col.udt_name;

      // `udt_name` drops array element typmods (`_numeric` for `numeric(12,2)[]`), recover them from `format_type`
      const arrayModifier = type.endsWith('[]')
        ? /^[^(]*(\([^)]*\))[^(]*\[\]$/.exec(col.format_type ?? '')?.[1]
        : undefined;

      if (arrayModifier) {
        type = `${type.slice(0, -2)}${arrayModifier}[]`;
      }

      if (
        col.data_type === 'USER-DEFINED' &&
        col.udt_schema &&
        col.udt_schema !== this.platform.getDefaultSchemaName()
      ) {
        type = `${col.udt_schema}.${type}`;
      }

      // keep a bare `bpchar`, it is unbounded while a bare `char` means `char(1)`
      if (col.length != null || arrayModifier) {
        type = type.replace(/^bpchar\b/, 'char');
      }

      // postgis stores the geometry/geography typmod (`geometry(point,4326)`) in atttypmod, which
      // information_schema does not expose — recover the full type via format_type so it round-trips
      if ((col.udt_name === 'geometry' || col.udt_name === 'geography') && col.format_type) {
        type = col.format_type;
      }

      // pgvector stores the dimension in atttypmod for all three of its vector types
      if (
        ['vector', 'halfvec', 'sparsevec'].includes(type) &&
        col.length == null &&
        col.custom_length != null &&
        col.custom_length !== -1
      ) {
        col.length = col.custom_length;
      }

      if (col.length != null && !type.endsWith(`(${col.length})`) && !['text', 'date'].includes(type)) {
        type += `(${col.length})`;
      }

      if (type === 'numeric' && col.numeric_precision != null && col.numeric_scale != null) {
        type += `(${col.numeric_precision},${col.numeric_scale})`;
      }

      const length = this.inferLengthFromColumnType(type) === -1 ? -1 : col.length;

      const column: Column = {
        name: col.column_name,
        type,
        mappedType,
        length,
        precision: col.numeric_precision,
        scale: col.numeric_scale,
        nullable: col.is_nullable === 'YES',
        default: str(this.normalizeDefaultValue(col.column_default, col.length)),
        unsigned: increments,
        autoincrement: increments,
        sequence: increments ? this.getIntrospectedSequence(col.sequence_start, col.sequence_increment) : undefined,
        generated:
          col.is_identity === 'YES'
            ? col.identity_generation === 'BY DEFAULT'
              ? 'by default as identity'
              : 'identity'
            : col.generation_expression
              ? col.generation_expression + ' stored'
              : undefined,
        comment: col.column_comment,
        collation: col.collation_name ?? undefined,
      };

      let enumKey = column.type;
      let enumEntry = nativeEnums?.[enumKey];

      // for array enum columns, strip the [] suffix and try the base type,
      // try schema-qualified key first for non-default schemas to avoid
      // ambiguity when multiple schemas have enums with the same name
      if (!enumEntry && enumKey.endsWith('[]')) {
        const baseType = enumKey.slice(0, -2);

        if (col.udt_schema && col.udt_schema !== this.platform.getDefaultSchemaName()) {
          const schemaKey = `${col.udt_schema}.${baseType}`;
          enumEntry = nativeEnums?.[schemaKey];

          if (enumEntry) {
            enumKey = schemaKey;
            column.type = `${schemaKey}[]`;
          }
        }

        if (!enumEntry) {
          enumEntry = nativeEnums?.[baseType];

          if (enumEntry) {
            enumKey = baseType;
          }
        }
      }

      if (enumEntry) {
        column.mappedType = Type.getType(EnumType);
        column.nativeEnumName = enumKey;
        column.enumItems = enumEntry.items;
      }

      ret[key].push(column);
    }

    return ret;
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
    const seen = new Set<string>();

    for (const check of allChecks) {
      const key = this.getTableKey(check);
      const dedupeKey = `${key}:${check.name}`;

      if (seen.has(dedupeKey)) {
        continue;
      }

      seen.add(dedupeKey);
      ret[key] ??= [];
      // CHECK: unwrap the `CHECK ((<predicate>))` shell and drop pg-added `::type` casts so the
      // inner predicate matches the user's metadata. Bare boolean bodies (e.g. a top-level CASE)
      // are emitted as the single-paren `CHECK (<predicate>)` form, which we unwrap too. EXCLUDE
      // bodies are kept verbatim — the user's `@Check` expression is the full body (see
      // SchemaHelper.createCheck).
      const m = /^check \(\((.*)\)\)$/is.exec(check.expression);
      const single = m ? null : /^check \((.*)\)$/is.exec(check.expression);
      const def = m ? m[1].replace(CHECK_CAST_RE, '$1') : single ? single[1] : check.expression;
      ret[key].push({
        name: check.name,
        columnName: check.column_name,
        definition: check.expression,
        expression: def,
      });
    }

    return ret;
  }

  /** Generates SQL to create a PostgreSQL trigger and its associated function. */
  override createTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    if (trigger.expression) {
      return this.flattenDollarQuotedBodies(trigger.expression);
    }

    const timing = trigger.timing.toUpperCase();
    const events = trigger.events.map(e => e.toUpperCase()).join(' OR ');
    const forEach = trigger.forEach === 'statement' ? 'STATEMENT' : 'ROW';
    const when = trigger.when ? `\n  when (${trigger.when})` : '';
    const kind = trigger.deferMode ? 'create constraint trigger' : 'create trigger';
    const deferral = trigger.deferMode ? ` deferrable initially ${trigger.deferMode}` : '';
    const fnName = this.getSchemaQualifiedTriggerFnName(table, trigger);
    const triggerName = this.quote(trigger.name);

    const fnSql = `create or replace function ${fnName}() returns trigger as ${this.dollarQuote(`begin ${this.normalizeTriggerBody(trigger.body)} end;`)} language plpgsql`;
    const triggerSql = `${kind} ${triggerName} ${timing} ${events} on ${table.getQuotedName()}${deferral} for each ${forEach}${when} execute function ${fnName}()`;

    return `${fnSql};\n${triggerSql}`;
  }

  /** Generates SQL to drop a PostgreSQL trigger and its associated function. */
  override dropTrigger(table: DatabaseTable, trigger: SqlTriggerDef): string {
    const triggerName = this.quote(trigger.name);
    const fnName = this.getSchemaQualifiedTriggerFnName(table, trigger);
    return `drop trigger if exists ${triggerName} on ${table.getQuotedName()};\ndrop function if exists ${fnName}()`;
  }

  /** Flattens `;\n` inside the dollar-quoted blocks of a raw DDL expression, which are not statement boundaries. */
  private flattenDollarQuotedBodies(ddl: string): string {
    let openTag = '';

    return ddl
      .split(DOLLAR_QUOTE_TAG)
      .map((part, i) => {
        // the capture group puts the delimiters on the odd indexes
        if (i % 2 === 1) {
          openTag = openTag === part ? '' : openTag || part;
          return part;
        }

        return openTag ? stripStatementNewlines(part) : part;
      })
      .join('');
  }

  override getRlsCreateSQL(table: DatabaseTable): string[] {
    const ret: string[] = [];

    if (table.rlsEnabled) {
      ret.push(`alter table ${table.getQuotedName()} enable row level security`);
    }

    if (table.rlsForced) {
      ret.push(`alter table ${table.getQuotedName()} force row level security`);
    }

    for (const policy of table.getPolicies()) {
      ret.push(this.createPolicy(table, policy));
    }

    return ret;
  }

  override getRlsDropSQL(diff: TableDifference, safe?: boolean): string[] {
    // a policy expression holds a dependency on the columns it references, so removed policies (including the
    // old version of changed ones) must be dropped before the column drops emitted later in the diff;
    // in safe mode only recreated policies (present in both removed + added) are dropped, so a policy that is
    // merely removed is left untouched like removed triggers/columns
    return Object.values(diff.removedPolicies)
      .filter(policy => !safe || policy.name in diff.addedPolicies)
      .map(policy => this.dropPolicy(diff.toTable, policy));
  }

  override getRlsAlterSQL(diff: TableDifference, safe?: boolean): string[] {
    const ret: string[] = [];
    const table = diff.toTable;

    if (diff.changedRlsEnabled === true) {
      ret.push(`alter table ${table.getQuotedName()} enable row level security`);
    }

    if (diff.changedRlsForced === true) {
      ret.push(`alter table ${table.getQuotedName()} force row level security`);
    } else if (!safe && diff.changedRlsForced === false) {
      ret.push(`alter table ${table.getQuotedName()} no force row level security`);
    }

    for (const policy of Object.values(diff.addedPolicies)) {
      ret.push(this.createPolicy(table, policy));
    }

    // disable only after its policies are gone (removed ones were dropped via `getRlsDropSQL`); skipped in
    // safe mode so a safe run never lifts row level security off an existing table
    if (!safe && diff.changedRlsEnabled === false) {
      ret.push(`alter table ${table.getQuotedName()} disable row level security`);
    }

    return ret;
  }

  /**
   * Quotes a policy or role name as a single identifier. Unlike `quote()`/`platform.quoteIdentifier`, which treat
   * a dot as a schema qualifier, these names are never schema-qualified, so `my.role` must render as `"my.role"`.
   */
  private quoteUnqualified(name: string): string {
    return `"${name.replaceAll('"', '""')}"`;
  }

  private createPolicy(table: DatabaseTable, policy: SqlPolicyDef): string {
    const parts = [`create policy ${this.quoteUnqualified(policy.name)} on ${table.getQuotedName()}`];

    if (policy.type === 'restrictive') {
      parts.push('as restrictive');
    }

    if (policy.command !== 'all') {
      parts.push(`for ${policy.command}`);
    }

    if (policy.roles.length > 0) {
      parts.push(`to ${this.formatPolicyRoles(policy.roles)}`);
    }

    if (policy.using) {
      parts.push(`using (${policy.using})`);
    }

    if (policy.check) {
      parts.push(`with check (${policy.check})`);
    }

    return parts.join(' ');
  }

  private dropPolicy(table: DatabaseTable, policy: SqlPolicyDef): string {
    return `drop policy ${this.quoteUnqualified(policy.name)} on ${table.getQuotedName()}`;
  }

  // `public` is a keyword and must stay unquoted; other roles are quoted like any identifier
  private formatPolicyRoles(roles: string[]): string {
    return roles.map(role => (role === 'public' ? 'public' : this.quoteUnqualified(role))).join(', ');
  }

  override createRoutine(routine: SqlRoutineDef): string {
    if (routine.expression) {
      return this.flattenDollarQuotedBodies(routine.expression);
    }

    const qualifiedName = this.qualifiedRoutineName(routine);
    const params = this.formatRoutineParams(routine);
    // Default `sql` for functions, `plpgsql` for procedures (block syntax required).
    const language = (routine.language ?? (routine.type === 'procedure' ? 'plpgsql' : 'sql')).toLowerCase();
    const security =
      routine.security === 'definer' ? ' security definer' : routine.security === 'invoker' ? ' security invoker' : '';
    const determinism =
      routine.deterministic === true ? ' immutable' : routine.deterministic === false ? ' volatile' : '';

    const flatten = (s: string): string => stripStatementNewlines(s).trim();

    if (routine.type === 'procedure') {
      const body = language === 'sql' ? flatten(routine.body ?? '') : this.wrapRoutineBody(routine.body ?? '');
      return `create or replace procedure ${qualifiedName}(${params})${security} language ${language} as ${this.dollarQuote(body)}`;
    }

    const returnType = routine.returns?.type ?? 'void';
    const body = language === 'sql' ? flatten(routine.body ?? '') : this.wrapRoutineBody(routine.body ?? '');
    return `create or replace function ${qualifiedName}(${params}) returns ${returnType}${security}${determinism} language ${language} as ${this.dollarQuote(body)}`;
  }

  /** Wraps a function body in a dollar-quote tag that does not occur in it. */
  private dollarQuote(body: string): string {
    let tag = '$$';

    for (let i = 0; body.includes(tag); i++) {
      tag = `$body${i || ''}$`;
    }

    return `${tag} ${body} ${tag}`;
  }

  override dropRoutine(routine: SqlRoutineDef): string {
    const qualifiedName = this.qualifiedRoutineName(routine);
    const kind = routine.type === 'procedure' ? 'procedure' : 'function';
    // OUT parameters are not part of a function's identity, only of a procedure's
    const identityParams = routine.params.filter(p => kind === 'procedure' || p.direction !== 'out');
    const argTypes = identityParams.map(p => p.type).join(', ');
    return `drop ${kind} if exists ${qualifiedName}(${argTypes})`;
  }

  override async getAllRoutines(connection: AbstractSqlConnection, schemas: string[] = []): Promise<SqlRoutineDef[]> {
    const target = (schemas.length > 0 ? schemas : [this.platform.getDefaultSchemaName()]).filter(Boolean) as string[];
    const schemaList = target.map(s => this.platform.quoteValue(s)).join(', ');
    const sql = `
      select
        n.nspname as schema_name,
        p.proname as name,
        case when p.prokind = 'p' then 'procedure' else 'function' end as kind,
        l.lanname as language,
        case when p.proisstrict then false else null end as is_strict,
        case when p.provolatile = 'i' then true when p.provolatile = 'v' then false else null end as deterministic,
        case when p.prosecdef then 'definer' else 'invoker' end as security,
        pg_get_functiondef(p.oid) as full_def,
        pg_get_function_identity_arguments(p.oid) as arg_signature,
        pg_get_function_result(p.oid) as result_type,
        d.description as comment
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
      join pg_language l on l.oid = p.prolang
      left join pg_description d on d.objoid = p.oid and d.classoid = 'pg_proc'::regclass
      where n.nspname in (${schemaList})
        and l.lanname not in ('c', 'internal')
        -- exclude functions owned by extensions (PostGIS et al.)
        and not exists (
          select 1 from pg_depend dep
          where dep.objid = p.oid
            and dep.classid = 'pg_proc'::regclass
            and dep.deptype = 'e'
        )
        -- exclude trigger-helper functions; they're managed alongside their owning trigger.
        and p.prorettype <> 'trigger'::regtype
      order by n.nspname, p.proname
    `;
    const rows = await connection.execute<
      {
        schema_name: string;
        name: string;
        kind: 'procedure' | 'function';
        language: string;
        deterministic: boolean | null;
        security: 'definer' | 'invoker';
        full_def: string;
        arg_signature: string;
        result_type: string;
        comment: string | null;
      }[]
    >(sql);

    return rows.map(row => {
      const params = this.parseRoutineParams(row.arg_signature);
      const body = this.extractRoutineBody(row.full_def);

      return {
        name: row.name,
        schema: row.schema_name,
        type: row.kind,
        language: row.language,
        comment: row.comment ?? undefined,
        security: row.security,
        deterministic: row.deterministic ?? undefined,
        body,
        params,
        returns: row.kind === 'function' && row.result_type ? { type: row.result_type, nullable: true } : undefined,
      } satisfies SqlRoutineDef;
    });
  }

  private formatRoutineParams(routine: SqlRoutineDef): string {
    return routine.params
      .map(p => {
        const dir = p.direction === 'in' ? '' : `${p.direction.toUpperCase()} `;
        const def = p.defaultRaw ? ` default ${p.defaultRaw}` : '';
        const name = p.name ? `${this.quote(p.name)} ` : '';
        return `${dir}${name}${p.type}${def}`;
      })
      .join(', ');
  }

  private parseRoutineParams(signature: string): SqlRoutineDef['params'] {
    if (!signature.trim()) {
      return [];
    }

    return signature.split(/,(?![^()]*\))(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(part => {
      const trimmed = part.trim();
      // INOUT before IN/OUT, with required trailing space so identifiers like `input` aren't
      // mis-parsed as a direction keyword. The name is optional — `pg_get_function_identity_arguments`
      // omits it for unnamed parameters (e.g. `text`), leaving just the type.
      // An unquoted name is never the first word of a multi-word type: postgres quotes those keywords in names, and `double` is only one before `precision`.
      const match =
        /^(?:(INOUT|VARIADIC|IN|OUT)\s+)?(?:(?:"((?:[^"]|"")+)"|(?!(?:double\s+precision|character|bit|timestamp|time)(?![\w$]))([\w$]+))\s+)?(.+)$/is.exec(
          trimmed,
        );

      /* v8 ignore next 3: defensive guard for unexpected `pg_get_function_identity_arguments` output shapes */
      if (!match) {
        throw new Error(`Could not parse PostgreSQL routine parameter signature: ${JSON.stringify(trimmed)}`);
      }

      const dirRaw = (match[1] ?? 'in').toLowerCase();
      const direction = dirRaw === 'inout' ? 'inout' : dirRaw === 'out' ? 'out' : 'in';
      const name = match[2] != null ? match[2].replaceAll('""', '"') : (match[3] ?? '');

      return {
        name,
        type: match[4].trim(),
        direction,
      };
    });
  }

  /** PG canonicalises `$$` quoting to a tagged form like `$function$ ... $function$`; match the tag-aware form. */
  private extractRoutineBody(fullDef: string): string {
    const tagged = /\bAS\s+\$(\w*)\$([\s\S]*?)\$\1\$/i.exec(fullDef);
    return this.stripRoutineBody(tagged ? tagged[2] : fullDef);
  }

  private getSchemaQualifiedTriggerFnName(table: DatabaseTable, trigger: SqlTriggerDef): string {
    const rawName = `${table.name}_${trigger.name}_fn`;
    const defaultSchema = this.platform.getDefaultSchemaName();

    if (table.schema && table.schema !== defaultSchema) {
      return `${this.quote(table.schema)}.${this.quote(rawName)}`;
    }

    return this.quote(rawName);
  }

  /**
   * Resolves the real name of the implicit 'default' collation (the DB's `datcollate`),
   * so the comparator can treat `@Property({ collation: '<datcollate>' })` as equivalent
   * to a column that introspects as using the default.
   */
  async getDatabaseCollation(connection: AbstractSqlConnection, ctx?: Transaction): Promise<string | undefined> {
    const [row] = await connection.execute<{ collation: string }[]>(
      `select datcollate as collation from pg_database where datname = current_database()`,
      [],
      'all',
      ctx,
    );
    return row?.collation;
  }

  async getAllTriggers(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
  ): Promise<Dictionary<SqlTriggerDef[]>> {
    const sql = this.getTriggersSQL(tablesBySchemas);
    const allTriggers = await connection.execute<
      {
        trigger_name: string;
        schema_name: string;
        table_name: string;
        event: string;
        timing: string;
        for_each: string;
        when_clause: string | null;
        function_body: string | null;
        is_deferrable: boolean | null;
        is_initially_deferred: boolean | null;
      }[]
    >(sql);
    const ret = {} as Dictionary<SqlTriggerDef[]>;
    const triggerMap = new Map<string, SqlTriggerDef>();

    for (const row of allTriggers) {
      const key = this.getTableKey(row);
      const dedupeKey = `${key}:${row.trigger_name}`;

      if (triggerMap.has(dedupeKey)) {
        // Same trigger with multiple events — merge events
        const existing = triggerMap.get(dedupeKey)!;
        const event = row.event.toLowerCase() as SqlTriggerDef['events'][number];
        if (!existing.events.includes(event)) {
          existing.events.push(event);
        }
        continue;
      }

      ret[key] ??= [];
      // prosrc includes the full function body between $$ delimiters (e.g. " begin RETURN NEW; end;")
      // Strip the begin/end wrapper to get just the trigger body for round-trip comparison
      let body = (row.function_body ?? '').trim();
      const beginEndMatch = /^\s*begin\s+([\s\S]*?)\s*end;?\s*$/i.exec(body);
      if (beginEndMatch) {
        body = beginEndMatch[1].trim().replace(/;\s*$/, '');
      }

      const trigger: SqlTriggerDef = {
        name: row.trigger_name,
        timing: row.timing.toLowerCase() as SqlTriggerDef['timing'],
        events: [row.event.toLowerCase() as SqlTriggerDef['events'][number]],
        forEach: row.for_each.toLowerCase() as SqlTriggerDef['forEach'],
        body,
        when: row.when_clause ?? undefined,
      };

      if (row.is_deferrable) {
        trigger.deferMode = row.is_initially_deferred ? DeferMode.INITIALLY_DEFERRED : DeferMode.INITIALLY_IMMEDIATE;
      }

      ret[key].push(trigger);
      triggerMap.set(dedupeKey, trigger);
    }

    return ret;
  }

  private getTriggersSQL(tablesBySchemas: Map<string | undefined, Table[]>): string {
    const conditions: string[] = [];

    for (const [schema, tables] of tablesBySchemas) {
      const names = tables.map(t => this.platform.quoteValue(t.table_name)).join(', ');
      const schemaName = this.platform.quoteValue(schema ?? this.platform.getDefaultSchemaName());
      conditions.push(`(t.event_object_schema = ${schemaName} and t.event_object_table in (${names}))`);
    }

    // Function lookup uses the '{table}_{trigger}_fn' convention from createTrigger().
    // External triggers with different function names will have NULL body;
    // use the `expression` escape hatch for those.
    return `select t.trigger_name, t.event_object_schema as schema_name, t.event_object_table as table_name,
      t.event_manipulation as event, t.action_timing as timing,
      t.action_orientation as for_each,
      t.action_condition as when_clause,
      pg_get_functiondef(p.oid) as function_def,
      p.prosrc as function_body,
      tg.tgdeferrable as is_deferrable,
      tg.tginitdeferred as is_initially_deferred
    from information_schema.triggers t
    left join pg_namespace n on n.nspname = t.event_object_schema
    left join pg_class c on c.relname = t.event_object_table and c.relnamespace = n.oid
    left join pg_trigger tg on tg.tgrelid = c.oid and tg.tgname = t.trigger_name and not tg.tgisinternal
    left join pg_proc p on p.proname = t.event_object_table || '_' || t.trigger_name || '_fn' and p.pronamespace = n.oid
    where (${conditions.join(' or ')})
    order by t.trigger_name, t.event_manipulation`;
  }

  async getAllPolicies(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<{ policies: SqlPolicyDef[]; enabled: boolean; forced: boolean }>> {
    const conditionsFor = (schemaColumn: string, tableColumn: string) =>
      [...tablesBySchemas.entries()].map(([schema, tables]) => {
        const names = tables.map(t => this.platform.quoteValue(t.table_name)).join(', ');
        const schemaName = this.platform.quoteValue(schema ?? this.platform.getDefaultSchemaName());
        return `(${schemaColumn} = ${schemaName} and ${tableColumn} in (${names}))`;
      });
    const flagConditions = conditionsFor('ns.nspname', 'cls.relname');
    const policyConditions = conditionsFor('schemaname', 'tablename');
    // pg_class carries the enable/force flags (a table can enable RLS with zero policies)
    const flagRows = await connection.execute<
      { table_name: string; schema_name: string; enabled: boolean; forced: boolean }[]
    >(
      `select cls.relname as table_name, ns.nspname as schema_name, cls.relrowsecurity as enabled, cls.relforcerowsecurity as forced
        from pg_class cls
        join pg_namespace ns on ns.oid = cls.relnamespace
        where (${flagConditions.join(' or ')})`,
      [],
      'all',
      ctx,
    );
    const policyRows = await connection.execute<
      {
        table_name: string;
        schema_name: string;
        name: string;
        permissive: string;
        roles: string | string[];
        cmd: string;
        qual: string | null;
        with_check: string | null;
      }[]
    >(
      `select tablename as table_name, schemaname as schema_name, policyname as name, permissive, roles, cmd, qual, with_check
        from pg_policies
        where (${policyConditions.join(' or ')})
        order by policyname`,
      [],
      'all',
      ctx,
    );

    const policiesByTable = {} as Dictionary<SqlPolicyDef[]>;

    for (const row of policyRows) {
      const key = this.getTableKey(row);
      (policiesByTable[key] ??= []).push({
        name: row.name,
        command: row.cmd.toLowerCase() as SqlPolicyDef['command'],
        type: row.permissive === 'PERMISSIVE' ? 'permissive' : 'restrictive',
        roles: this.parsePgRoles(row.roles),
        using: row.qual ?? undefined,
        check: row.with_check ?? undefined,
      });
    }

    const ret = {} as Dictionary<{ policies: SqlPolicyDef[]; enabled: boolean; forced: boolean }>;

    for (const row of flagRows) {
      const key = this.getTableKey(row);
      ret[key] = { policies: policiesByTable[key] ?? [], enabled: row.enabled, forced: row.forced };
    }

    return ret;
  }

  // node-postgres returns `pg_policies.roles` as an unparsed array literal (`{public}`), pglite as an array
  private parsePgRoles(value: string | string[]): string[] {
    if (Array.isArray(value)) {
      return value;
    }

    // tokenize the array literal instead of splitting on commas — quoted role names can contain
    // commas, and quoted elements escape `"` and `\` with a backslash
    const roles: string[] = [];
    const re = /"((?:[^"\\]|\\.)*)"|[^,]+/g;

    for (const match of value.replace(/^\{|\}$/g, '').matchAll(re)) {
      roles.push(match[1] != null ? match[1].replace(/\\(.)/g, '$1') : match[0]);
    }

    return roles;
  }

  async getAllForeignKeys(
    connection: AbstractSqlConnection,
    tablesBySchemas: Map<string | undefined, Table[]>,
    ctx?: Transaction,
  ): Promise<Dictionary<Dictionary<ForeignKey>>> {
    const sql = `select nsp1.nspname schema_name, cls1.relname table_name, nsp2.nspname referenced_schema_name,
      cls2.relname referenced_table_name, a.attname column_name, af.attname referenced_column_name, conname constraint_name,
      confupdtype update_rule, confdeltype delete_rule, array_position(con.conkey,a.attnum) as ord, condeferrable, condeferred,
      pg_get_constraintdef(con.oid) as constraint_def
      from pg_attribute a
      join pg_constraint con on con.conrelid = a.attrelid AND a.attnum = ANY (con.conkey)
      join pg_attribute af on af.attnum = con.confkey[array_position(con.conkey,a.attnum)] AND af.attrelid = con.confrelid
      join pg_namespace nsp1 on nsp1.oid = con.connamespace
      join pg_class cls1 on cls1.oid = con.conrelid
      join pg_class cls2 on cls2.oid = confrelid
      join pg_namespace nsp2 on nsp2.oid = cls2.relnamespace
      where (${[...tablesBySchemas.entries()].map(([schema, tables]) => `(cls1.relname in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(',')}) and nsp1.nspname = ${this.platform.quoteValue(schema)})`).join(' or ')})
      and confrelid > 0
      and con.conparentid = 0
      order by nsp1.nspname, cls1.relname, constraint_name, ord`;

    const allFks = await connection.execute<any[]>(sql, [], 'all', ctx);
    const ret = {} as Dictionary;

    function mapReferentialIntegrity(value: string, def: string) {
      const match = ['n', 'd'].includes(value) && /ON DELETE (SET (NULL|DEFAULT) \(.*?\))/.exec(def);

      if (match) {
        return match[1];
      }

      /* v8 ignore next */
      switch (value) {
        case 'r':
          return 'RESTRICT';
        case 'c':
          return 'CASCADE';
        case 'n':
          return 'SET NULL';
        case 'd':
          return 'SET DEFAULT';
        case 'a':
        default:
          return 'NO ACTION';
      }
    }

    for (const fk of allFks) {
      fk.update_rule = mapReferentialIntegrity(fk.update_rule, fk.constraint_def);
      fk.delete_rule = mapReferentialIntegrity(fk.delete_rule, fk.constraint_def);

      if (fk.condeferrable) {
        fk.defer_mode = fk.condeferred ? DeferMode.INITIALLY_DEFERRED : DeferMode.INITIALLY_IMMEDIATE;
      }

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

  async getNativeEnumDefinitions(
    connection: AbstractSqlConnection,
    schemas: string[],
    ctx?: Transaction,
  ): Promise<Dictionary<{ name: string; schema?: string; items: string[] }>> {
    const uniqueSchemas = Utils.unique(schemas);
    const res = await connection.execute(
      `select t.typname as enum_name, n.nspname as schema_name, array_remove(array_agg(e.enumlabel order by e.enumsortorder), null) as enum_value
        from pg_type t
        left join pg_enum e on t.oid = e.enumtypid
        join pg_catalog.pg_namespace n on n.oid = t.typnamespace
        where t.typtype = 'e' and n.nspname in (${Array(uniqueSchemas.length).fill('?').join(', ')})
        group by t.typname, n.nspname
        order by n.nspname, t.typname`,
      uniqueSchemas,
      'all',
      ctx,
    );

    return res.reduce((o, row) => {
      let name = row.enum_name;

      if (row.schema_name && row.schema_name !== this.platform.getDefaultSchemaName()) {
        name = row.schema_name + '.' + name;
      }

      let items = row.enum_value;
      if (!Array.isArray(items)) {
        items = this.platform.unmarshallArray(row.enum_value);
      }

      o[name] = {
        name: row.enum_name,
        schema: row.schema_name,
        items,
      };

      return o;
    }, {});
  }

  override getCreateNativeEnumSQL(name: string, values: unknown[], schema?: string): string {
    if (schema && schema !== this.platform.getDefaultSchemaName()) {
      name = schema + '.' + name;
    }

    return `create type ${this.quote(name)} as enum (${values.map(value => this.platform.quoteValue(value)).join(', ')})`;
  }

  override getDropNativeEnumSQL(name: string, schema?: string): string {
    if (schema && schema !== this.platform.getDefaultSchemaName()) {
      name = schema + '.' + name;
    }

    return `drop type ${this.quote(name)}`;
  }

  override getAlterNativeEnumSQL(
    name: string,
    schema?: string,
    value?: string,
    items?: string[],
    oldItems?: string[],
  ): string {
    if (schema && schema !== this.platform.getDefaultSchemaName()) {
      name = schema + '.' + name;
    }

    let suffix = '';

    if (items && value && oldItems) {
      const position = items.indexOf(value);

      if (position > 0) {
        suffix = ` after ${this.platform.quoteValue(items[position - 1])}`;
      } else if (items.length > 1 && oldItems.length > 0) {
        suffix = ` before ${this.platform.quoteValue(oldItems[0])}`;
      }
    }

    return `alter type ${this.quote(name)} add value if not exists ${this.platform.quoteValue(value)}${suffix}`;
  }

  private getEnumDefinitions(checks: CheckDef[], columns: Column[]): Dictionary<string[]> {
    return checks.reduce(
      (o, item) => {
        // check constraints are defined as one of:
        // `CHECK ((type = ANY (ARRAY['local'::text, 'global'::text])))`
        // `CHECK (("columnName" = ANY (ARRAY['local'::text, 'global'::text])))`
        // `CHECK (((enum_test)::text = ANY ((ARRAY['a'::character varying, 'b'::character varying, 'c'::character varying])::text[])))`
        // `CHECK ((("enumTest")::text = ANY ((ARRAY['a'::character varying, 'b'::character varying, 'c'::character varying])::text[])))`
        // `CHECK ((type = 'a'::text))`
        const m1 =
          item.definition?.match(/check \(\(\("?(\w+)"?\)::/i) || item.definition?.match(/check \(\("?(\w+)"? = /i);
        // the single-value form must compare against a quoted literal (`= 'a'::text`); anything else
        // (e.g. a JSON `->>` extraction like `name = data->>'name'`) is not an enum constraint
        const m2 =
          item.definition?.match(/\(array\[(.*)]\)/i) || item.definition?.match(/ = ('(?:[^']|'')*'::[\w ]+)\)/i);

        // enums with string items are emulated with a check, a check like `delta in (1, -1)` on a number is a plain one
        const column = columns.find(c => c.name === item.columnName);
        const numeric =
          column != null &&
          (this.platform.isNumericColumn(column.mappedType) ||
            [DecimalType, FloatType, DoubleType].some(t => column.mappedType instanceof t));

        if (item.columnName && m1 && m2 && !numeric) {
          /* v8 ignore next */
          const parts = m2[1].match(/('(?:[^']|'')*'::\w[\w ]*)/g) ?? m2[1].split(',');
          let items = parts.map((item: string) => /^\(?'((?:[^']|'')*)'/.exec(item.trim())?.[1]?.replace(/''/g, "'"));

          items = items.filter(item => item !== undefined);

          if (items.length > 0) {
            o[item.columnName] = items as string[];
            // kept to compare with a plain check of the same values, e.g. `kind = 'manual'` is stored like a single item enum
            item.introspectedExpression = item.expression as string;
            item.expression = this.platform.getEnumCheckConstraintExpression(item.columnName, items as string[]);
            item.definition = `check (${item.expression})`;
          }
        }

        return o;
      },
      {} as Dictionary<string[]>,
    );
  }

  protected override getCollateSQL(collation: string): string {
    return `collate ${this.platform.quoteCollation(collation)}`;
  }

  override createTableColumn(column: Column, table: DatabaseTable): string | undefined {
    const pk = table.getPrimaryKey();
    const compositePK = pk?.composite;
    const primaryKey = !this.hasNonDefaultPrimaryKeyName(table);
    const col = [this.quote(column.name)];

    if (column.autoincrement && !column.generated && !compositePK) {
      col.push(column.mappedType.getColumnType({ autoincrement: true } as EntityProperty, this.platform));
    } else {
      let columnType = column.type;

      if (column.nativeEnumName) {
        const parts = column.type.split('.');

        if (parts.length === 2 && parts[0] === '*') {
          columnType = `${table.schema}.${parts[1]}`;
        } else if (parts.length === 1) {
          columnType = this.getTableName(column.type, table.schema);
        }

        if (columnType.endsWith('[]')) {
          columnType = this.quote(columnType.substring(0, columnType.length - 2)) + '[]';
        } else {
          columnType = this.quote(columnType);
        }
      }

      const sequenceOptions = this.getSequenceOptionsSQL(column);
      const generated =
        sequenceOptions && /^(by default as )?identity$/.test(column.generated ?? '')
          ? `${column.generated} (${sequenceOptions})`
          : column.generated;

      if (generated?.startsWith('by default as identity')) {
        columnType += ` generated ${generated}`;
      } else if (generated) {
        columnType += ` generated always as ${generated}`;
      }

      col.push(columnType);

      Utils.runIfNotEmpty(() => col.push(this.getCollateSQL(column.collation!)), column.collation);
      Utils.runIfNotEmpty(() => col.push('null'), column.nullable);
      Utils.runIfNotEmpty(() => col.push('not null'), !column.nullable);
    }

    if (column.autoincrement && !compositePK) {
      Utils.runIfNotEmpty(() => col.push('primary key'), primaryKey && column.primary);
    }

    const useDefault = column.default != null && column.default !== 'null' && !column.autoincrement;
    Utils.runIfNotEmpty(() => col.push(`default ${column.default}`), useDefault);

    return col.join(' ');
  }

  /**
   * Adding partitioning to an existing table (or changing an existing definition) can't be done in place in
   * PostgreSQL, so we rebuild it: park the original table in a temp schema (its indexes/constraints/sequences
   * move with it, freeing the names), create the new partitioned table, copy the data across, and restore the
   * foreign keys that pointed at it. In safe mode the original table is kept in the temp schema for manual
   * verification; otherwise the temp schema is dropped at the end.
   */
  override getPartitioningRebuildSQL(
    rebuilds: { diff: TableDifference; inboundForeignKeys: { table: DatabaseTable; foreignKey: ForeignKey }[] }[],
    safe: boolean,
  ): string[] {
    if (rebuilds.length === 0) {
      return [];
    }

    const tmpSchema = 'mikro_orm_partition_swap';
    const ret: string[] = [];
    ret.push(
      `-- WARNING: changing partitioning rebuilds the table by copying all rows into a new partitioned table under an exclusive lock.`,
    );
    ret.push(`-- Review for data volume, locking and downtime before running.`);
    ret.push(`create schema if not exists ${this.quote(tmpSchema)}`);

    for (const { diff, inboundForeignKeys } of rebuilds) {
      const table = diff.toTable;
      const parked = `${this.quote(tmpSchema)}.${this.quote(table.name)}`;

      // drop foreign keys that reference this table so it can be parked and replaced
      for (const { table: localTable, foreignKey } of inboundForeignKeys) {
        ret.push(`alter table ${localTable.getQuotedName()} drop constraint ${this.quote(foreignKey.constraintName)}`);
      }

      // move the existing table out of the way; its indexes/constraints/sequences travel with it
      ret.push(`alter table ${table.getQuotedName()} set schema ${this.quote(tmpSchema)}`);

      // child partitions are separate tables that don't move with the parent — park them too so their
      // names are free for the new partitions
      for (const partition of diff.fromTable.getPartitioning()?.partitions ?? []) {
        const partitionName = this.quoteTableName(partition.name, partition.schema ?? table.schema);
        ret.push(`alter table ${partitionName} set schema ${this.quote(tmpSchema)}`);
      }

      // create the new partitioned table (+ partitions, indexes, checks)
      this.append(ret, this.createTable(table, true));

      // recreate the table's own foreign keys and triggers (createTable emits them separately)
      if (this.options.createForeignKeyConstraints) {
        for (const foreignKey of Object.values(table.getForeignKeys())) {
          this.append(ret, this.createForeignKey(table, foreignKey));
        }
      }

      for (const trigger of table.getTriggers()) {
        this.append(ret, this.createTrigger(table, trigger));
      }

      // copy data for the columns that exist on both sides
      const fromColumns = new Set(diff.fromTable.getColumns().map(col => col.name));
      const columns = table
        .getColumns()
        .filter(col => fromColumns.has(col.name))
        .map(col => this.quote(col.name))
        .join(', ');
      ret.push(`insert into ${table.getQuotedName()} (${columns}) select ${columns} from ${parked}`);

      // restore the inbound foreign keys against the new table
      for (const { table: localTable, foreignKey } of inboundForeignKeys) {
        this.append(ret, this.createForeignKey(localTable, foreignKey));
      }

      // re-enable row level security and recreate the policies (createTable skips them during a rebuild);
      // emitted after the data copy so `force row level security` can't block the owner's insert
      this.append(ret, this.getRlsCreateSQL(table));

      // with `ignorePolicies`, hand-written policies (and the RLS flags they imply) may exist only on the
      // introspected side — recreate them verbatim, or the rebuild would silently strip them
      if (this.options.ignorePolicies) {
        if (diff.fromTable.rlsEnabled && !table.rlsEnabled) {
          ret.push(`alter table ${table.getQuotedName()} enable row level security`);
        }

        if (diff.fromTable.rlsForced && !table.rlsForced) {
          ret.push(`alter table ${table.getQuotedName()} force row level security`);
        }

        for (const policy of diff.fromTable.getPolicies()) {
          if (!table.hasPolicy(policy.name)) {
            ret.push(this.createPolicy(table, policy));
          }
        }
      }
    }

    if (safe) {
      ret.push(
        `-- safe mode: original tables kept in schema "${tmpSchema}"; drop that schema manually once the data is verified`,
      );
    } else {
      ret.push(`drop schema if exists ${this.quote(tmpSchema)} cascade`);
    }

    return ret;
  }

  override getPreAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    const ret: string[] = [];

    const parts = tableDiff.name.split('.');
    const tableName = parts.pop()!;
    const schemaName = parts.pop();
    /* v8 ignore next */
    const name =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;
    const quotedName = this.quote(name);

    // detect that the column was an enum before and remove the check constraint in such case here
    const changedEnums = Object.values(tableDiff.changedColumns).filter(
      col => col.fromColumn.mappedType instanceof EnumType,
    );

    for (const col of changedEnums) {
      if (!col.fromColumn.nativeEnumName && col.column.nativeEnumName && col.fromColumn.default) {
        ret.push(`alter table ${quotedName} alter column ${this.quote(col.column.name)} drop default`);
      }

      if (col.fromColumn.nativeEnumName && !col.column.nativeEnumName && col.fromColumn.default) {
        ret.push(`alter table ${quotedName} alter column ${this.quote(col.column.name)} drop default`);
      }
    }

    // changing uuid column type requires to cast it to text first
    const uuids = Object.values(tableDiff.changedColumns).filter(
      col => col.changedProperties.has('type') && col.fromColumn.type === 'uuid',
    );

    for (const col of uuids) {
      ret.push(
        `alter table ${quotedName} alter column ${this.quote(col.column.name)} type text using (${this.quote(col.column.name)}::text)`,
      );
    }

    for (const { column, fromColumn } of Object.values(tableDiff.changedColumns).filter(diff =>
      diff.changedProperties.has('autoincrement'),
    )) {
      if (!column.autoincrement && column.default == null && !this.isIdentity(fromColumn)) {
        ret.push(`alter table ${quotedName} alter column ${this.quote(column.name)} drop default`);
      }
    }

    // an identity change swaps the value generator in place, the new one is added in `getPostAlterTable`
    for (const { column, fromColumn } of Object.values(tableDiff.changedColumns).filter(diff =>
      this.isIdentityChange(diff),
    )) {
      if (this.isIdentity(fromColumn)) {
        ret.push(`alter table ${quotedName} alter column ${this.quote(column.name)} drop identity`);
      } else if (fromColumn.autoincrement) {
        const seqName = this.platform.getIndexName(tableName, [column.name], 'sequence');
        ret.push(`alter table ${quotedName} alter column ${this.quote(column.name)} drop default`);
        const byName = `drop sequence if exists ${this.quote(name.slice(0, -tableName.length) + seqName)}`;
        const owned = `pg_get_serial_sequence(${this.platform.quoteValue(quotedName)}, ${this.platform.quoteValue(column.name)})`;
        // the owned sequence keeps its original name when the table gets renamed
        ret.push(
          `do $$ begin execute coalesce('drop sequence ' || ${owned}, ${this.platform.quoteValue(byName)}); end $$`,
        );
      }
    }

    return ret;
  }

  override castColumn(name: string, type: string): string {
    if (type === 'uuid') {
      type = 'text::uuid';
    }

    return ` using (${this.quote(name)}::${type})`;
  }

  override dropForeignKey(tableName: string, constraintName: string): string {
    return `alter table ${this.quote(tableName)} drop constraint ${this.quote(constraintName)}`;
  }

  override getPostAlterTable(tableDiff: TableDifference, safe: boolean): string[] {
    const ret: string[] = [];
    const parts = tableDiff.name.split('.');
    const tableName = parts.pop()!;
    const schemaName = parts.pop();
    /* v8 ignore next */
    const name =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;
    const quotedName = this.quote(name);

    // detect that the column was an enum before and remove the check constraint in such a case here
    const changedEnums = Object.values(tableDiff.changedColumns).filter(
      col => col.fromColumn.mappedType instanceof EnumType,
    );

    for (const col of changedEnums) {
      if (!col.fromColumn.nativeEnumName && col.column.nativeEnumName && col.column.default) {
        ret.push(
          `alter table ${quotedName} alter column ${this.quote(col.column.name)} set default ${col.column.default}`,
        );
      }

      if (col.fromColumn.nativeEnumName && !col.column.nativeEnumName && col.column.default) {
        ret.push(
          `alter table ${quotedName} alter column ${this.quote(col.column.name)} set default ${col.column.default}`,
        );
      }
    }

    for (const diff of Object.values(tableDiff.changedColumns)) {
      const column = diff.column;
      const col = this.quote(column.name);

      if (this.isIdentityChange(diff) && this.isIdentity(column)) {
        const generated = (column.generated!.startsWith('by default') ? '' : 'always as ') + column.generated;
        const seq = `pg_get_serial_sequence(${this.platform.quoteValue(quotedName)}, ${this.platform.quoteValue(column.name)})`;
        ret.push(`alter table ${quotedName} alter column ${col} add generated ${generated}`);
        ret.push(`select setval(${seq}, (select max(${col}) from ${quotedName}))`);
      } else if (this.isIdentityChange(diff) || diff.changedProperties.has('autoincrement')) {
        ret.push(...this.getAlterColumnAutoincrement(tableName, column, schemaName));
      }
    }

    return ret;
  }

  private isIdentity(column: Column): boolean {
    return /^(by default as )?identity\b/i.test(column.generated ?? '');
  }

  private isIdentityChange(diff: TableDifference['changedColumns'][string]): boolean {
    return (
      diff.changedProperties.has('generated') && (this.isIdentity(diff.fromColumn) || this.isIdentity(diff.column))
    );
  }

  override getAddColumnsSQL(table: DatabaseTable, columns: Column[]): string[] {
    const compositePK = table.getPrimaryKey()?.composite;
    const before: string[] = [];
    const after: string[] = [];
    const adds = columns.map(column => {
      const sequenceOptions = this.getSequenceOptionsSQL(column);

      if (!sequenceOptions || !column.autoincrement || column.generated) {
        return column;
      }

      // a `serial` column numbers the existing rows right away, so expand it to a sequence created with the options upfront
      const seqName = this.quote(
        this.getTableName(this.platform.getIndexName(table.name, [column.name], 'sequence'), table.schema),
      );
      before.push(`create sequence ${seqName} ${sequenceOptions}`);
      after.push(`alter sequence ${seqName} owned by ${table.getQuotedName()}.${this.quote(column.name)}`);

      // the expanded column has no inline `primary key`, which `alterTable` expects from an added autoincrement PK
      if (column.primary && !compositePK && !this.hasNonDefaultPrimaryKeyName(table)) {
        after.push(`alter table ${table.getQuotedName()} add primary key (${this.quote(column.name)})`);
      }

      return {
        ...column,
        type: column.mappedType.getColumnType({ autoincrement: false } as EntityProperty, this.platform),
        autoincrement: false,
        nullable: false,
        default: `nextval('${seqName}')`,
      };
    });

    return [...before, ...super.getAddColumnsSQL(table, adds), ...after];
  }

  private getAlterColumnAutoincrement(tableName: string, column: Column, schemaName?: string): string[] {
    const ret: string[] = [];
    /* v8 ignore next */
    const name =
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName;

    if (column.autoincrement) {
      const seqName = this.platform.getIndexName(tableName, [column.name], 'sequence');
      // the regclass text needs the quoted name too, otherwise postgres folds a mixed case name to lower case
      const seq = this.platform.quoteValue(this.quote(seqName));
      const sequenceOptions = this.getSequenceOptionsSQL(column);
      const { incrementBy = 1, startWith = incrementBy < 0 ? -1 : 1 } = column.sequence ?? {};
      const lastValue = `(select ${incrementBy < 0 ? 'min' : 'max'}(${this.quote(column.name)}) from ${this.quote(name)})`;
      ret.push(`create sequence if not exists ${this.quote(seqName)}${sequenceOptions ? ` ${sequenceOptions}` : ''}`);

      if (sequenceOptions) {
        // continue after the existing values, but never before the declared start
        ret.push(
          `select setval(${seq}, ${incrementBy < 0 ? 'least' : 'greatest'}(${lastValue} + ${incrementBy}, ${startWith}), false)`,
        );
      } else {
        ret.push(`select setval(${seq}, ${lastValue})`);
      }
      ret.push(`alter table ${this.quote(name)} alter column ${this.quote(column.name)} set default nextval(${seq})`);
    }

    return ret;
  }

  override getChangeColumnCommentSQL(tableName: string, to: Column, schemaName?: string): string {
    const name = this.quote(
      (schemaName && schemaName !== this.platform.getDefaultSchemaName() ? schemaName + '.' : '') + tableName,
    );
    const value = to.comment ? this.platform.quoteValue(to.comment) : 'null';
    return `comment on column ${name}.${this.quote(to.name)} is ${value}`;
  }

  override alterTableComment(table: DatabaseTable, comment?: string): string {
    return `comment on table ${table.getQuotedName()} is ${this.platform.quoteValue(comment ?? '')}`;
  }

  override normalizeExpression(expr: string): string {
    return expr.replace(/\binterval\s*'([^']*)'|'([^']*)'\s*::\s*interval\b/gi, (_, typed?: string, cast?: string) => {
      // `interval 'x'` and `'x'::interval` are the same literal and PostgreSQL always prints the cast form
      const literal = typed ?? cast!;
      return `'${normalizeIntervalLiteral(literal) ?? literal}'::interval`;
    });
  }

  /**
   * PostgreSQL prints `upper('x')` back as `upper('x'::text)` and `'a' || 'b'` as `('a'::text || 'b'::text)`.
   * String literals have to match exactly, casts on them, parentheses, case and whitespace are ignored.
   */
  override isSameDefaultExpression(from: string, to: string): boolean {
    const normalize = (expr: string) =>
      this.normalizeExpression(expr)
        .split(LITERAL_WITH_CAST_RE)
        // a space is left behind, so `f(x)` cannot turn into `fx`
        .map((part, idx) =>
          idx % 2
            ? part
            : part
                .toLowerCase()
                .replace(/[()\s]+/g, ' ')
                .replace(/ ?(,|::) ?/g, '$1'),
        )
        .join('')
        .trim();

    return normalize(from) === normalize(to);
  }

  override normalizeDefaultValue(defaultValue: string, length: number): string | number {
    if (!defaultValue || (typeof defaultValue as unknown) !== 'string') {
      return super.normalizeDefaultValue(defaultValue, length, PostgreSqlSchemaHelper.DEFAULT_VALUES);
    }

    const match = /^'(.*)'::(.*)$/s.exec(defaultValue);

    if (match) {
      // negative numbers are printed as a string with a cast, e.g. `'-0.1'::numeric`
      if (/^(integer|bigint|numeric)$/.test(match[2]) && Number.isFinite(+match[1])) {
        return match[1];
      }

      return `'${match[1]}'`;
    }

    return super.normalizeDefaultValue(defaultValue, length, PostgreSqlSchemaHelper.DEFAULT_VALUES);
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

  override getDatabaseExistsSQL(name: string): string {
    return `select 1 from pg_database where datname = '${name}'`;
  }

  override getDatabaseNotExistsError(dbName: string): string {
    return `database ${this.quote(dbName)} does not exist`;
  }

  override getManagementDbName(): string {
    return this.platform.getConfig().get('schemaGenerator', {} as Dictionary).managementDbName ?? 'postgres';
  }

  override disableForeignKeysSQL(): string {
    return `set session_replication_role = 'replica';`;
  }

  override enableForeignKeysSQL(): string {
    return `set session_replication_role = 'origin';`;
  }

  override getRenameIndexSQL(tableName: string, index: IndexDef, oldIndexName: string): string[] {
    oldIndexName = this.quote(oldIndexName);
    const keyName = this.quote(index.keyName);

    return [`alter index ${oldIndexName} rename to ${keyName}`];
  }

  override dropIndex(table: string, index: IndexDef, oldIndexName = index.keyName): string {
    if (index.primary || (index.unique && index.constraint)) {
      return `alter table ${this.quote(table)} drop constraint ${this.quote(oldIndexName)}`;
    }

    const [schemaName] = this.splitTableName(table);
    return `drop index ${this.quote(schemaName, oldIndexName)}`;
  }

  /**
   * Build the column list for a PostgreSQL index.
   */
  protected override getIndexColumns(index: IndexDef): string {
    return index.columnNames
      .map(name => {
        const col = index.columns?.find(c => c.name === name);
        let colDef = this.quote(name);

        // PostgreSQL supports collation with double quotes
        if (col?.collation) {
          colDef += ` collate ${this.quote(col.collation)}`;
        }

        // PostgreSQL supports sort order
        if (col?.sort) {
          colDef += ` ${col.sort}`;
        }

        // PostgreSQL supports NULLS FIRST/LAST
        if (col?.nulls) {
          colDef += ` nulls ${col.nulls}`;
        }

        return colDef;
      })
      .join(', ');
  }

  /** Non-default index access methods (gin, gist, brin, hash, ...), normalized to lower case. */
  override getIndexAccessMethod(index: IndexDef): string {
    // `fulltext` is a cross-dialect alias handled via `getFullTextIndexExpression`, not a pg access method
    if (typeof index.type !== 'string' || ['', 'btree', 'fulltext'].includes(index.type.toLowerCase())) {
      return '';
    }

    return index.type.toLowerCase();
  }

  /**
   * PostgreSQL-specific index options like fill factor.
   */
  protected override getCreateIndexSuffix(index: IndexDef): string {
    const withOptions: string[] = [];

    if (index.fillFactor != null) {
      withOptions.push(`fillfactor = ${index.fillFactor}`);
    }

    if (withOptions.length > 0) {
      return ` with (${withOptions.join(', ')})`;
    }

    return super.getCreateIndexSuffix(index);
  }

  private getIndexesSQL(tables: Table[]): string {
    return `select indrelid::regclass as table_name, ns.nspname as schema_name, relname as constraint_name, idx.indisunique as unique, idx.indisprimary as primary, contype, condeferrable, condeferred,
      array(
        select pg_get_indexdef(idx.indexrelid, k + 1, true)
        from generate_subscripts(idx.indkey, 1) as k
        order by k
      ) as index_def,
      pg_get_indexdef(idx.indexrelid) as expression,
      c.condeferrable as deferrable,
      c.condeferred as initially_deferred,
      i.reloptions,
      am.amname as index_type
      from pg_index idx
      join pg_class as i on i.oid = idx.indexrelid
      join pg_namespace as ns on i.relnamespace = ns.oid
      join pg_am as am on am.oid = i.relam
      left join pg_constraint as c on c.conname = i.relname and c.conrelid = idx.indrelid
      where indrelid in (${tables.map(t => `${this.platform.quoteValue(this.platform.quoteQualifiedName(t.table_name, t.schema_name))}::regclass`).join(', ')})
        and (c.contype is null or c.contype <> 'x')
      order by relname`;
  }

  private getChecksSQL(tablesBySchemas: Map<string | undefined, Table[]>): string {
    const checkFilter = [...tablesBySchemas.entries()]
      .map(
        ([schema, tables]) =>
          `ccu.table_name in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(',')}) and ccu.table_schema = ${this.platform.quoteValue(schema)}`,
      )
      .join(' or ');
    // EXCLUDE constraints don't appear in information_schema.constraint_column_usage, so the second
    // branch resolves the table from pg_class/pg_namespace directly.
    const excludeFilter = [...tablesBySchemas.entries()]
      .map(
        ([schema, tables]) =>
          `cls.relname in (${tables.map(t => this.platform.quoteValue(t.table_name)).join(',')}) and nsp.nspname = ${this.platform.quoteValue(schema)}`,
      )
      .join(' or ');
    return `select ccu.table_name as table_name, ccu.table_schema as schema_name, pgc.conname as name, conrelid::regclass as table_from, ccu.column_name as column_name, pg_get_constraintdef(pgc.oid) as expression
      from pg_constraint pgc
      join pg_namespace nsp on nsp.oid = pgc.connamespace
      join pg_class cls on pgc.conrelid = cls.oid
      join information_schema.constraint_column_usage ccu on pgc.conname = ccu.constraint_name and nsp.nspname = ccu.constraint_schema and cls.relname = ccu.table_name
      where pgc.contype = 'c' and (${checkFilter})
      union all
      select cls.relname as table_name, nsp.nspname as schema_name, pgc.conname as name, conrelid::regclass as table_from, null as column_name, pg_get_constraintdef(pgc.oid) as expression
      from pg_constraint pgc
      join pg_namespace nsp on nsp.oid = pgc.connamespace
      join pg_class cls on pgc.conrelid = cls.oid
      where pgc.contype = 'x' and (${excludeFilter})
      order by schema_name, table_name, name, column_name`;
  }

  override inferLengthFromColumnType(type: string): number | undefined {
    const match = /^(\w+(?:\s+\w+)*)\s*(?:\(\s*(\d+)\s*\)|$)/.exec(type);

    if (!match) {
      return;
    }

    if (!match[2]) {
      switch (match[1]) {
        case 'character varying':
        case 'varchar':
        case 'bpchar':
          return -1;
        case 'char':
        case 'character':
          return 1;
        case 'interval':
        case 'time':
        case 'timestamp':
        case 'timestamptz':
          return this.platform.getDefaultDateTimeLength();
      }
      return;
    }

    return +match[2];
  }
}
