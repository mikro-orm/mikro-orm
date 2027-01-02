import {
  type SimpleColumnMeta,
  type Type,
  type TransformContext,
  QueryOrder,
  DecimalType,
  DoubleType,
  type MikroORM,
  type IsolationLevel,
} from '@mikro-orm/core';
import { MySqlSchemaHelper } from './MySqlSchemaHelper.js';
import { MySqlExceptionConverter } from './MySqlExceptionConverter.js';
import { AbstractSqlPlatform } from '../../AbstractSqlPlatform.js';
import type { IndexDef } from '../../typings.js';
import { MySqlNativeQueryBuilder } from './MySqlNativeQueryBuilder.js';

/** JSON property in the form `getSearchJsonPropertyKey()` generates it, other raw fragments are left as they are. */
const JSON_PROPERTY_RE = /^json_extract\((?:`[^`]+`\.?)+, '(?:[^'\\]|\\.|'')+'\)$/s;

export class BaseMySqlPlatform extends AbstractSqlPlatform {
  protected override readonly schemaHelper: MySqlSchemaHelper = new MySqlSchemaHelper(this);
  protected override readonly exceptionConverter: MySqlExceptionConverter = new MySqlExceptionConverter();
  readonly #jsonTypeCasts: Record<string, string> = {
    string: 'text',
    number: 'double',
    bigint: 'bigint',
    boolean: 'tinyint',
  };
  readonly #enumItemEscapes: Record<string, string> = {
    '\0': '\\0',
    '\n': '\\n',
    '\r': '\\r',
    "'": "''",
    '\\': '\\\\',
  };

  protected readonly ORDER_BY_NULLS_TRANSLATE = {
    [QueryOrder.asc_nulls_first]: 'is not null',
    [QueryOrder.asc_nulls_last]: 'is null',
    [QueryOrder.desc_nulls_first]: 'is not null',
    [QueryOrder.desc_nulls_last]: 'is null',
  } as const;

  /** mysql and mariadb treat null as the lowest value when no placement is requested. */
  override sortsNullsLowest(): boolean {
    return true;
  }

  /** A `text` column is capped at 64 KB. */
  override getEncryptedTypeDeclarationSQL(): string {
    return 'longtext';
  }

  /** mysql reads backslashes in string literals as escapes, so defaults need the same escaping as values (minus the needless `\"`). */
  override quoteDefaultValue(value: string): string {
    return this.quoteValue(value).replaceAll('\\"', '"');
  }

  /** enum items are escaped the way mysql prints them back in `column_type`, so the next schema diff matches. */
  override getEnumTypeDeclarationSQL(column: {
    items?: unknown[];
    fieldNames: string[];
    length?: number;
    unsigned?: boolean;
    autoincrement?: boolean;
  }): string {
    const items = column.items?.map(item =>
      typeof item === 'string' ? item.replace(/[\0\n\r'\\]/g, c => this.#enumItemEscapes[c]) : item,
    );
    return super.getEnumTypeDeclarationSQL({ ...column, items });
  }

  override supportsMultiColumnCountDistinct(): boolean {
    return true;
  }

  /** @internal */
  override createNativeQueryBuilder(): MySqlNativeQueryBuilder {
    return new MySqlNativeQueryBuilder(this);
  }

  override formatIndexHint(indexNames: string[]): string {
    return `use index(${indexNames.map(name => this.quoteIdentifier(name)).join(', ')})`;
  }

  override getDefaultCharset(): string {
    return 'utf8mb4';
  }

  override init(orm: MikroORM) {
    super.init(orm);
    orm.config.get('schemaGenerator').disableForeignKeysForClear ??= true;
  }

  override getBeginTransactionSQL(options?: { isolationLevel?: IsolationLevel; readOnly?: boolean }): string[] {
    if (options?.isolationLevel || options?.readOnly) {
      const parts: string[] = [];

      if (options.isolationLevel) {
        parts.push(`isolation level ${options.isolationLevel}`);
      }

      if (options.readOnly) {
        parts.push('read only');
      }

      const sql = `set transaction ${parts.join(', ')}`;

      return [sql, 'begin'];
    }

    return ['begin'];
  }

  override convertJsonToDatabaseValue(value: unknown, context?: TransformContext): unknown {
    if (context?.mode === 'query') {
      return value;
    }

    return JSON.stringify(value);
  }

  /** `json_extract()` returns a JSON `null` as a value, which is not null in SQL. */
  override getNullableJsonPropertySQL(sql: string, result: string = sql): string {
    return JSON_PROPERTY_RE.test(sql) ? `if(json_type(${sql}) = 'NULL', null, ${result})` : result;
  }

  /** `json_extract()` keeps the quotes of a string, so `like 'a%'` would never match. */
  override getJsonPropertyTextSQL(sql: string): string {
    return JSON_PROPERTY_RE.test(sql) ? this.getNullableJsonPropertySQL(sql, `json_unquote(${sql})`) : sql;
  }

  override getJsonIndexDefinition(index: IndexDef): string[] {
    return index.columnNames.map(column => {
      if (!column.includes('.')) {
        return column;
      }

      const [root, ...path] = column.split('.');
      return `(json_value(${this.quoteIdentifier(root).replaceAll('\\?', '?')}, '$.${path.join('.')}' returning ${index.options?.returning ?? 'char(255)'}))`;
    });
  }

  override getBooleanTypeDeclarationSQL(): string {
    return 'tinyint(1)';
  }

  override normalizeColumnType(type: string, options: { length?: number; precision?: number; scale?: number }): string {
    const simpleType = this.extractSimpleType(type);

    if (['decimal', 'numeric'].includes(simpleType)) {
      return this.getDecimalTypeDeclarationSQL(options);
    }

    return type;
  }

  override getDefaultMappedType(type: string): Type<unknown> {
    if (type === 'tinyint(1)') {
      return super.getDefaultMappedType('boolean');
    }

    return super.getDefaultMappedType(type);
  }

  override isNumericColumn(mappedType: Type<unknown>): boolean {
    return super.isNumericColumn(mappedType) || [DecimalType, DoubleType].some(t => mappedType instanceof t);
  }

  override supportsUnsigned(): boolean {
    return true;
  }

  override supportsAutoincrementIncrement(): boolean {
    return false;
  }

  /** MySQL/MariaDB identifier limit. */
  override getMaxIdentifierLength(): number {
    return 64;
  }

  override getIndexName(
    tableName: string,
    columns: string[],
    type: 'index' | 'unique' | 'foreign' | 'primary' | 'sequence' | 'check',
  ): string {
    if (type === 'primary') {
      return this.getDefaultPrimaryName(tableName, columns);
    }

    return super.getIndexName(tableName, columns, type);
  }

  override getDefaultPrimaryName(tableName: string, columns: string[]): string {
    return 'PRIMARY'; // https://dev.mysql.com/doc/refman/8.0/en/create-table.html#create-table-indexes-keys
  }

  override supportsCreatingFullTextIndex(): boolean {
    return true;
  }

  override getFullTextWhereClause(): string {
    return `match(:column:) against (:query in boolean mode)`;
  }

  override getFullTextIndexExpression(
    indexName: string,
    schemaName: string | undefined,
    tableName: string,
    columns: SimpleColumnMeta[],
  ): string {
    /* v8 ignore next */
    const quotedTableName = this.quoteIdentifier(schemaName ? `${schemaName}.${tableName}` : tableName);
    const quotedColumnNames = columns.map(c => this.quoteIdentifier(c.name));
    const quotedIndexName = this.quoteIdentifier(indexName);

    return `alter table ${quotedTableName} add fulltext index ${quotedIndexName}(${quotedColumnNames.join(',')})`.replaceAll(
      '\\?',
      '?',
    );
  }

  override getOrderByExpression(column: string, direction: string, collation?: string): string[] {
    const ret: string[] = [];
    const dir = this.validateOrderByDirection(direction) as keyof typeof this.ORDER_BY_NULLS_TRANSLATE;
    const col = collation ? `${column} collate ${this.quoteCollation(collation)}` : column;

    if (dir in this.ORDER_BY_NULLS_TRANSLATE) {
      ret.push(`${col} ${this.ORDER_BY_NULLS_TRANSLATE[dir]}`);
    }

    ret.push(`${col} ${dir.replace(/(\s|nulls|first|last)*/gi, '')}`);

    return ret;
  }

  override getJsonArrayFromSQL(column: string, alias: string, properties: { name: string; type: string }[]): string {
    const columns = properties
      .map(
        p =>
          `${this.quoteIdentifier(p.name)} ${this.#jsonTypeCasts[p.type] ?? 'text'} path '$.${this.quoteJsonKey(p.name)}'`,
      )
      .join(', ');

    return `json_table(${column}, '$[*]' columns (${columns})) as ${this.quoteIdentifier(alias)}`;
  }

  // MySQL does not support correlated json_table inside EXISTS subqueries,
  // so we use a semi-join via the comma-join pattern instead.
  override getJsonArrayExistsSQL(from: string, where: string): string {
    return `(select 1 from ${from} where ${where} limit 1) is not null`;
  }

  override getDefaultClientUrl(): string {
    return 'mysql://root@127.0.0.1:3306';
  }
}
