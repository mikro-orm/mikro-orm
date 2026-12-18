import {
  ALIAS_REPLACEMENT,
  ARRAY_OPERATORS,
  BigIntType,
  BooleanType,
  DateTimeType,
  DateType,
  type EntityProperty,
  EnumType,
  IntegerType,
  type IsolationLevel,
  raw,
  RawQueryFragment,
  type SimpleColumnMeta,
  SmallIntType,
  StringType,
  TextType,
  TimeType,
  TinyIntType,
  Type,
  Utils,
  UuidType,
} from '@mikro-orm/core';
import { AbstractSqlPlatform } from '../../AbstractSqlPlatform.js';
import type { IndexDef } from '../../typings.js';
import { PostgreSqlNativeQueryBuilder } from './PostgreSqlNativeQueryBuilder.js';
import { PostgreSqlSchemaHelper } from './PostgreSqlSchemaHelper.js';
import { PostgreSqlExceptionConverter } from './PostgreSqlExceptionConverter.js';
import { FullTextType } from './FullTextType.js';

export class BasePostgreSqlPlatform extends AbstractSqlPlatform {
  protected override readonly schemaHelper: PostgreSqlSchemaHelper = new PostgreSqlSchemaHelper(this);
  protected override readonly exceptionConverter: PostgreSqlExceptionConverter = new PostgreSqlExceptionConverter();

  /** Maps JS runtime type names to PostgreSQL cast types for JSON property access. @internal */
  readonly #jsonTypeCasts: Record<string, string> = { number: 'float8', bigint: 'int8', boolean: 'bool' };

  override createNativeQueryBuilder(): PostgreSqlNativeQueryBuilder {
    return new PostgreSqlNativeQueryBuilder(this);
  }

  override usesReturningStatement(): boolean {
    return true;
  }

  override usesCascadeStatement(): boolean {
    return true;
  }

  override supportsNativeEnums(): boolean {
    return true;
  }

  override usesEnumCheckConstraints(): boolean {
    return true;
  }

  override getEnumArrayCheckConstraintExpression(column: string, items: string[]): string {
    return `${this.quoteIdentifier(column)} <@ array[${items.map(item => `${this.quoteValue(item)}::text`).join(', ')}]`;
  }

  override supportsMaterializedViews(): boolean {
    return true;
  }

  override supportsPartitionedTables(): boolean {
    return true;
  }

  override supportsRowLevelSecurity(): boolean {
    return true;
  }

  override getCurrentSettingCast(mappedType: Type<unknown>): string | null {
    if (mappedType instanceof UuidType) {
      return '::uuid';
    }

    if (mappedType instanceof BigIntType) {
      return '::bigint';
    }

    // MediumIntType extends IntegerType, so it is covered here too
    if (mappedType instanceof IntegerType || mappedType instanceof SmallIntType || mappedType instanceof TinyIntType) {
      return '::int';
    }

    if (mappedType instanceof BooleanType) {
      return '::boolean';
    }

    if (mappedType instanceof DateTimeType) {
      return '::timestamptz';
    }

    if (mappedType instanceof DateType) {
      return '::date';
    }

    if (mappedType instanceof TimeType) {
      return '::time';
    }

    // current_setting() returns text already, so string-compatible types need no cast (CharacterType extends StringType)
    if (mappedType instanceof StringType || mappedType instanceof TextType || mappedType instanceof EnumType) {
      return '';
    }

    return null;
  }

  override supportsCustomPrimaryKeyNames(): boolean {
    return true;
  }

  override getCurrentTimestampSQL(length: number): string {
    return `current_timestamp(${length})`;
  }

  override getDateTimeTypeDeclarationSQL(column: { length?: number }): string {
    /* v8 ignore next */
    return 'timestamptz' + (column.length != null ? `(${column.length})` : '');
  }

  override getDefaultDateTimeLength(): number {
    return 6;
  }

  override getTimeTypeDeclarationSQL(): string {
    return 'time(0)';
  }

  override getIntegerTypeDeclarationSQL(column: {
    length?: number;
    autoincrement?: boolean;
    generated?: string;
  }): string {
    if (column.autoincrement && !column.generated) {
      return 'serial';
    }

    return 'int';
  }

