import {
  type RawQueryFragment,
  type Constructor,
  type EntityManager,
  type EntityProperty,
  type EntityRepository,
  type FormulaColumns,
  type IDatabaseDriver,
  inspect,
  type IsolationLevel,
  isRaw,
  JsonProperty,
  type MikroORM,
  Platform,
  raw,
  Utils,
  ValidationError,
} from '@mikro-orm/core';
import type { AbstractSqlDriver } from './AbstractSqlDriver.js';
import { SqlEntityRepository } from './SqlEntityRepository.js';
import { SqlSchemaGenerator } from './schema/SqlSchemaGenerator.js';
import { type SchemaHelper } from './schema/SchemaHelper.js';
import type { IndexDef } from './typings.js';
import { NativeQueryBuilder } from './query/NativeQueryBuilder.js';

/** Base class for SQL database platforms, providing SQL generation and quoting utilities. */
export abstract class AbstractSqlPlatform extends Platform {
  static readonly #JSON_PROPERTY_NAME_RE = /^[a-zA-Z_][a-zA-Z0-9_]*$/;
  private static readonly ORDER_BY_DIRECTIONS = new Set([
    'asc',
    'desc',
    'asc nulls first',
    'asc nulls last',
    'desc nulls first',
    'desc nulls last',
  ]);

  protected readonly schemaHelper?: SchemaHelper;

  override usesPivotTable(): boolean {
    return true;
  }

  override indexForeignKeys(): boolean {
    return true;
  }

  override getRepositoryClass<T extends object>(): Constructor<EntityRepository<T>> {
    return SqlEntityRepository as unknown as Constructor<EntityRepository<T>>;
  }

  override getSchemaHelper(): SchemaHelper | undefined {
    return this.schemaHelper;
  }

  /** @inheritDoc */
  override lookupExtensions(orm: MikroORM): void {
    SqlSchemaGenerator.register(orm);
  }

  /* v8 ignore next: kept for type inference only */
  override getSchemaGenerator(driver: IDatabaseDriver, em?: EntityManager): SqlSchemaGenerator {
    return new SqlSchemaGenerator(em ?? (driver as any));
  }

  /** @internal */
  /* v8 ignore next */
  createNativeQueryBuilder(): NativeQueryBuilder {
    return new NativeQueryBuilder(this);
  }

  /** @inheritDoc */
  override getThroughRelationFormula(prop: EntityProperty, columns: FormulaColumns<any>): string {
    const through = prop.through!;
    const driver = this.config.getDriver() as AbstractSqlDriver;
    const alias = `${prop.name}_through`;
    const qb = driver.createQueryBuilder(through.entity, undefined, 'read', true, undefined, alias);
    const throughMeta = driver.getMetadata().get(through.entity);
    const ownerProp = throughMeta.properties[through.ownerProperty];
    const ownerMeta = driver.getMetadata().get(ownerProp.target);

    ownerProp.fieldNames.forEach((fieldName, idx) => {
      const referencedColumn = ownerProp.referencedColumnNames[idx];
      const referencedProp = ownerProp.referencedPKs
        .map(name => ownerMeta.properties[name])
        .find(p => p.fieldNames.includes(referencedColumn))!;
      // the column mapping resolves the right alias even for TPT owners, only the column name may differ for composite FK properties
      const ownerAlias = columns[referencedProp.name].slice(0, columns[referencedProp.name].lastIndexOf('.'));
      qb.andWhere(raw('?? = ??', [`${alias}.${fieldName}`, `${ownerAlias}.${referencedColumn}`]));
    });

    if (through.where) {
      qb.andWhere(through.where);
    }

    if (through.orderBy) {
      qb.orderBy(through.orderBy);
    }

    qb.select(through.targetProperty ?? throughMeta.primaryKeys[0]).limit(1);
    const sql = this.quoteIdentifier(qb.toRaw());

    if (Object.keys(qb.state.joins).length > 0) {
      throw new ValidationError(
        `The 'where' and 'orderBy' options of the through relation ${prop.name} can only reference own columns of ${throughMeta.className}`,
      );
    }

    return `(${sql})`;
  }

