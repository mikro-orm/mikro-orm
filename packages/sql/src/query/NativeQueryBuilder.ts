import {
  type Dictionary,
  isRaw,
  LockMode,
  type QueryFlag,
  raw,
  type RawQueryFragment,
  type Subquery,
  SUBQUERY_BRAND,
  Utils,
} from '@mikro-orm/core';
import { QueryType } from './enums.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';

/** Options for Common Table Expression (CTE) definitions. */
export interface CteOptions {
  /** Column names for the CTE. */
  columns?: string[];
  /** PostgreSQL: MATERIALIZED / NOT MATERIALIZED */
  materialized?: boolean;
}

interface CteClause extends CteOptions {
  name: string;
  sql: string;
  params: unknown[];
  recursive?: boolean;
}

interface Options {
  tableName?: string | RawQueryFragment;
  indexHint?: string;
  select?: (string | RawQueryFragment)[];
  distinct?: boolean;
  distinctOn?: string[];
  joins?: { sql: string; params: unknown[] }[];
  groupBy?: (string | RawQueryFragment)[];
  where?: { sql: string; params: unknown[] };
  having?: { sql: string; params: unknown[] };
  orderBy?: string;
  limit?: number;
  offset?: number;
  data?: Dictionary;
  insertSubQuery?: { sql: string; params: unknown[]; columns: string[] };
  onConflict?: OnConflictClause;
  lockMode?: LockMode;
  lockTables?: string[];
  returning?: (string | RawQueryFragment | [name: string, type: unknown])[];
  comment?: string[];
  hintComment?: string[];
  flags?: Set<QueryFlag>;
  wrap?: [prefix: string, suffix: string];
  ctes?: CteClause[];
}

/** Options for specifying the target table in FROM/INTO clauses. */
export interface TableOptions {
  schema?: string;
  indexHint?: string;
  alias?: string;
}

interface OnConflictClause {
  fields: string[] | RawQueryFragment;
  ignore?: boolean;
  merge?: Dictionary | (string | RawQueryFragment)[];
  where?: { sql: string; params: unknown[] };
  version?: { field: string; timestamp?: string };
}

/** @internal */
export class NativeQueryBuilder implements Subquery {
  declare readonly __subquery: true;
  protected type?: QueryType;
  protected parts: string[] = [];
  protected params: unknown[] = [];
  protected options: Options = {};
  /** Literal emitted as `limit` for offset-only queries, for dialects that reject `offset` without `limit`. */
  protected readonly noLimit?: string;
  /** the table name or alias usable as a column qualifier (without the alias definition or index hint) */
  #tableQualifier?: string;

  constructor(protected readonly platform: AbstractSqlPlatform) {}

  select(fields: string | RawQueryFragment | (string | RawQueryFragment)[]): this {
    this.type = QueryType.SELECT;
    this.options.select ??= [];
    this.options.select.push(...Utils.asArray(fields));
    return this;
  }

  count(fields: string | RawQueryFragment | (string | RawQueryFragment)[] = '*', distinct?: boolean): this {
    this.type = QueryType.COUNT;
    this.options.select = Utils.asArray(fields);
    this.options.distinct = distinct;
    return this;
  }

  into(tableName: string | RawQueryFragment | NativeQueryBuilder, options?: TableOptions): this {
    return this.from(tableName, options);
  }

  from(tableName: string | RawQueryFragment | NativeQueryBuilder, options?: TableOptions): this {
    if (tableName instanceof NativeQueryBuilder) {
      tableName = tableName.toRaw();
    }

    if (typeof tableName === 'string') {
      const asKeyword = this.platform.usesAsKeyword() ? ' as ' : ' ';
      const alias = options?.alias ? `${asKeyword}${this.platform.quoteIdentifier(options.alias)}` : '';
      const schema =
        options?.schema && options.schema !== this.platform.getDefaultSchemaName() ? `${options.schema}.` : '';
      this.#tableQualifier = options?.alias
        ? this.platform.quoteIdentifier(options.alias)
        : this.quote(schema + tableName);
      tableName = this.quote(schema + tableName) + alias;
    } else {
      this.#tableQualifier = undefined;
    }

    this.options.tableName = tableName;
    this.options.indexHint = options?.indexHint;

    return this;
  }

  where(sql: string, params: unknown[]): this {
    this.options.where = { sql, params };
    return this;
  }

  having(sql: string, params: unknown[]): this {
    this.options.having = { sql, params };
    return this;
  }

  groupBy(groupBy: (string | RawQueryFragment)[]): this {
    this.options.groupBy = groupBy;
    return this;
  }