  override getBigIntTypeDeclarationSQL(column: { autoincrement?: boolean }): string {
    /* v8 ignore next */
    if (column.autoincrement) {
      return `bigserial`;
    }

    return 'bigint';
  }

  override getTinyIntTypeDeclarationSQL(column: {
    length?: number;
    unsigned?: boolean;
    autoincrement?: boolean;
  }): string {
    return 'smallint';
  }

  override getUuidTypeDeclarationSQL(column: { length?: number }): string {
    return `uuid`;
  }

  override getFullTextWhereClause(prop: EntityProperty): string {
    if (prop.customType instanceof FullTextType) {
      return `:column: @@ plainto_tsquery('${prop.customType.regconfig}', :query)`;
    }

    /* v8 ignore next */
    if (prop.columnTypes[0] === 'tsvector') {
      return `:column: @@ plainto_tsquery('simple', :query)`;
    }

    return `to_tsvector('simple', :column:) @@ plainto_tsquery('simple', :query)`;
  }

  override supportsCreatingFullTextIndex(): boolean {
    return true;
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

    if (columns.length === 1 && columns[0].type === 'tsvector') {
      return `create index ${quotedIndexName} on ${quotedTableName} using gin(${quotedColumnNames[0]})`.replaceAll(
        '\\?',
        '?',
      );
    }

    return `create index ${quotedIndexName} on ${quotedTableName} using gin(to_tsvector('simple', ${quotedColumnNames.join(` || ' ' || `)}))`.replaceAll(
      '\\?',
      '?',
    );
  }

  override normalizeColumnType(
    type: string,
    options: {
      length?: number;
      precision?: number;
      scale?: number;
      autoincrement?: boolean;
      columnTypes?: string[];
      nativeEnumName?: string;
    },
  ): string {
    const originalType = options.columnTypes?.[0]?.toLowerCase() ?? type;
    let elementEnd = originalType.length;

    while (originalType[elementEnd - 1] === ']') {
      const start = originalType.lastIndexOf('[', elementEnd - 1);

      if (start < 0 || !/^\d*$/.test(originalType.slice(start + 1, elementEnd - 1))) {
        break;
      }

      elementEnd = start;
    }

    const elementType = originalType.slice(0, elementEnd);
    const modifiers = /\((\d+),\s*(\d+)\)/.exec(originalType);

    if (modifiers) {
      options = { ...options, precision: +modifiers[1], scale: +modifiers[2] };
    }

    // mapped types of array columns are either the generic array or the bare element type, compare the declared element type
    if (elementType !== originalType && !options.nativeEnumName) {
      const mappedType = this.getMappedType(elementType);
      const length =
        this.getSchemaHelper()!.inferLengthFromColumnType(elementType) ?? mappedType.getDefaultLength?.(this);
      const prop = { ...options, columnTypes: [elementType], length } as EntityProperty;

      return this.normalizeColumnType(mappedType.getColumnType(prop, this).toLowerCase(), prop) + '[]';
    }

    const declaredType = type.toLowerCase().replace(/^(national\s+|n)(?=char)/, '');
    const simpleType = this.extractSimpleType(declaredType);
    const originalSimpleType = this.extractSimpleType(originalType);

    if (['int', 'int4', 'integer', 'serial'].includes(simpleType)) {
      return this.getIntegerTypeDeclarationSQL({});
    }

    if (['bigint', 'int8', 'bigserial'].includes(simpleType)) {
      return this.getBigIntTypeDeclarationSQL({});
    }

    if (['smallint', 'int2', 'smallserial'].includes(simpleType)) {
      return this.getSmallIntTypeDeclarationSQL({});
    }

    if (['boolean', 'bool'].includes(simpleType)) {
      return this.getBooleanTypeDeclarationSQL();
    }

    // FloatType.getColumnType maps every `float(p)` to `real`, but postgres stores `float` and `float(25..53)` as `double precision`
    if (originalSimpleType === 'float') {
      return (options.length ?? 53) > 24 ? this.getDoubleDeclarationSQL() : this.getFloatDeclarationSQL();
    }

    if ([simpleType, originalSimpleType].some(t => ['double', 'double precision', 'float8'].includes(t))) {
      return this.getDoubleDeclarationSQL();
    }

    if (['real', 'float4'].includes(simpleType)) {
      return this.getFloatDeclarationSQL();
    }

    if (['timestamptz', 'timestamp with time zone'].includes(simpleType)) {
      return this.getDateTimeTypeDeclarationSQL(options);
    }

    if (['varchar', 'character varying'].includes(simpleType)) {
      const length = options.length ?? this.getSchemaHelper()!.inferLengthFromColumnType(declaredType);
      return this.getVarcharTypeDeclarationSQL({ length });
    }

    if (['char', 'bpchar', 'character'].includes(simpleType)) {
      return options.length === -1 ? 'bpchar' : this.getCharTypeDeclarationSQL(options);
    }

    if (['decimal', 'numeric', 'dec'].includes(simpleType)) {
      return this.getDecimalTypeDeclarationSQL(options);
    }

    if (['varbit', 'bit varying'].includes(simpleType)) {
      return 'varbit' + (options.length != null ? `(${options.length})` : '');
    }

    if (simpleType === 'bit') {
      return `bit(${options.length ?? 1})`;
    }

    if (['interval'].includes(simpleType)) {
      return this.getIntervalTypeDeclarationSQL(options);
    }

    // postgis reports the typmod without spaces (`geometry(point,4326)`) — collapse any
    // user-supplied spacing so the metadata and introspection forms compare equal
    if (['geometry', 'geography'].includes(simpleType)) {
      return type.toLowerCase().replace(/\s+/g, '');
    }

    // TimeType.getColumnType drops the timezone qualifier, so detect tz aliases from the original column type.
    if (/^timetz\b/.test(originalType) || /^time(\s*\(\d+\))?\s+with\s+time\s+zone\b/.test(originalType)) {
      const length = options.length ?? this.getDefaultDateTimeLength();
      return `timetz(${length})`;
    }

    return super.normalizeColumnType(type, options);
  }