  getBeginTransactionSQL(options?: { isolationLevel?: IsolationLevel; readOnly?: boolean }): string[] {
    if (options?.isolationLevel) {
      return [`set transaction isolation level ${options.isolationLevel}`, 'begin'];
    }

    return ['begin'];
  }

  getCommitTransactionSQL(): string {
    return 'commit';
  }

  getRollbackTransactionSQL(): string {
    return 'rollback';
  }

  getSavepointSQL(savepointName: string): string {
    return `savepoint ${this.quoteIdentifier(savepointName)}`;
  }

  getRollbackToSavepointSQL(savepointName: string): string {
    return `rollback to savepoint ${this.quoteIdentifier(savepointName)}`;
  }

  getReleaseSavepointSQL(savepointName: string): string {
    return `release savepoint ${this.quoteIdentifier(savepointName)}`;
  }

  /**
   * Quotes a name and its optional schema as separate identifiers, so a dot inside either is not read as a qualifier.
   * @internal
   */
  quoteQualifiedName(name: string, schema?: string): string {
    const [open, close] = this.quoteIdentifier('');
    const quote = (part: string) => open + part.replaceAll(close, close + close) + close;

    return schema ? `${quote(schema)}.${quote(name)}` : quote(name);
  }

  override quoteValue(value: any): string {
    if (isRaw(value)) {
      return this.formatQuery(value.sql, value.params);
    }

    if (Utils.isPlainObject(value) || value?.[JsonProperty]) {
      return this.escape(this.convertJsonToDatabaseValue(value));
    }

    return this.escape(value);
  }

  override getSearchJsonPropertySQL(path: string, type: string, aliased: boolean): string | RawQueryFragment {
    return this.getSearchJsonPropertyKey(path.split('->'), type, aliased);
  }

  override getSearchJsonPropertyKey(
    path: string[],
    type: string,
    aliased: boolean | string,
    value?: unknown,
  ): string | RawQueryFragment {
    const [a, ...b] = path;
    const jsonPath = this.quoteValue(`$.${b.map(this.quoteJsonKey).join('.')}`).replaceAll('?', '\\?');

    if (typeof aliased === 'string') {
      return raw(`json_extract(${this.quoteIdentifier(`${aliased}.${a}`)}, ${jsonPath})`);
    }

    if (aliased) {
      return raw(alias => `json_extract(${this.quoteIdentifier(`${alias}.${a}`)}, ${jsonPath})`);
    }

    return raw(`json_extract(${this.quoteIdentifier(a)}, ${jsonPath})`);
  }

  /**
   * Returns the SQL that evaluates to `result` (the JSON property itself by default), or to null when the property is a JSON `null`.
   * @internal
   */
  getNullableJsonPropertySQL(sql: string, result: string = sql): string {
    return result;
  }

  /**
   * Returns the SQL of a string JSON property without the quotes, for pattern matching.
   * @internal
   */
  getJsonPropertyTextSQL(sql: string): string {
    return sql;
  }

