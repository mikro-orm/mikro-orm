import {
  AbstractSqlPlatform,
  ALIAS_REPLACEMENT,
  type Dictionary,
  DoubleType,
  type EntityManager,
  type EntityMetadata,
  type EntityProperty,
  FloatType,
  type IDatabaseDriver,
  type IPrimaryKey,
  type MikroORM,
  MsSqlNativeQueryBuilder,
  type Primary,
  QueryOrder,
  raw,
  ReferenceKind,
  RawQueryFragment,
  type TransformContext,
  Type,
} from '@mikro-orm/sql';
// @ts-expect-error no types available
import SqlString from 'tsqlstring';
import { MsSqlSchemaHelper } from './MsSqlSchemaHelper.js';
import { MsSqlExceptionConverter } from './MsSqlExceptionConverter.js';
import { MsSqlSchemaGenerator } from './MsSqlSchemaGenerator.js';
import { UnicodeCharacterType } from './UnicodeCharacterType.js';
import { UnicodeString, UnicodeStringType } from './UnicodeStringType.js';
import type { MsSqlDriver } from './MsSqlDriver.js';

/** Platform implementation for Microsoft SQL Server. */
export class MsSqlPlatform extends AbstractSqlPlatform {
  protected override readonly schemaHelper: MsSqlSchemaHelper = new MsSqlSchemaHelper(this);
  protected override readonly exceptionConverter: MsSqlExceptionConverter = new MsSqlExceptionConverter();
  readonly #jsonTypeCasts: Record<string, string> = {
    string: 'nvarchar(max)',
    number: 'float',
    bigint: 'bigint',
    boolean: 'bit',
  };

  /** mssql treats null as the lowest value when no placement is requested. */
  override sortsNullsLowest(): boolean {
    return true;
  }

  override formatIndexHint(indexNames: string[]): string {
    return `with (index(${indexNames.map(name => this.quoteIdentifier(name)).join(', ')}))`;
  }

  /** @inheritDoc */
  override lookupExtensions(orm: MikroORM<MsSqlDriver>): void {
    MsSqlSchemaGenerator.register(orm);
  }

  /** @inheritDoc */
  override init(orm: MikroORM): void {
    super.init(orm);
    // do not double escape backslash inside strings
    SqlString.CHARS_GLOBAL_REGEXP = /'/g;
  }

  override getRollbackToSavepointSQL(savepointName: string): string {
    return `rollback transaction ${this.quoteIdentifier(savepointName)}`;
  }

  override getSavepointSQL(savepointName: string): string {
    return `save transaction ${this.quoteIdentifier(savepointName)}`;
  }

  /** @internal */
  override createNativeQueryBuilder(): MsSqlNativeQueryBuilder {
    return new MsSqlNativeQueryBuilder(this);
  }

  /** A `text` column is not Unicode and cannot be compared, converting an existing column to it would lose characters. */
  override getEncryptedTypeDeclarationSQL(): string {
    return 'nvarchar(max)';
  }

  override getPlaintextOperand(value: string): unknown {
    return raw('?', [new UnicodeString(value)]);
  }

  override usesOutputStatement(): boolean {
    return true;
  }

  override convertDateToJSValue(value: string | Date): string {
    if (typeof value === 'string') {
      return value;
    }

    return SqlString.dateToString(value.toISOString(), this.timezone ?? 'local').substring(1, 11);
  }

  override convertsJsonAutomatically(): boolean {
    return false;
  }

  override convertJsonToDatabaseValue(value: unknown, context?: TransformContext): unknown {
    const json = super.convertJsonToDatabaseValue(value, context) as string;

    // JSON is stored in `nvarchar(max)`, so write it as a Unicode literal, otherwise non-Latin characters are lost
    return context?.mode === 'hydration' || context?.mode === 'discovery' ? json : new UnicodeString(json);
  }

  override indexForeignKeys(): boolean {
    return false;
  }

  /** SQL Server identifier limit (sysname). */
  override getMaxIdentifierLength(): number {
    return 128;
  }

  override supportsSchemas(): boolean {
    return true;
  }

  override getCurrentTimestampSQL(length: number): string {
    return `current_timestamp`;
  }

  override getDateTimeTypeDeclarationSQL(column: { length?: number }): string {
    /* v8 ignore next */
    return 'datetime2' + (column.length != null ? `(${column.length})` : '');
  }

  override getDefaultDateTimeLength(): number {
    return 7;
  }

  override getFloatDeclarationSQL(): string {
    return 'float(24)';
  }

  override getDoubleDeclarationSQL(): string {
    return 'float(53)';
  }

  override getBooleanTypeDeclarationSQL(): string {
    return 'bit';
  }

  override getRegExpOperator(): string {
    throw new Error('Not supported');
  }

  override getBlobDeclarationSQL(): string {
    return 'varbinary(max)';
  }

  override getJsonDeclarationSQL(): string {
    return 'nvarchar(max)';
  }

  override getVarcharTypeDeclarationSQL(column: { length?: number }): string {
    if (column.length === -1) {
      return 'varchar(max)';
    }

    return super.getVarcharTypeDeclarationSQL(column);
  }

  override getEnumTypeDeclarationSQL(column: {
    items?: unknown[];
    fieldNames: string[];
    length?: number;
    unsigned?: boolean;
    autoincrement?: boolean;
  }): string {
    if (column.items?.every(item => typeof item === 'string')) {
      return Type.getType(UnicodeStringType).getColumnType({ length: 100, ...column }, this);
    }

    /* v8 ignore next */
    return this.getSmallIntTypeDeclarationSQL(column);
  }

  override normalizeColumnType(type: string, options: { length?: number; precision?: number; scale?: number }): string {
    const simpleType = this.extractSimpleType(type);

    if (['decimal', 'numeric'].includes(simpleType)) {
      return this.getDecimalTypeDeclarationSQL(options);
    }

    if (['real'].includes(simpleType)) {
      return this.getFloatDeclarationSQL();
    }

    return super.normalizeColumnType(type, options);
  }

  override getDefaultMappedType(type: string): Type<unknown> {
    if (type.startsWith('float')) {
      const len = /float\((\d+)\)/.exec(type)?.[1] ?? 24;
      return +len > 24 ? Type.getType(DoubleType) : Type.getType(FloatType);
    }

    const normalizedType = this.extractSimpleType(type);

    if (normalizedType !== 'uuid' && ['string', 'nvarchar'].includes(normalizedType)) {
      return Type.getType(UnicodeStringType);
    }

    if (['character', 'nchar'].includes(normalizedType)) {
      return Type.getType(UnicodeCharacterType);
    }

    const map = {
      int: 'integer',
      bit: 'boolean',
      real: 'float',
      uniqueidentifier: 'uuid',
      varbinary: 'blob',
      image: 'blob',
      ntext: 'text',
      datetime2: 'datetime',
      smalldatetime: 'datetime',
    } as Dictionary;

    return super.getDefaultMappedType(map[normalizedType] ?? type);
  }

  override getDefaultSchemaName(): string | undefined {
    return 'dbo';
  }

  override getDefaultPrimaryName(tableName: string, columns: string[]): string {
    return this.getIndexName(tableName, columns, 'primary');
  }

  override supportsCustomPrimaryKeyNames(): boolean {
    return true;
  }

  override getUuidTypeDeclarationSQL(column: { length?: number }): string {
    return 'uniqueidentifier';
  }

  override validateMetadata(meta: EntityMetadata): void {
    super.validateMetadata(meta);

    for (const prop of meta.props) {
      this.initUnicodeType(meta, prop);

      if (
        !prop.customType &&
        [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
        prop.fieldNames?.length === 1 &&
        !prop.polymorphic
      ) {
        // discovery copies the custom type of the target column to the relation before it is set here
        const target = prop.targetKey ? prop.targetMeta!.properties[prop.targetKey] : prop.targetMeta!.getPrimaryProp();
        this.initUnicodeType(prop.targetMeta!, target);
        prop.customType = target.customType;
      }
    }
  }

  private initUnicodeType(meta: EntityMetadata, prop: EntityProperty): void {
    if (
      (prop.runtimeType === 'string' || ['string', 'nvarchar'].includes(prop.type)) &&
      !['uuid'].includes(prop.type) &&
      !prop.columnTypes[0].startsWith('varchar')
    ) {
      prop.customType ??= new UnicodeStringType();
      prop.customType.prop = prop;
      prop.customType.platform = this;
      prop.customType.meta = meta;

      // the comparator skips the custom type for plain `string` props, while the hydrator snapshots its converted value
      if (prop.type === 'string') {
        prop.type = prop.customType.name;
      }
    }
  }

  override getSearchJsonPropertyKey(
    path: string[],
    type: string,
    aliased: boolean | string,
    value?: unknown,
  ): string | RawQueryFragment {
    const [a, ...b] = path;
    const alias = typeof aliased === 'string' ? this.quoteIdentifier(aliased) : `[${ALIAS_REPLACEMENT}]`;
    /* v8 ignore next */
    const root = aliased ? `${alias}.${this.quoteIdentifier(a)}` : this.quoteIdentifier(a);
    const types = {
      boolean: 'bit',
    } as Dictionary;
    const cast = (key: string) => raw(type in types ? `cast(${key} as ${types[type]})` : key);
    const jsonPath = this.quoteValue(`$.${b.map(this.quoteJsonKey).join('.')}`).replaceAll('?', '\\?');

    /* v8 ignore next */
    if (path.length === 0) {
      return cast(`json_value(${root}, ${jsonPath})`);
    }

    return cast(`json_value(${root}, ${jsonPath})`);
  }

  override getJsonArrayFromSQL(column: string, alias: string, properties: { name: string; type: string }[]): string {
    const columns = properties
      .map(
        p =>
          `${this.quoteIdentifier(p.name)} ${this.#jsonTypeCasts[p.type] ?? 'nvarchar(max)'} '$.${this.quoteJsonKey(p.name)}'`,
      )
      .join(', ');

    return `openjson(${column}) with (${columns}) as ${this.quoteIdentifier(alias)}`;
  }

  override normalizePrimaryKey<T extends number | string = number | string>(
    data: Primary<T> | IPrimaryKey | string,
  ): T {
    /* v8 ignore next */
    if (data instanceof UnicodeString) {
      return data.value as T;
    }

    return data as T;
  }

  override usesEnumCheckConstraints(): boolean {
    return true;
  }

  override supportsMultipleCascadePaths(): boolean {
    return false;
  }

  override supportsMultipleStatements(): boolean {
    return true;
  }

  override quoteIdentifier(id: string | { toString: () => string }): string {
    if (RawQueryFragment.isKnownFragment(id as string)) {
      return super.quoteIdentifier(id);
    }

    return `[${id.toString().replaceAll(']', ']]').replaceAll('?', '\\?').replaceAll('.', `].[`)}]`;
  }

  override escape(value: any): string {
    if (value instanceof UnicodeString) {
      return `N${SqlString.escape(value.value)}`;
    }

    if (value instanceof Buffer) {
      return `0x${value.toString('hex')}`;
    }

    if (value instanceof Date) {
      return SqlString.dateToString(value.toISOString(), this.timezone ?? 'local');
    }

    return SqlString.escape(value);
  }

  /* v8 ignore next: kept for type inference only */
  override getSchemaGenerator(driver: IDatabaseDriver, em?: EntityManager): MsSqlSchemaGenerator {
    return new MsSqlSchemaGenerator(em ?? (driver as any));
  }

  override allowsComparingTuples(): boolean {
    return false;
  }

  /** @internal MSSQL collation names are not quoted. */
  override quoteCollation(collation: string): string {
    this.validateCollationName(collation);
    return collation;
  }

  override getOrderByExpression(column: string, direction: QueryOrder, collation?: string): string[] {
    const dir = this.validateOrderByDirection(direction);
    const col = collation ? `${column} collate ${this.quoteCollation(collation)}` : column;

    switch (dir) {
      case QueryOrder.asc_nulls_first:
        return [`case when ${column} is null then 0 else 1 end, ${col} asc`];
      case QueryOrder.asc_nulls_last:
        return [`case when ${column} is null then 1 else 0 end, ${col} asc`];
      case QueryOrder.desc_nulls_first:
        return [`case when ${column} is null then 0 else 1 end, ${col} desc`];
      case QueryOrder.desc_nulls_last:
        return [`case when ${column} is null then 1 else 0 end, ${col} desc`];
      default:
        return [`${col} ${dir}`];
    }
  }

  override getDefaultClientUrl(): string {
    return 'mssql://sa@localhost:1433';
  }
}