  join(sql: string, params: unknown[]): this {
    this.options.joins ??= [];
    this.options.joins.push({ sql, params });
    return this;
  }

  orderBy(orderBy: string): this {
    this.options.orderBy = orderBy;
    return this;
  }

  /**
   * The sub-query is compiled eagerly at call time — later mutations to the
   * sub-query builder will not be reflected in this CTE.
   */
  with(name: string, query: NativeQueryBuilder | RawQueryFragment, options?: CteOptions): this {
    return this.addCte(name, query, options);
  }

  /**
   * Adds a recursive CTE (`WITH RECURSIVE` on PostgreSQL/MySQL/SQLite, plain `WITH` on MSSQL).
   * The sub-query is compiled eagerly — later mutations will not be reflected.
   */
  withRecursive(name: string, query: NativeQueryBuilder | RawQueryFragment, options?: CteOptions): this {
    return this.addCte(name, query, options, true);
  }

  private addCte(
    name: string,
    query: NativeQueryBuilder | RawQueryFragment,
    options?: CteOptions,
    recursive?: boolean,
  ) {
    this.options.ctes ??= [];

    if (this.options.ctes.some(cte => cte.name === name)) {
      throw new Error(`CTE with name '${name}' already exists`);
    }

    const { sql, params } =
      query instanceof NativeQueryBuilder ? query.compile() : { sql: query.sql, params: [...query.params] };
    this.options.ctes.push({
      name,
      sql,
      params,
      recursive,
      columns: options?.columns,
      materialized: options?.materialized,
    });
    return this;
  }

  toString(): string {
    const { sql, params } = this.compile();
    return this.platform.formatQuery(sql, params);
  }

  compile(): { sql: string; params: unknown[] } {
    if (!this.type) {
      throw new Error('No query type provided');
    }

    this.parts.length = 0;
    this.params.length = 0;

    if (this.options.comment) {
      this.parts.push(...this.options.comment.map(comment => `/* ${comment} */`));
    }

    this.compileCtes();

    switch (this.type) {
      case QueryType.SELECT:
      case QueryType.COUNT:
        this.compileSelect();
        break;
      case QueryType.INSERT:
        this.compileInsert();
        break;
      case QueryType.UPDATE:
        this.compileUpdate();
        break;
      case QueryType.DELETE:
        this.compileDelete();
        break;
      case QueryType.TRUNCATE:
        this.compileTruncate();
        break;
    }

    this.addOnConflictClause();

    if (this.options.returning && this.platform.usesReturningStatement()) {
      const fields = this.options.returning.map(field => this.quote(field as string));
      this.parts.push(`returning ${fields.join(', ')}`);
    }

    this.addLockClause();

    return this.combineParts();
  }

  protected addLockClause() {
    if (!this.options.lockMode) {
      return;
    }

    if (
      [LockMode.PESSIMISTIC_READ, LockMode.PESSIMISTIC_PARTIAL_READ, LockMode.PESSIMISTIC_READ_OR_FAIL].includes(
        this.options.lockMode,
      )
    ) {
      this.parts.push('for share');
    }

    if (
      [LockMode.PESSIMISTIC_WRITE, LockMode.PESSIMISTIC_PARTIAL_WRITE, LockMode.PESSIMISTIC_WRITE_OR_FAIL].includes(
        this.options.lockMode,
      )
    ) {
      this.parts.push('for update');
    }

    if (this.options.lockTables?.length) {
      const fields = this.options.lockTables.map(field => this.quote(field));
      this.parts.push(`of ${fields.join(', ')}`);
    }

    if ([LockMode.PESSIMISTIC_PARTIAL_READ, LockMode.PESSIMISTIC_PARTIAL_WRITE].includes(this.options.lockMode)) {
      this.parts.push('skip locked');
    }

    if ([LockMode.PESSIMISTIC_READ_OR_FAIL, LockMode.PESSIMISTIC_WRITE_OR_FAIL].includes(this.options.lockMode)) {
      this.parts.push('nowait');
    }
  }