  override getMappedType(type: string): Type<unknown> {
    switch (this.extractSimpleType(type)) {
      case 'tsvector':
        return Type.getType(FullTextType);
      default:
        return super.getMappedType(type);
    }
  }

  override getRegExpOperator(val?: unknown, flags?: string): string {
    /* v8 ignore next */
    if ((val instanceof RegExp && val.flags.includes('i')) || flags?.includes('i')) {
      return '~*';
    }

    return '~';
  }

  /* v8 ignore next */
  override getRegExpValue(val: RegExp): { $re: string; $flags?: string } {
    if (val.flags.includes('i')) {
      return { $re: val.source, $flags: val.flags };
    }

    return { $re: val.source };
  }

  override isBigIntProperty(prop: EntityProperty): boolean {
    return super.isBigIntProperty(prop) || ['bigserial', 'int8'].includes(prop.columnTypes?.[0]);
  }

  override getArrayDeclarationSQL(): string {
    return 'text[]';
  }

  override supportsArrayOverlap(): boolean {
    return true;
  }

  override getFloatDeclarationSQL(): string {
    return 'real';
  }

  override getDoubleDeclarationSQL(): string {
    return 'double precision';
  }

  override getEnumTypeDeclarationSQL(column: {
    fieldNames: string[];
    items?: unknown[];
    nativeEnumName?: string;
  }): string {
    /* v8 ignore next */
    if (column.nativeEnumName) {
      return column.nativeEnumName;
    }

    if (column.items?.every(item => typeof item === 'string')) {
      return 'text';
    }

    return `smallint`;
  }

  override supportsMultipleStatements(): boolean {
    return true;
  }

  override getBeginTransactionSQL(options?: { isolationLevel?: IsolationLevel; readOnly?: boolean }): string[] {
    if (options?.isolationLevel || options?.readOnly) {
      let sql = 'start transaction';
      sql += options.isolationLevel ? ` isolation level ${options.isolationLevel}` : '';
      sql += options.readOnly ? ` read only` : '';

      return [sql];
    }

    return ['begin'];
  }