  /**
   * Quotes a key for use inside a JSON path expression (e.g. `$.key`).
   * Simple alphanumeric keys are left unquoted; others are wrapped in double quotes
   * with embedded `\` and `"` escaped per the JSON path string syntax.
   * @internal
   */
  quoteJsonKey(key: string): string {
    if (/^[a-z]\w*$/i.test(key)) {
      return key;
    }

    return `"${key.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
  }

  override getJsonIndexDefinition(index: IndexDef): string[] {
    return index.columnNames.map(column => {
      if (!column.includes('.')) {
        return column;
      }

      const [root, ...path] = column.split('.');
      return `(json_extract(${root}, '$.${path.join('.')}'))`;
    });
  }

  override supportsCompiledQueryCache(): boolean {
    return true;
  }

  override supportsUnionWhere(): boolean {
    return true;
  }

  /** Whether the platform supports `count(distinct col1, col2)` with multiple columns. If false, a subquery wrapper is used instead. */
  supportsMultiColumnCountDistinct(): boolean {
    return false;
  }

  supportsSchemas(): boolean {
    return false;
  }

  /** @inheritDoc */
  override generateCustomOrder(escapedColumn: string, values: unknown[]): string {
    let ret = '(case ';
    values.forEach((v, i) => {
      ret += `when ${escapedColumn} = ${this.quoteValue(v)} then ${i} `;
    });
    return ret + 'else null end)';
  }

  /**
   * @internal
   */
  getOrderByExpression(column: string, direction: string, collation?: string): string[] {
    const dir = this.validateOrderByDirection(direction);

    if (collation) {
      return [`${column} collate ${this.quoteCollation(collation)} ${dir}`];
    }

    return [`${column} ${dir}`];
  }

  /**
   * `toLowerCase()` folds every `QueryOrder` enum member (and the normalized `QueryOrderNumeric`
   * values) onto the six allow-listed directions, so only unknown values are rejected.
   * @internal
   */
  validateOrderByDirection(direction: string): string {
    if (typeof direction !== 'string') {
      throw new ValidationError(`Invalid order direction: ${inspect(direction)}`);
    }

    const dir = direction.toLowerCase().trim();

    if (!AbstractSqlPlatform.ORDER_BY_DIRECTIONS.has(dir)) {
      throw new ValidationError(`Invalid order direction: '${direction}'`);
    }

    return dir;
  }

  /**
   * Quotes a collation name for use in COLLATE clauses.
   * @internal
   */
  quoteCollation(collation: string): string {
    this.validateCollationName(collation);
    return this.quoteIdentifier(collation);
  }

  /**
   * PG ICU locale names include hyphens (`en-US-x-icu`) and libc locales include dots (`en_US.utf8`),
   * so word-chars alone would reject valid real-world collations.
   * @internal
   */
  validateCollationName(collation: string): void {
    if (!/^[\w\-.]+$/.test(collation)) {
      throw new Error(
        `Invalid collation name: '${collation}'. Collation names must contain only word characters, hyphens, and dots.`,
      );
    }
  }

  /**
   * Whether collation names compare case-insensitively in this dialect. MySQL/MariaDB, MSSQL, and
   * SQLite use case-insensitive collation identifiers; PostgreSQL stores them as case-sensitive
   * names in `pg_collation` (e.g. `en-US-x-icu` is distinct from `EN-US-X-ICU`).
   * @internal
   */
  caseInsensitiveCollationNames(): boolean {
    return true;
  }

  /** @internal */
  validateJsonPropertyName(name: string): void {
    if (!AbstractSqlPlatform.#JSON_PROPERTY_NAME_RE.test(name)) {
      throw new Error(
        `Invalid JSON property name: '${name}'. JSON property names must contain only alphanumeric characters and underscores.`,
      );
    }
  }

  /**
   * Returns FROM clause for JSON array iteration.
   * @internal
   */
  getJsonArrayFromSQL(column: string, alias: string, _properties: { name: string; type: string }[]): string {
    return `json_each(${column}) as ${this.quoteIdentifier(alias)}`;
  }

  /**
   * Returns SQL expression to access an element's property within a JSON array iteration.
   * @internal
   */
  getJsonArrayElementPropertySQL(alias: string, property: string, _type: string): string {
    return `${this.quoteIdentifier(alias)}.${this.quoteIdentifier(property)}`;
  }

  /**
   * Wraps JSON array FROM clause and WHERE condition into a full EXISTS condition.
   * MySQL overrides this because `json_table` doesn't support correlated subqueries.
   * @internal
   */
  getJsonArrayExistsSQL(from: string, where: string): string {
    return `exists (select 1 from ${from} where ${where})`;
  }

  /**
   * Maps a runtime type name (e.g. 'string', 'number') to a driver-specific bind type constant.
   * Used by NativeQueryBuilder for output bindings.
   * @internal
   */
  mapToBindType(type: string): unknown {
    return type;
  }
}