  protected addOnConflictClause() {
    const clause = this.options.onConflict;

    if (!clause) {
      return;
    }

    this.parts.push('on conflict');

    if (isRaw(clause.fields)) {
      this.parts.push(clause.fields.sql);
      this.params.push(...clause.fields.params);
    } else if (clause.fields.length > 0) {
      const fields = clause.fields.map(field => this.quote(field));
      this.parts.push(`(${fields.join(', ')})`);
    }

    if (clause.ignore) {
      this.parts.push('do nothing');
    }

    if (Utils.isObject(clause.merge)) {
      this.parts.push('do update set');
      const fields = Object.keys(clause.merge).map(field => {
        this.params.push((clause.merge as Dictionary)[field]);
        return `${this.quote(field)} = ?`;
      });
      this.parts.push(this.joinVersionMerge(clause, fields, Object.keys(clause.merge)));
    } else if (clause.merge) {
      this.parts.push('do update set');

      if ((clause.merge as string[]).length) {
        const fields = (clause.merge as string[]).map(field => `${this.quote(field)} = excluded.${this.quote(field)}`);
        this.parts.push(this.joinVersionMerge(clause, fields, clause.merge as string[]));
      } else {
        const dataAsArray = Utils.asArray(this.options.data);
        const keys = Object.keys(dataAsArray[0]);
        const fields = keys.map(field => `${this.quote(field)} = excluded.${this.quote(field)}`);
        this.parts.push(this.joinVersionMerge(clause, fields, keys));
      }
    }

    if (clause.where) {
      this.parts.push(`where ${clause.where.sql}`);
      this.params.push(...clause.where.params);
    }
  }