  override marshallArray(values: string[]): string {
    // Quote what Postgres would read differently unquoted: empty, `NULL`, delimiters and surrounding whitespace.
    const quote = (v: string) =>
      v === '' || /^null$/i.test(v) || /["{},\\]|^\s|\s$/.test(v) ? `"${v.replace(/["\\]/g, '\\$&')}"` : v;
    return `{${values.map(v => (v === null ? 'NULL' : quote('' + v))).join(',')}}`;
  }

  /* v8 ignore next */
  override unmarshallArray(value: string): string[] {
    if (value === '{}') {
      return [];
    }

    return value
      .substring(1, value.length - 1)
      .split(',')
      .map(v => {
        if (v === `""`) {
          return '';
        }

        if (/"(.*)"/.exec(v)) {
          return v.substring(1, v.length - 1).replaceAll('\\"', '"');
        }

        return v;
      });
  }

  override escape(value: any): string {
    if (typeof value === 'bigint') {
      value = value.toString();
    }

    if (typeof value === 'string') {
      return this.escapeLiteral(value);
    }

    if (value instanceof Date) {
      return `'${this.formatDate(value)}'`;
    }

    if (ArrayBuffer.isView(value)) {
      return `E'\\\\x${(value as Buffer).toString('hex')}'`;
    }

    if (Array.isArray(value)) {
      return value.map(v => this.escape(v)).join(', ');
    }

    return value;
  }

  /**
   * Ported from PostgreSQL 9.2.4 source code (`src/interfaces/libpq/fe-exec.c`),
   * matching `pg.Client.prototype.escapeLiteral` so we don't need a `pg` dep here.
   * Avoids per-character concatenation (builds a rope, slow on large values) and regexps (fixed cost on tiny values).
   */
  private escapeLiteral(str: string): string {
    const hasBackslash = str.includes('\\');
    const hasQuote = str.includes(`'`);

    if (!hasBackslash && !hasQuote) {
      return `'${str}'`;
    }

    let escaped = str;

    if (hasBackslash) {
      escaped = escaped.replaceAll('\\', '\\\\');
    }

    if (hasQuote) {
      escaped = escaped.replaceAll(`'`, `''`);
    }

    return hasBackslash ? ` E'${escaped}'` : `'${escaped}'`;
  }

  override getVarcharTypeDeclarationSQL(column: { length?: number }): string {
    if (column.length === -1) {
      return 'varchar';
    }
    return super.getVarcharTypeDeclarationSQL(column);
  }

  override getCharTypeDeclarationSQL(column: { length?: number }): string {
    if (column.length === -1) {
      return 'char';
    }
    return super.getCharTypeDeclarationSQL(column);
  }

  override getIntervalTypeDeclarationSQL(column: { length?: number }): string {
    return 'interval' + (column.length != null ? `(${column.length})` : '');
  }

  override getBlobDeclarationSQL(): string {
    return 'bytea';
  }

  override getJsonDeclarationSQL(): string {
    return 'jsonb';
  }

  override getSearchJsonPropertyKey(
    path: string[],
    type: string | undefined | Type,
    aliased: boolean | string,
    value?: unknown,
  ): string | RawQueryFragment {
    const first = path.shift();
    const last = path.pop();
    const alias = typeof aliased === 'string' ? aliased : ALIAS_REPLACEMENT;
    const root = this.quoteIdentifier(aliased ? `${alias}.${first}` : first!);
    type = typeof type === 'string' ? this.getMappedType(type).runtimeType : String(type);
    const cast = (key: string) =>
      raw(type in this.#jsonTypeCasts ? `(${key})::${this.#jsonTypeCasts[type as string]}` : key);
    let lastOperator = '->>';

    // force `->` for operator payloads with array values
    if (
      Utils.isPlainObject(value) &&
      Object.keys(value).every(key => ARRAY_OPERATORS.includes(key) && Array.isArray(value[key]))
    ) {
      lastOperator = '->';
    }

    const quote = (key: unknown) => this.quoteValue(key).replaceAll('?', '\\?');

    if (path.length === 0) {
      return cast(`${root}${lastOperator}${quote(last)}`);
    }

    return cast(`${root}->${path.map(quote).join('->')}${lastOperator}${quote(last)}`);
  }

  override getJsonIndexDefinition(index: IndexDef): string[] {
    return index.columnNames.map(column => {
      if (!column.includes('.')) {
        return column;
      }

      const path = column.split('.');
      const first = path.shift()!;
      const last = path.pop()!;
      const root = this.quoteIdentifier(first).replaceAll('\\?', '?');

      if (path.length === 0) {
        return `(${root}->>${this.quoteValue(last)})`;
      }

      return `(${root}->${path.map(c => this.quoteValue(c)).join('->')}->>${this.quoteValue(last)})`;
    });
  }

  override quoteIdentifier(id: string | { toString: () => string }, quote = '"'): string {
    if (RawQueryFragment.isKnownFragment(id as string)) {
      return super.quoteIdentifier(id);
    }

    const escaped = id
      .toString()
      .replaceAll(quote, quote + quote)
      .replaceAll('?', '\\?');
    return `${quote}${escaped.replaceAll('.', `${quote}.${quote}`)}${quote}`;
  }

  private pad(number: number, digits: number): string {
    return String(number).padStart(digits, '0');
  }

  /** @internal */
  formatDate(date: Date): string {
    if (this.timezone === 'Z') {
      return date.toISOString();
    }

    let offset = -date.getTimezoneOffset();
    let year = date.getFullYear();
    const isBCYear = year < 1;

    /* v8 ignore next */
    if (isBCYear) {
      year = Math.abs(year) + 1;
    }

    const datePart = `${this.pad(year, 4)}-${this.pad(date.getMonth() + 1, 2)}-${this.pad(date.getDate(), 2)}`;
    const timePart = `${this.pad(date.getHours(), 2)}:${this.pad(date.getMinutes(), 2)}:${this.pad(date.getSeconds(), 2)}.${this.pad(date.getMilliseconds(), 3)}`;
    let ret = `${datePart}T${timePart}`;

    /* v8 ignore next */
    if (offset < 0) {
      ret += '-';
      offset *= -1;
    } else {
      ret += '+';
    }

    ret += this.pad(Math.floor(offset / 60), 2) + ':' + this.pad(offset % 60, 2);

    /* v8 ignore next */
    if (isBCYear) {
      ret += ' BC';
    }

    return ret;
  }

  override indexForeignKeys(): boolean {
    return false;
  }

  override getDefaultMappedType(type: string): Type<unknown> {
    const normalizedType = this.extractSimpleType(type);
    const map = {
      int2: 'smallint',
      smallserial: 'smallint',
      int: 'integer',
      int4: 'integer',
      serial: 'integer',
      serial4: 'integer',
      int8: 'bigint',
      bigserial: 'bigint',
      serial8: 'bigint',
      numeric: 'decimal',
      bool: 'boolean',
      real: 'float',
      float4: 'float',
      float8: 'double',
      timestamp: 'datetime',
      timestamptz: 'datetime',
      bytea: 'blob',
      jsonb: 'json',
      'character varying': 'varchar',
      bpchar: 'character',
    };

    return super.getDefaultMappedType(map[normalizedType as keyof typeof map] ?? type);
  }

  override supportsSchemas(): boolean {
    return true;
  }

  override getDefaultSchemaName(): string | undefined {
    return 'public';
  }

  /** Postgres identifier limit (NAMEDATALEN - 1). */
  override getMaxIdentifierLength(): number {
    return 63;
  }

  override getDefaultPrimaryName(tableName: string, columns: string[]): string {
    const indexName = `${tableName}_pkey`;

    if (indexName.length > 63) {
      return `${indexName.substring(0, 55 - 'pkey'.length)}_${Utils.hash(indexName, 5)}_pkey`;
    }

    return indexName;
  }

  /**
   * @inheritDoc
   */
  override castColumn(prop?: { columnTypes?: string[] }): string {
    switch (prop?.columnTypes?.[0]) {
      case this.getUuidTypeDeclarationSQL({}):
        return '::text';
      case this.getBooleanTypeDeclarationSQL():
        return '::int';
      default:
        return '';
    }
  }

  override getJsonArrayFromSQL(column: string, alias: string, _properties: { name: string; type: string }[]): string {
    return `jsonb_array_elements(${column}) as ${this.quoteIdentifier(alias)}`;
  }

  override getJsonArrayElementPropertySQL(alias: string, property: string, type: string): string {
    const expr = `${this.quoteIdentifier(alias)}->>${this.quoteValue(property)}`;

    return type in this.#jsonTypeCasts ? `(${expr})::${this.#jsonTypeCasts[type]}` : expr;
  }

  override getDefaultClientUrl(): string {
    return 'postgresql://postgres@127.0.0.1:5432';
  }

  override caseInsensitiveCollationNames(): boolean {
    return false;
  }
}