  protected joinVersionMerge(clause: OnConflictClause, parts: string[], merged: unknown[]): string {
    if (clause.version && !merged.includes(clause.version.field)) {
      const field = this.quote(clause.version.field);
      // the existing row's version, as the `version + 1` of an update (a bare column is ambiguous with `excluded`)
      parts = [
        ...parts,
        `${field} = ${clause.version.timestamp ?? `${this.#tableQualifier ?? this.getTableName()}.${field} + 1`}`,
      ];
    }

    return parts.join(', ');
  }

  protected combineParts(): { sql: string; params: unknown[] } {
    let sql = this.parts.join(' ');

    if (this.options.wrap) {
      const [a, b] = this.options.wrap;
      sql = `${a}${sql}${b}`;
    }

    return { sql, params: this.params };
  }

  limit(limit: number): this {
    this.options.limit = limit;
    return this;
  }

  offset(offset: number): this {
    this.options.offset = offset;
    return this;
  }

  insert(data: Dictionary): this {
    this.type = QueryType.INSERT;
    this.options.data = data;
    return this;
  }

  insertSelect(columns: string[], subQuery: NativeQueryBuilder | RawQueryFragment): this {
    this.type = QueryType.INSERT;
    const { sql, params } =
      subQuery instanceof NativeQueryBuilder ? subQuery.compile() : { sql: subQuery.sql, params: [...subQuery.params] };
    this.options.insertSubQuery = { sql, params, columns: columns.map(c => this.quote(c)) };
    return this;
  }

  update(data: Dictionary): this {
    this.type = QueryType.UPDATE;
    this.options.data ??= {};
    Object.assign(this.options.data, data);

    return this;
  }

  delete(): this {
    this.type = QueryType.DELETE;
    return this;
  }

  truncate(): this {
    this.type = QueryType.TRUNCATE;
    return this;
  }

  distinct(): this {
    this.options.distinct = true;
    return this;
  }

  distinctOn(fields: string[]): this {
    this.options.distinctOn = fields;
    return this;
  }

  onConflict(options: OnConflictClause): OnConflictClause {
    this.options.onConflict = options;
    return options;
  }

  returning(fields?: (string | RawQueryFragment | [name: string, type: unknown])[]): this {
    this.options.returning = fields;
    return this;
  }

  lockMode(lockMode: LockMode, lockTables?: string[]): this {
    this.options.lockMode = lockMode;
    this.options.lockTables = lockTables;
    return this;
  }

  comment(comment: string | string[]): this {
    this.options.comment ??= [];
    this.options.comment.push(...this.validateComments(comment));
    return this;
  }

  hintComment(comment: string | string[]): this {
    this.options.hintComment ??= [];
    this.options.hintComment.push(...this.validateComments(comment));
    return this;
  }

  /** Comments are interpolated verbatim, so a terminator or a `?` placeholder inside one would corrupt the query. */
  private validateComments(comment: string | string[]): string[] {
    const comments = Utils.asArray(comment);
    const invalid = comments.find(c => c.includes('/*') || c.includes('*/') || c.includes('?'));

    if (invalid != null) {
      throw new Error(`Query comments cannot contain '/*', '*/' or '?', got: '${invalid}'`);
    }

    return comments;
  }

  setFlags(flags: Set<QueryFlag>): this {
    this.options.flags = flags;
    return this;
  }

  clear(clause: keyof Options): this {
    delete this.options[clause];
    return this;
  }

  wrap(prefix: string, suffix: string): this {
    this.options.wrap = [prefix, suffix];
    return this;
  }

  as(alias: string): this {
    this.wrap('(', `) as ${this.platform.quoteIdentifier(alias)}`);
    return this;
  }

  toRaw(): RawQueryFragment {
    const { sql, params } = this.compile();
    return raw(sql, params);
  }

  protected compileSelect() {
    const wrapCountSubquery = this.needsCountSubquery();

    if (wrapCountSubquery) {
      this.parts.push(`select count(*) as ${this.quote('count')} from (`);
    }

    this.parts.push('select');
    this.addHintComment();
    this.parts.push(`${this.getFields(wrapCountSubquery)} from ${this.getTableName()}`);

    if (this.options.joins) {
      for (const join of this.options.joins) {
        this.parts.push(join.sql);
        this.params.push(...join.params);
      }
    }

    if (this.options.where?.sql.trim()) {
      this.parts.push(`where ${this.options.where.sql}`);
      this.options.where.params.forEach(p => this.params.push(p));
    }

    if (this.options.groupBy) {
      const fields = this.options.groupBy.map(field => this.quote(field));
      this.parts.push(`group by ${fields.join(', ')}`);
    }

    if (this.options.having?.sql.trim()) {
      this.parts.push(`having ${this.options.having.sql}`);
      this.params.push(...this.options.having.params);
    }

    if (!wrapCountSubquery) {
      if (this.options.orderBy) {
        this.parts.push(`order by ${this.options.orderBy}`);
      }

      if (this.options.limit != null) {
        this.parts.push(`limit ?`);
        this.params.push(this.options.limit);
      } else if (this.options.offset != null && this.noLimit) {
        this.parts.push(`limit ${this.noLimit}`);
      }

      if (this.options.offset != null) {
        this.parts.push(`offset ?`);
        this.params.push(this.options.offset);
      }
    }

    if (wrapCountSubquery) {
      const asKeyword = this.platform.usesAsKeyword() ? ' as ' : ' ';
      this.parts.push(`)${asKeyword}${this.quote('dcnt')}`);
    }
  }

  /** Whether this COUNT query needs a subquery wrapper: multi-column distinct, or `distinct on` (keeps the null group). */
  protected needsCountSubquery(): boolean {
    return (
      this.type === QueryType.COUNT &&
      !!this.options.distinct &&
      ((this.options.select!.length > 1 && !this.platform.supportsMultiColumnCountDistinct()) ||
        !!this.options.distinctOn)
    );
  }

  protected getFields(countSubquery?: boolean): string {
    if (!this.options.select || this.options.select.length === 0) {
      throw new Error('No fields selected');
    }

    let fields = this.options.select.map(field => this.quote(field)).join(', ');

    // count subquery emits just `distinct col1, col2` — the outer wrapper adds count(*)
    if (countSubquery) {
      return `distinct ${fields}`;
    }

    if (this.options.distinct) {
      fields = `distinct ${fields}`;
    } else if (this.options.distinctOn) {
      fields = `distinct on (${this.options.distinctOn.map(field => this.quote(field)).join(', ')}) ${fields}`;
    }

    if (this.type === QueryType.COUNT) {
      fields = `count(${fields}) as ${this.quote('count')}`;
    }

    return fields;
  }

  protected compileInsert() {
    if (!this.options.data && !this.options.insertSubQuery) {
      throw new Error('No data provided');
    }

    this.parts.push('insert');
    this.addHintComment();
    this.parts.push(`into ${this.getTableName()}`);

    if (this.options.insertSubQuery) {
      if (this.options.insertSubQuery.columns.length) {
        this.parts.push(`(${this.options.insertSubQuery.columns.join(', ')})`);
      }

      this.addOutputClause('inserted');
      this.parts.push(this.options.insertSubQuery.sql);
      this.params.push(...this.options.insertSubQuery.params);
      return;
    }

    if (Object.keys(this.options.data!).length === 0) {
      this.addOutputClause('inserted');
      this.parts.push('default values');
      return;
    }

    const parts = this.processInsertData();
    this.parts.push(parts.join(', '));
  }

  protected addOutputClause(type: 'inserted' | 'deleted') {
    if (this.options.returning && this.platform.usesOutputStatement()) {
      const fields = this.options.returning.map(field => `${type}.${this.quote(field as string)}`);
      this.parts.push(`output ${fields.join(', ')}`);
    }
  }

  protected processInsertData(): string[] {
    const dataAsArray = Utils.asArray(this.options.data);
    const keys =
      dataAsArray.length > 1 ? [...new Set(dataAsArray.flatMap(row => Object.keys(row)))] : Object.keys(dataAsArray[0]);
    const values = keys.map(() => '?');
    const parts = [];
    this.parts.push(`(${keys.map(key => this.quote(key)).join(', ')})`);
    this.addOutputClause('inserted');
    this.parts.push('values');

    for (const data of dataAsArray) {
      for (const key of keys) {
        if (typeof data[key] === 'undefined') {
          this.params.push(this.platform.usesDefaultKeyword() ? raw('default') : null);
        } else {
          this.params.push(data[key]);
        }
      }

      parts.push(`(${values.join(', ')})`);
    }

    return parts;
  }

  protected compileUpdate() {
    if (!this.options.data || Object.keys(this.options.data).length === 0) {
      throw new Error('No data provided');
    }

    this.parts.push('update');
    this.addHintComment();
    this.parts.push(this.getTableName());

    if (this.options.joins) {
      for (const join of this.options.joins) {
        this.parts.push(join.sql);
        this.params.push(...join.params);
      }
    }

    this.parts.push('set');

    if (this.options.data) {
      const parts: string[] = [];

      for (const key of Object.keys(this.options.data)) {
        parts.push(`${this.quote(key)} = ?`);
        this.params.push(this.options.data[key]);
      }

      this.parts.push(parts.join(', '));
    }

    this.addOutputClause('inserted');

    if (this.options.where?.sql.trim()) {
      this.parts.push(`where ${this.options.where.sql}`);
      this.params.push(...this.options.where.params);
    }
  }

  protected compileDelete() {
    this.parts.push('delete');
    this.addHintComment();
    this.parts.push(`from ${this.getTableName()}`);
    this.addOutputClause('deleted');

    if (this.options.where?.sql.trim()) {
      this.parts.push(`where ${this.options.where.sql}`);
      this.params.push(...this.options.where.params);
    }
  }

  protected compileTruncate() {
    const sql = `truncate table ${this.getTableName()}`;
    this.parts.push(sql);
  }

  protected addHintComment() {
    if (this.options.hintComment) {
      this.parts.push(`/*+ ${this.options.hintComment.join(' ')} */`);
    }
  }

  protected compileCtes() {
    const ctes = this.options.ctes;

    if (!ctes || ctes.length === 0) {
      return;
    }

    const hasRecursive = ctes.some(cte => cte.recursive);
    const keyword = this.getCteKeyword(hasRecursive);
    const cteParts: string[] = [];

    for (const cte of ctes) {
      let part = this.quote(cte.name);

      if (cte.columns?.length) {
        part += ` (${cte.columns.map(c => this.quote(c)).join(', ')})`;
      }

      part += ' as';

      if (cte.materialized === true) {
        part += ' materialized';
      } else if (cte.materialized === false) {
        part += ' not materialized';
      }

      part += ` (${cte.sql})`;
      this.params.push(...cte.params);
      cteParts.push(part);
    }

    this.parts.push(`${keyword} ${cteParts.join(', ')}`);
  }

  protected getCteKeyword(hasRecursive: boolean): string {
    return hasRecursive ? 'with recursive' : 'with';
  }

  protected getTableName(): string {
    if (!this.options.tableName) {
      throw new Error('No table name provided');
    }

    const indexHint = this.options.indexHint ? ' ' + this.options.indexHint : '';

    if (isRaw(this.options.tableName)) {
      this.params.push(...this.options.tableName.params);
      return this.options.tableName.sql + indexHint;
    }

    return this.options.tableName + indexHint;
  }

  protected quote(id: string | RawQueryFragment | NativeQueryBuilder): string {
    if (isRaw(id)) {
      return this.platform.quoteIdentifier(id);
    }

    if (id instanceof NativeQueryBuilder) {
      return this.platform.quoteIdentifier(id.toRaw());
    }

    if (id.endsWith('.*')) {
      const schema = this.platform.quoteIdentifier(id.substring(0, id.indexOf('.')));
      return schema + '.*';
    }

    if (id.toLowerCase().includes(' as ')) {
      const parts = id.split(/ as /i);
      const a = this.platform.quoteIdentifier(parts[0]);
      const b = this.platform.quoteIdentifier(parts[1]);

      const asKeyword = this.platform.usesAsKeyword() ? ' as ' : ' ';
      return `${a}${asKeyword}${b}`;
    }

    if (id === '*') {
      return id;
    }

    return this.platform.quoteIdentifier(id);
  }
}

// prototype-level brand recognized by `isSubquery()`, JSON payloads cannot forge it
Object.defineProperty(NativeQueryBuilder.prototype, SUBQUERY_BRAND, {
  value: true,
  writable: false,
  configurable: false,
});
