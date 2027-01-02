import type { EntityManager } from '../EntityManager.js';
import type {
  ColumnType,
  PropertyOptions,
  ReferenceOptions,
  EnumOptions,
  EmbeddedOptions,
  EncryptedOptions,
  ManyToOneOptions,
  OneToManyOptions,
  OneToOneOptions,
  ManyToManyOptions,
  IndexColumnOptions,
  SequenceOptions,
} from '../metadata/types.js';
import type {
  AnyString,
  GeneratedColumnCallback,
  Constructor,
  CheckCallback,
  FilterQuery,
  ObjectQuery,
  EntityName,
  Dictionary,
  EntityMetadata,
  PrimaryKeyProp,
  EntityRepositoryType,
  ExpressionParams,
  Hidden,
  Opt,
  Primary,
  EntityClass,
  EntitySchemaWithMeta,
  InferEntity,
  MaybeReturnType,
  Ref,
  LazyRef,
  IndexCallback,
  TriggerCallback,
  FormulaCallback,
  EntityCtor,
  IsNever,
  IWrappedEntity,
  DefineConfig,
  Config,
  MaybePromise,
  IndexHints,
  OptionalProps,
  ExtractDefineEntityProperties,
} from '../typings.js';
import type { Raw } from '../utils/RawQueryFragment.js';
import type { ScalarReference } from './Reference.js';
import type { SerializeOptions } from '../serialization/EntitySerializer.js';
import type {
  Cascade,
  DeferMode,
  EmbeddedPrefixMode,
  LoadStrategy,
  QueryOrderKeysFlat,
  QueryOrderMap,
} from '../enums.js';
import type { EventSubscriber } from '../events/EventSubscriber.js';
import type { IType, Type } from '../types/Type.js';
import { type StringTypeOptions, types } from '../types/index.js';
import { EntitySchema } from '../metadata/EntitySchema.js';
import type { Collection } from './Collection.js';
import type { FilterOptions, FindOptions, FindOneOptions } from '../drivers/IDatabaseDriver.js';

/** Union of all option keys supported across all property definition types (scalar, enum, embedded, relations). */
export type UniversalPropertyKeys =
  | keyof PropertyOptions<any>
  | keyof EnumOptions<any>
  | keyof EmbeddedOptions<any, any>
  | keyof ReferenceOptions<any, any>
  | keyof ManyToOneOptions<any, any>
  | keyof OneToManyOptions<any, any>
  | keyof OneToOneOptions<any, any>
  | keyof ManyToManyOptions<any, any>;

type BuilderExtraKeys = '~options' | '~type' | '$type' | 'strictNullable' | 'lazyRef';
type ExcludeKeys = 'entity' | 'items';
type BuilderKeys = Exclude<UniversalPropertyKeys, ExcludeKeys> | BuilderExtraKeys;

type IncludeKeysForProperty = Exclude<keyof PropertyOptions<any>, ExcludeKeys> | BuilderExtraKeys;
type IncludeKeysForEnumOptions = Exclude<keyof EnumOptions<any>, ExcludeKeys> | BuilderExtraKeys;
type IncludeKeysForOneToManyOptions = Exclude<keyof OneToManyOptions<any, any>, ExcludeKeys> | BuilderExtraKeys;

// Helper for restricting PropertyChain methods by kind via conditional return types.
// Uses Options['kind'] (already present) to avoid a 3rd type parameter (which causes measurable instantiation overhead).
// Returns true only when Options has a matching kind; returns false when kind is absent or mismatched.
type HasKind<Options, K extends string> = Options extends { kind: infer X extends string }
  ? X extends K
    ? true
    : false
  : false;

/** Lightweight chain result type for property builders - reduces type instantiation cost by avoiding full class resolution. */
export interface PropertyChain<in out Value, in out Options> {
  '~type'?: { value: Value };
  '~options': Options;

  // Type override
  $type<T>(): PropertyChain<T, Options>;
  $type<Runtime, Raw, Serialized = Raw>(): PropertyChain<IType<Runtime, Raw, Serialized>, Options>;

  // Always-available methods (PropertyOptions keys)
  nullable(): PropertyChain<Value, Omit<Options, 'nullable'> & { nullable: true }>;
  strictNullable(): PropertyChain<
    Value,
    Omit<Options, 'nullable' | 'strictNullable'> & { nullable: true; strictNullable: true }
  >;
  ref(): Options extends { lazyRef: true } ? never : PropertyChain<Value, Omit<Options, 'ref'> & { ref: true }>;
  /**
   * Mark a to-one relation (`m:1`/`1:1`) as a {@apilink LazyRef} — direct entity at runtime, type-restricted
   * until `Loaded<>` narrows it. Type-level only, no `ref: true` wrapping. Not compatible with `.ref()` or
   * `.mapToPk()` — those chains are rejected in both directions at compile time.
   */
  lazyRef(): HasKind<Options, 'm:1' | '1:1'> extends true
    ? Options extends { ref: true } | { mapToPk: true }
      ? never
      : PropertyChain<Value, Omit<Options, 'lazyRef'> & { lazyRef: true }>
    : never;
  primary(): PropertyChain<Value, Omit<Options, 'primary'> & { primary: true }>;
  hidden(): PropertyChain<Value, Omit<Options, 'hidden'> & { hidden: true }>;
  autoincrement(): PropertyChain<Value, Omit<Options, 'autoincrement'> & { autoincrement: true }>;
  autoincrement(autoincrement: false): PropertyChain<Value, Omit<Options, 'autoincrement'> & { autoincrement: false }>;
  persist(): PropertyChain<Value, Omit<Options, 'persist'> & { persist: true }>;
  persist(persist: false): PropertyChain<Value, Omit<Options, 'persist'> & { persist: false }>;
  version(): PropertyChain<Value, Omit<Options, 'version'> & { version: true }>;
  lazy(): PropertyChain<Value, Options>;
  name<T extends string>(name: T): PropertyChain<Value, Omit<Options, 'fieldName'> & { fieldName: T }>;
  fieldName<T extends string>(fieldName: T): PropertyChain<Value, Omit<Options, 'fieldName'> & { fieldName: T }>;
  onCreate(
    onCreate: (entity: any, em: EntityManager) => MaybeArray<Value, Options>,
  ): PropertyChain<Value, Options & { onCreate: (...args: any[]) => any }>;
  default(
    defaultValue: string | string[] | number | number[] | boolean | null | Date | Raw,
  ): PropertyChain<Value, Omit<Options, 'default'> & { default: any }>;
  defaultRaw(defaultRaw: string): PropertyChain<Value, Options & { defaultRaw: string }>;
  formula(formula: string | FormulaCallback<any>): PropertyChain<Value, Omit<Options, 'formula'> & { formula: any }>;
  onUpdate(onUpdate: (entity: any, em: EntityManager) => MaybeArray<Value, Options>): PropertyChain<Value, Options>;
  fieldNames(...fieldNames: string[]): PropertyChain<Value, Options>;
  type(type: PropertyValueType): PropertyChain<Value, Options>;
  runtimeType(runtimeType: string): PropertyChain<Value, Options>;
  columnType(columnType: ColumnType | AnyString): PropertyChain<Value, Options>;
  columnTypes(...columnTypes: (ColumnType | AnyString)[]): PropertyChain<Value, Options>;
  length(length: number): PropertyChain<Value, Options>;
  precision(precision: number): PropertyChain<Value, Options>;
  scale(scale: number): PropertyChain<Value, Options>;
  returning(returning?: boolean): PropertyChain<Value, Options>;
  unsigned(unsigned?: boolean): PropertyChain<Value, Options>;
  hydrate(hydrate?: boolean): PropertyChain<Value, Options>;
  encrypted(encrypted?: boolean | EncryptedOptions): PropertyChain<Value, Options>;
  concurrencyCheck(concurrencyCheck?: boolean): PropertyChain<Value, Options>;
  generated(generated: string | GeneratedColumnCallback<any>): PropertyChain<Value, Options>;
  check(check: string | CheckCallback<any>): PropertyChain<Value, Options>;
  setter(setter?: boolean): PropertyChain<Value, Options>;
  getter(getter?: boolean): PropertyChain<Value, Options>;
  getterName(getterName: string): PropertyChain<Value, Options>;
  serializedPrimaryKey(serializedPrimaryKey?: boolean): PropertyChain<Value, Options>;
  serializer(
    serializer: (value: SerializerValue<Value, Options>, options?: SerializeOptions<any>) => any,
  ): PropertyChain<Value, Options>;
  serializedName(serializedName: string): PropertyChain<Value, Options>;
  groups(...groups: string[]): PropertyChain<Value, Options>;
  customOrder(...customOrder: string[] | number[] | boolean[]): PropertyChain<Value, Options>;
  extra(extra: string): PropertyChain<Value, Options>;
  ignoreSchemaChanges(
    ...ignoreSchemaChanges: ('type' | 'extra' | 'default' | 'collation')[]
  ): PropertyChain<Value, Options>;
  /** Explicitly specify index on a property. When a string name is passed, it enables type-safe `using` in `FindOptions`. */
  index<N extends string>(name: N): PropertyChain<Value, Omit<Options, 'index'> & { index: N }>;
  index(index?: boolean): PropertyChain<Value, Options>;
  /** Set column as unique. When a string name is passed, it enables type-safe `using` in `FindOptions`. (SQL only) */
  unique<N extends string>(name: N): PropertyChain<Value, Omit<Options, 'unique'> & { unique: N }>;
  unique(unique?: boolean): PropertyChain<Value, Options>;
  comment(comment: string): PropertyChain<Value, Options>;
  collation(collation: string): PropertyChain<Value, Options>;
  sequence(sequence: SequenceOptions | number): PropertyChain<Value, Options>;
  accessor(accessor?: string | boolean): PropertyChain<Value, Options>;

  // Kind-restricted methods — return type resolves to `never` on wrong kind, preventing misuse.
  // Uses Options['kind'] (already present), avoiding a 3rd type parameter.

  // Relation-only methods (not available on embedded/enum/scalar properties)
  eager(
    eager?: boolean,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  cascade(
    ...cascade: Cascade[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  strategy(
    strategy: LoadStrategy | `${LoadStrategy}`,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  filters(
    filters: FilterOptions,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  mappedBy(
    mappedBy: (keyof Value & string) | ((e: Value) => any),
  ): HasKind<Options, '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  inversedBy(
    inversedBy: (keyof Value & string) | ((e: Value) => any),
  ): HasKind<Options, 'm:1' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  owner(): HasKind<Options, '1:1' | 'm:n'> extends true
    ? PropertyChain<Value, Omit<Options, 'owner'> & { owner: true }>
    : never;
  mapToPk(): HasKind<Options, 'm:1' | '1:1'> extends true
    ? Options extends { lazyRef: true }
      ? never
      : PropertyChain<Value, Omit<Options, 'mapToPk'> & { mapToPk: true }>
    : never;
  orphanRemoval(
    orphanRemoval?: boolean,
  ): HasKind<Options, '1:m' | '1:1'> extends true ? PropertyChain<Value, Options> : never;
  discriminator(
    discriminator: string,
  ): HasKind<Options, 'm:1' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  discriminatorMap(
    discriminatorMap: Dictionary<string>,
  ): HasKind<Options, 'm:1' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;

  /** Resolve this read-only to-one relation via a subquery on another entity (see {@doclink relationships#to-one-relations-through-another-entity | To-one relations through another entity}). */
  through(
    through: () => EntityName,
  ): HasKind<Options, 'm:1' | '1:1'> extends true ? PropertyChain<Value, Options> : never;

  // M:N-only methods (not available on other relation kinds, embedded, or scalars)
  pivotTable(pivotTable: string): HasKind<Options, 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  pivotEntity(
    pivotEntity: () => EntityName,
  ): HasKind<Options, 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  fixedOrder(fixedOrder?: boolean): HasKind<Options, 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  fixedOrderColumn(
    fixedOrderColumn: string,
  ): HasKind<Options, 'm:n'> extends true ? PropertyChain<Value, Options> : never;

  array(): Options extends { kind: infer K extends string }
    ? K extends 'embedded' | 'enum'
      ? PropertyChain<Value, Omit<Options, 'array'> & { array: true }>
      : never
    : PropertyChain<Value, Omit<Options, 'array'> & { array: true }>;

  // Embedded-only methods
  prefix(prefix: string | boolean): HasKind<Options, 'embedded'> extends true ? PropertyChain<Value, Options> : never;
  prefixMode(
    prefixMode: EmbeddedPrefixMode,
  ): HasKind<Options, 'embedded'> extends true ? PropertyChain<Value, Options> : never;
  object(object?: boolean): HasKind<Options, 'embedded'> extends true ? PropertyChain<Value, Options> : never;

  // Enum-only methods
  nativeEnumName(nativeEnumName: string): HasKind<Options, 'enum'> extends true ? PropertyChain<Value, Options> : never;

  // Relation-only methods — gated to prevent misuse on scalar/enum/embedded properties
  orderBy(
    ...orderBy: QueryOrderMap<object>[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  where(
    ...where: FilterQuery<object>[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  joinColumn(
    joinColumn: string,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  joinColumns(
    ...joinColumns: string[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  inverseJoinColumn(
    inverseJoinColumn: string,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  inverseJoinColumns(
    ...inverseJoinColumns: string[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  referenceColumnName(
    referenceColumnName: string,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  referencedColumnNames(
    ...referencedColumnNames: string[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  ownColumns(
    ...ownColumns: string[]
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  targetKey(
    targetKey: keyof Value & string,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  deleteRule(
    deleteRule: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  updateRule(
    updateRule: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  deferMode(
    deferMode: DeferMode | `${DeferMode}`,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  createForeignKeyConstraint(
    createForeignKeyConstraint?: boolean,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
  foreignKeyName(
    foreignKeyName: string,
  ): HasKind<Options, 'm:1' | '1:m' | '1:1' | 'm:n'> extends true ? PropertyChain<Value, Options> : never;
}

// Compile-time assertions: PropertyChain must cover exactly all builder keys.
// Forward: every BuilderKey exists in PropertyChain
type AssertTrue<_ extends true> = never;
type _AssertPropertyChainComplete = AssertTrue<BuilderKeys extends keyof PropertyChain<any, any> ? true : false>;
// Reverse: PropertyChain has no extra keys beyond BuilderKeys
type _AssertPropertyChainNoExtras = AssertTrue<
  Exclude<keyof PropertyChain<any, any>, BuilderKeys> extends never ? true : false
>;
// Parameter-level sync assertion lives in tests/defineEntity.test.ts to avoid
// instantiating the full builder class in production builds (~680 instantiations).

/** @internal */
export class UniversalPropertyOptionsBuilder<
  in out Value,
  in out Options,
  in out IncludeKeys extends BuilderKeys,
> implements Record<Exclude<UniversalPropertyKeys, ExcludeKeys>, any> {
  '~options': Options;

  '~type'?: {
    value: Value;
  };

  constructor(options: any) {
    this['~options'] = options;
  }

  protected assignOptions(options: EmptyOptions): any {
    return new UniversalPropertyOptionsBuilder({ ...this['~options'], ...options });
  }

  /**
   * Set the TypeScript type of the property.
   */
  $type<T>(): UniversalPropertyOptionsBuilder<T, Options, IncludeKeys>;

  /**
   * Set the TypeScript type for custom types that map to objects.
   * This method provides type safety for custom types by specifying the runtime type,
   * raw database value type, and optional serialized type.
   *
   * @template Runtime - The runtime type that the property will have in JavaScript
   * @template Raw - The raw value type as stored in the database
   * @template Serialized - The type when serialized (defaults to Raw)
   * @returns PropertyOptionsBuilder with IType wrapper for type safety
   */
  $type<Runtime, Raw, Serialized = Raw>(): UniversalPropertyOptionsBuilder<
    IType<Runtime, Raw, Serialized>,
    Options,
    IncludeKeys
  >;

  $type(): UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys> {
    return this.assignOptions({});
  }

  /**
   * Alias for `fieldName`.
   */
  name<T extends string>(
    name: T,
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'fieldName'> & { fieldName: T }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ name });
  }

  /**
   * Specify database column name for this property.
   *
   * @see https://mikro-orm.io/docs/naming-strategy
   */
  fieldName<T extends string>(
    fieldName: T,
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'fieldName'> & { fieldName: T }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ fieldName });
  }

  /**
   * Specify database column names for this property.
   * Same as `fieldName` but for composite FKs.
   *
   * @see https://mikro-orm.io/docs/naming-strategy
   */
  fieldNames(...fieldNames: string[]): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ fieldNames });
  }

  /**
   * Specify an exact database column type for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. This option is only for simple properties represented by a single column. (SQL only)
   */
  columnType(
    columnType: ColumnType | AnyString,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ columnType });
  }

  /**
   * Specify an exact database column type for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. This option is suitable for composite keys, where one property is represented by multiple columns. (SQL only)
   */
  columnTypes(
    ...columnTypes: (ColumnType | AnyString)[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ columnTypes });
  }

  /**
   * Explicitly specify the runtime type.
   *
   * @see https://mikro-orm.io/docs/metadata-providers
   * @see https://mikro-orm.io/docs/custom-types
   */
  type<TType extends PropertyValueType>(
    type: TType,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ type });
  }

  /**
   * Runtime type of the property. This is the JS type that your property is mapped to, e.g. `string` or `number`, and is normally inferred automatically via `reflect-metadata`.
   * In some cases, the inference won't work, and you might need to specify the `runtimeType` explicitly - the most common one is when you use a union type with null like `foo: number | null`.
   */
  runtimeType(runtimeType: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ runtimeType });
  }

  /**
   * Set length of database column, used for datetime/timestamp/varchar column types for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  length(length: number): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ length });
  }

  /**
   * Set precision of database column to represent the number of significant digits. (SQL only)
   */
  precision(precision: number): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ precision });
  }

  /**
   * Set scale of database column to represents the number of digits after the decimal point. (SQL only)
   */
  scale(scale: number): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ scale });
  }

  /**
   * Explicitly specify the auto increment of the primary key.
   */
  autoincrement(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'autoincrement'> & { autoincrement: true }, IncludeKeys>,
    IncludeKeys
  >;
  autoincrement(
    autoincrement: false,
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'autoincrement'> & { autoincrement: false }, IncludeKeys>,
    IncludeKeys
  >;
  autoincrement(
    autoincrement = true,
  ):
    | Pick<
        UniversalPropertyOptionsBuilder<Value, Omit<Options, 'autoincrement'> & { autoincrement: true }, IncludeKeys>,
        IncludeKeys
      >
    | Pick<
        UniversalPropertyOptionsBuilder<Value, Omit<Options, 'autoincrement'> & { autoincrement: false }, IncludeKeys>,
        IncludeKeys
      > {
    return this.assignOptions({ autoincrement });
  }

  /**
   * Add the property to the `returning` clause of inserts, updates and upserts, reloading the database value into the entity.
   */
  returning(returning = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ returning });
  }

  /**
   * Automatically set the property value when entity gets created, executed during flush operation.
   */
  onCreate(
    onCreate: (entity: any, em: EntityManager) => MaybeArray<Value, Options>,
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, Options & { onCreate: (...args: any[]) => any }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ onCreate });
  }

  /**
   * Automatically update the property value every time entity gets updated, executed during flush operation.
   */
  onUpdate(
    onUpdate: (entity: any, em: EntityManager) => MaybeArray<Value, Options>,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ onUpdate });
  }

  /**
   * Specify default column value for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}.
   * This is a runtime value, assignable to the entity property. (SQL only)
   */
  default<T extends string | string[] | number | number[] | boolean | null | Date | Raw>(
    defaultValue: T,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Omit<Options, 'default'> & { default: T }, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ default: defaultValue });
  }

  /**
   * Specify SQL functions for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   * Since v4 you should use defaultRaw for SQL functions. e.g. now()
   */
  defaultRaw(
    defaultRaw: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options & { defaultRaw: string }, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ defaultRaw });
  }

  /**
   * Allow controlling `filters` option. This will be overridden with `em.fork` or `FindOptions` if provided.
   */
  filters(filters: FilterOptions): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ filters });
  }

  /**
   * Set to map some SQL snippet for the entity.
   *
   * @see https://mikro-orm.io/docs/defining-entities#formulas Formulas
   */
  formula<T extends string | FormulaCallback<any>>(
    formula: T,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Omit<Options, 'formula'> & { formula: T }, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ formula });
  }

  /**
   * For generated columns. This will be appended to the column type after the `generated always` clause.
   */
  generated(
    generated: string | GeneratedColumnCallback<any>,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ generated });
  }

  /**
   * Set column as nullable for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}.
   */
  nullable(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'nullable'> & { nullable: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ nullable: true });
  }

  /**
   * Set column as nullable without adding `| undefined` to the type.
   * Use this when the property is always explicitly set (e.g. in constructor) but can be `null`.
   */
  strictNullable(): Pick<
    UniversalPropertyOptionsBuilder<
      Value,
      Omit<Options, 'nullable' | 'strictNullable'> & { nullable: true; strictNullable: true },
      IncludeKeys
    >,
    IncludeKeys
  > {
    return this.assignOptions({ nullable: true });
  }

  /**
   * Set column as unsigned for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  unsigned(unsigned = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ unsigned });
  }

  /**
   * Set false to define {@link https://mikro-orm.io/docs/serializing#shadow-properties Shadow Property}.
   */
  persist(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'persist'> & { persist: true }, IncludeKeys>,
    IncludeKeys
  >;
  persist(
    persist: false,
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'persist'> & { persist: false }, IncludeKeys>,
    IncludeKeys
  >;
  persist(
    persist = true,
  ):
    | Pick<
        UniversalPropertyOptionsBuilder<Value, Omit<Options, 'persist'> & { persist: true }, IncludeKeys>,
        IncludeKeys
      >
    | Pick<
        UniversalPropertyOptionsBuilder<Value, Omit<Options, 'persist'> & { persist: false }, IncludeKeys>,
        IncludeKeys
      > {
    return this.assignOptions({ persist });
  }

  /**
   * Set false to disable hydration of this property. Useful for persisted getters.
   */
  hydrate(hydrate = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ hydrate });
  }

  /**
   * Enable `ScalarReference` wrapper for lazy values. Use this in combination with `lazy: true` to have a type-safe accessor object in place of the value.
   */
  ref(): Options extends { lazyRef: true }
    ? never
    : UniversalPropertyOptionsBuilder<Value, Omit<Options, 'ref'> & { ref: true }, IncludeKeys> {
    return this.assignOptions({ ref: true }) as any;
  }

  /**
   * Mark a to-one relation (`m:1`/`1:1`) as a {@apilink LazyRef} — the runtime value stays a plain entity
   * (no `Reference` wrapper) but the TypeScript type restricts access to the primary key until `Loaded<>`
   * narrows it. Type-level only; does not set `ref: true`. Not compatible with `.ref()` or `.mapToPk()` —
   * those chains are rejected in both directions at compile time.
   */
  lazyRef(): HasKind<Options, 'm:1' | '1:1'> extends true
    ? Options extends { ref: true } | { mapToPk: true }
      ? never
      : UniversalPropertyOptionsBuilder<Value, Omit<Options, 'lazyRef'> & { lazyRef: true }, IncludeKeys>
    : never {
    // purely type-level — no runtime metadata change
    return this as any;
  }

  /**
   * Set to true to omit the property when {@link https://mikro-orm.io/docs/serializing Serializing}.
   */
  hidden(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'hidden'> & { hidden: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ hidden: true });
  }

  /**
   * Store the value encrypted, see {@link https://mikro-orm.io/docs/encryption Encryption}. Use the `blindIndex` option
   * to allow querying the property for equality.
   */
  encrypted(
    encrypted: boolean | EncryptedOptions = true,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ encrypted });
  }

  /**
   * Set to true to enable {@link https://mikro-orm.io/docs/transactions#optimistic-locking Optimistic Locking} via version field. (SQL only)
   */
  version(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'version'> & { version: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ version: true });
  }

  /**
   * Set to true to enable {@link https://mikro-orm.io/docs/transactions#optimistic-locking Optimistic Locking} via concurrency fields.
   */
  concurrencyCheck(
    concurrencyCheck = true,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ concurrencyCheck });
  }

  /**
   * Explicitly specify index on a property.
   * When a string name is passed, it is captured as a literal type for use with the `using` option in `FindOptions`.
   */
  index<N extends string>(
    name: N,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Omit<Options, 'index'> & { index: N }, IncludeKeys>, IncludeKeys>;
  index(index?: boolean): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys>;
  index(index: boolean | string = true): any {
    return this.assignOptions({ index });
  }

  /**
   * Set column as unique for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   * When a string name is passed, it is captured as a literal type for use with the `using` option in `FindOptions`.
   */
  unique<N extends string>(
    name: N,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Omit<Options, 'unique'> & { unique: N }, IncludeKeys>, IncludeKeys>;
  unique(unique?: boolean): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys>;
  unique(unique: boolean | string = true): any {
    return this.assignOptions({ unique });
  }

  /**
   * Specify column with check constraints. (Postgres driver only)
   *
   * @see https://mikro-orm.io/docs/defining-entities#check-constraints
   */
  check(
    check: string | CheckCallback<any>,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ check });
  }

  /**
   * Set to omit the property from the select clause for lazy loading.
   *
   * @see https://mikro-orm.io/docs/defining-entities#lazy-scalar-properties
   */
  lazy(): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ lazy: true });
  }

  /**
   * Set true to define entity's unique primary key identifier.
   *
   * @see https://mikro-orm.io/docs/decorators#primarykey
   */
  primary(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'primary'> & { primary: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ primary: true });
  }

  /**
   * Set true to define the properties as setter. (virtual)
   *
   * @example
   * ```
   * @Property({ setter: true })
   * set address(value: string) {
   *     this._address = value.toLocaleLowerCase();
   * }
   * ```
   */
  setter(setter = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ setter });
  }

  /**
   * Set true to define the properties as getter. (virtual)
   *
   * @example
   * ```
   * @Property({ getter: true })
   * get fullName() {
   *   return this.firstName + this.lastName;
   * }
   * ```
   */
  getter(getter = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ getter });
  }

  /**
   * When defining a property over a method (not a getter, a regular function), you can use this option to point
   * to the method name.
   *
   * @example
   * ```
   * @Property({ getter: true })
   * getFullName() {
   *   return this.firstName + this.lastName;
   * }
   * ```
   */
  getterName(getterName: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ getterName });
  }

  /**
   * Set to define serialized primary key for MongoDB. (virtual)
   * Alias for `@SerializedPrimaryKey()` decorator.
   *
   * @see https://mikro-orm.io/docs/decorators#serializedprimarykey
   */
  serializedPrimaryKey(
    serializedPrimaryKey = true,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ serializedPrimaryKey });
  }

  /**
   * Set to use serialize property. Allow to specify a callback that will be used when serializing a property.
   *
   * @see https://mikro-orm.io/docs/serializing#property-serializers
   */
  serializer(
    serializer: (value: Value, options?: SerializeOptions<any>) => any,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ serializer });
  }

  /**
   * Specify name of key for the serialized value.
   */
  serializedName(
    serializedName: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ serializedName });
  }

  /**
   * Specify serialization groups for `serialize()` calls. If a property does not specify any group, it will be included,
   * otherwise only properties with a matching group are included.
   */
  groups(...groups: string[]): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ groups });
  }

  /**
   * Specify a custom order based on the values. (SQL only)
   */
  customOrder(
    ...customOrder: string[] | number[] | boolean[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ customOrder });
  }

  /**
   * Specify comment of column for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  comment(comment: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ comment });
  }

  /**
   * Specify column-level collation for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   * Emits a `COLLATE` clause on the column definition; the accepted collation names are dialect-specific.
   */
  collation(collation: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ collation });
  }

  /**
   * Set the start value and increment of an autoincrement column. (SQL only)
   * A number is a shorthand for `{ startWith }`.
   * Applied only when the column is created (and by `orm.schema.clear()`), never diffed by the schema generator.
   */
  sequence(
    sequence: SequenceOptions | number,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ sequence: typeof sequence === 'number' ? { startWith: sequence } : sequence });
  }

  /** mysql only */
  extra(extra: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ extra });
  }

  /**
   * Set to avoid a perpetual diff from the {@link https://mikro-orm.io/docs/schema-generator Schema Generator} when columns are generated.
   *
   * @see https://mikro-orm.io/docs/defining-entities#sql-generated-columns
   */
  ignoreSchemaChanges(
    ...ignoreSchemaChanges: ('type' | 'extra' | 'default' | 'collation')[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ ignoreSchemaChanges });
  }

  array(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'array'> & { array: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ array: true });
  }

  /** for postgres, by default it uses text column with check constraint */
  nativeEnumName(
    nativeEnumName: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ nativeEnumName });
  }

  prefix(prefix: string | boolean): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ prefix });
  }

  prefixMode(
    prefixMode: EmbeddedPrefixMode,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ prefixMode });
  }

  object(object = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ object });
  }

  /** Set what actions on owning entity should be cascaded to the relationship. Defaults to [Cascade.PERSIST, Cascade.MERGE] (see {@doclink cascading}). */
  cascade(...cascade: Cascade[]): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ cascade });
  }

  /** Always load the relationship. Discouraged for use with to-many relations for performance reasons. */
  eager(eager = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ eager });
  }

  /** Override the default loading strategy for this property. This option has precedence over the global `loadStrategy`, but can be overridden by `FindOptions.strategy`. */
  strategy(
    strategy: LoadStrategy | `${LoadStrategy}`,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ strategy });
  }

  /** Set this side as owning. Owning side is where the foreign key is defined. This option is not required if you use `inversedBy` or `mappedBy` to distinguish owning and inverse side. */
  owner(): Pick<
    UniversalPropertyOptionsBuilder<Value, Omit<Options, 'owner'> & { owner: true }, IncludeKeys>,
    IncludeKeys
  > {
    return this.assignOptions({ owner: true });
  }

  /** For polymorphic relations. Specifies the property name that stores the entity type discriminator. Defaults to the property name. */
  discriminator(
    discriminator: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ discriminator });
  }

  /** For polymorphic relations. Custom mapping of discriminator values to entity class names. */
  discriminatorMap(
    discriminatorMap: Dictionary<string>,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ discriminatorMap });
  }

  /** Point to the inverse side property name. */
  inversedBy(
    inversedBy: keyof Value | ((e: Value) => any),
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ inversedBy });
  }

  /** Point to the owning side property name. */
  mappedBy(
    mappedBy: keyof Value | ((e: Value) => any),
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ mappedBy });
  }

  /** Condition for {@doclink collections#declarative-partial-loading | Declarative partial loading}. */
  where(
    ...where: FilterQuery<object>[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ where });
  }

  /** Set default ordering. */
  orderBy(
    ...orderBy: QueryOrderMap<object>[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ orderBy });
  }

  /** Force stable insertion order of items in the collection (see {@doclink collections | Collections}). */
  fixedOrder(fixedOrder = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ fixedOrder });
  }

  /** Override default order column name (`id`) for fixed ordering. */
  fixedOrderColumn(
    fixedOrderColumn: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ fixedOrderColumn });
  }

  /** Override default name for pivot table (see {@doclink naming-strategy | Naming Strategy}). */
  pivotTable(pivotTable: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ pivotTable });
  }

  /** Resolve this read-only to-one relation via a subquery on another entity (see {@doclink relationships#to-one-relations-through-another-entity | To-one relations through another entity}). */
  through(through: () => EntityName): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ through });
  }

  /** Set pivot entity for this relation (see {@doclink collections#custom-pivot-table-entity | Custom pivot table entity}). */
  pivotEntity(
    pivotEntity: () => EntityName,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ pivotEntity });
  }

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  joinColumn(joinColumn: string): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ joinColumn });
  }

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  joinColumns(
    ...joinColumns: string[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ joinColumns });
  }

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  inverseJoinColumn(
    inverseJoinColumn: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ inverseJoinColumn });
  }

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  inverseJoinColumns(
    ...inverseJoinColumns: string[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ inverseJoinColumns });
  }

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  referenceColumnName(
    referenceColumnName: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ referenceColumnName });
  }

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  referencedColumnNames(
    ...referencedColumnNames: string[]
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ referencedColumnNames });
  }

  /** Specify the property name on the target entity that this FK references instead of the primary key. */
  targetKey(targetKey: keyof Value): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ targetKey });
  }

  /** What to do when the target entity gets deleted. */
  deleteRule(
    deleteRule: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ deleteRule });
  }

  /** What to do when the reference to the target entity gets updated. */
  updateRule(
    updateRule: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ updateRule });
  }

  /** Map this relation to the primary key value instead of an entity. */
  mapToPk(): Options extends { lazyRef: true }
    ? never
    : Pick<
        UniversalPropertyOptionsBuilder<Value, Omit<Options, 'mapToPk'> & { mapToPk: true }, IncludeKeys>,
        IncludeKeys
      > {
    return this.assignOptions({ mapToPk: true }) as any;
  }

  /** Set the constraint type. Immediate constraints are checked for each statement, while deferred ones are only checked at the end of the transaction. Only for postgres unique constraints. */
  deferMode(
    deferMode: DeferMode | `${DeferMode}`,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ deferMode });
  }

  /** When a part of a composite column is shared in other properties, use this option to specify what columns are considered as owned by this property. This is useful when your composite property is nullable, but parts of it are not. */
  ownColumns(...ownColumns: string[]): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ ownColumns });
  }

  /** Enable/disable foreign key constraint creation on this relation */
  createForeignKeyConstraint(
    createForeignKeyConstraint = true,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ createForeignKeyConstraint });
  }

  /** Set a custom foreign key constraint name, overriding NamingStrategy.indexName(). */
  foreignKeyName(
    foreignKeyName: string,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ foreignKeyName });
  }

  /** Remove the entity when it gets disconnected from the relationship (see {@doclink cascading | Cascading}). */
  orphanRemoval(orphanRemoval = true): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ orphanRemoval });
  }

  accessor(
    accessor: string | boolean = true,
  ): Pick<UniversalPropertyOptionsBuilder<Value, Options, IncludeKeys>, IncludeKeys> {
    return this.assignOptions({ accessor });
  }
}

/** Empty options object used as the initial state for property builders. */
export interface EmptyOptions extends Partial<Record<UniversalPropertyKeys, unknown>> {}

/** @internal */
export class StringPropertyOptionsBuilder<Value, Options> extends UniversalPropertyOptionsBuilder<
  Value,
  Options,
  IncludeKeysForProperty
> {
  trim(): StringPropertyOptionsBuilder<Value, Options> {
    return this.withOptions({ trim: true });
  }

  lowercase(): StringPropertyOptionsBuilder<Value, Options> {
    return this.withOptions({ case: 'lower' });
  }

  uppercase(): StringPropertyOptionsBuilder<Value, Options> {
    return this.withOptions({ case: 'upper' });
  }

  private withOptions(options: StringTypeOptions): StringPropertyOptionsBuilder<Value, Options> {
    const type = (this['~options'] as Dictionary).type;
    const TypeClass = typeof type === 'function' ? type : type.constructor;
    const currentOptions = typeof type === 'function' ? {} : type.options;

    return new StringPropertyOptionsBuilder({
      ...this['~options'],
      type: new TypeClass({ ...currentOptions, ...options }),
    });
  }
}

/** @internal */
export class OneToManyOptionsBuilderOnlyMappedBy<Value extends object> extends UniversalPropertyOptionsBuilder<
  Value,
  EmptyOptions & { kind: '1:m' },
  IncludeKeysForOneToManyOptions
> {
  /** Point to the owning side property name. */
  override mappedBy(
    mappedBy: keyof Value | ((e: Value) => any),
  ): Pick<
    UniversalPropertyOptionsBuilder<Value, EmptyOptions & { kind: '1:m' }, IncludeKeysForOneToManyOptions>,
    IncludeKeysForOneToManyOptions
  > {
    return this.assignOptions({ mappedBy });
  }
}

function createPropertyBuilders<Types extends Record<string, any>>(
  options: Types,
): {
  [K in keyof Types]: () => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<Types[K]>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
} {
  return Object.fromEntries(
    Object.entries(options).map(([key, value]) => [key, () => new UniversalPropertyOptionsBuilder({ type: value })]),
  ) as any;
}

// Simplified constraint for relation targets - avoids expensive structural check against 6-parameter generic
type EntityTarget = { '~entity': any } | EntityClass;

const propertyBuilders: PropertyBuilders = {
  ...createPropertyBuilders(types),

  bigint: <Mode extends 'bigint' | 'number' | 'string' = 'bigint'>(mode?: Mode) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.bigint<Mode>>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: new types.bigint(mode) }),

  array: <T = string>(toJsValue: (i: string) => T = i => i as T, toDbValue: (i: T) => string = i => i as string) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.array<T>>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: new types.array(toJsValue, toDbValue) }),

  decimal: <Mode extends 'number' | 'string' = 'string'>(mode?: Mode) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.decimal<Mode>>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: new types.decimal(mode) }),

  double: <Mode extends 'number' | 'string' = 'number'>(mode?: Mode) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.double<Mode>>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: new types.double(mode) }),

  json: <T>() => new UniversalPropertyOptionsBuilder<T, EmptyOptions, IncludeKeysForProperty>({ type: types.json }),

  string: () =>
    new StringPropertyOptionsBuilder<InferPropertyValueType<typeof types.string>, EmptyOptions>({
      type: types.string,
    }),

  text: () =>
    new StringPropertyOptionsBuilder<InferPropertyValueType<typeof types.text>, EmptyOptions>({
      type: types.text,
    }),

  formula: <T>(formula: string | FormulaCallback<any>) =>
    new UniversalPropertyOptionsBuilder<T, EmptyOptions, IncludeKeysForProperty>({ formula }),

  datetime: (length?: number) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.datetime>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: types.datetime, length }),

  time: (length?: number) =>
    new UniversalPropertyOptionsBuilder<
      InferPropertyValueType<typeof types.time>,
      EmptyOptions,
      IncludeKeysForProperty
    >({ type: types.time, length }),

  type: <T extends PropertyValueType>(type: T) =>
    new UniversalPropertyOptionsBuilder<InferPropertyValueType<T>, EmptyOptions, IncludeKeysForProperty>({ type }),

  enum: <const T extends readonly (number | string)[] | Dictionary | (() => Dictionary)>(items?: T) =>
    new UniversalPropertyOptionsBuilder<
      T extends () => Dictionary
        ? ValueOf<ReturnType<T>>
        : T extends readonly (infer Value)[]
          ? Value
          : T extends Dictionary
            ? ValueOf<T>
            : T,
      EmptyOptions,
      IncludeKeysForEnumOptions
    >({
      enum: true,
      items,
    }),

  embedded: (target: any) =>
    new UniversalPropertyOptionsBuilder({
      entity: () => target,
      kind: 'embedded',
    }) as any,

  manyToMany: (target: any) =>
    new UniversalPropertyOptionsBuilder({
      entity: () => target,
      kind: 'm:n',
    }) as any,

  manyToOne: (target: any) =>
    new UniversalPropertyOptionsBuilder({
      entity: () => target,
      kind: 'm:1',
    }) as any,

  oneToMany: (target: any) =>
    new OneToManyOptionsBuilderOnlyMappedBy({
      entity: () => target,
      kind: '1:m',
    }) as any,

  oneToOne: (target: any) =>
    new UniversalPropertyOptionsBuilder({
      entity: () => target,
      kind: '1:1',
    }) as any,
} as PropertyBuilders;

type PropertyBuildersOverrideKeys =
  | 'bigint'
  | 'array'
  | 'decimal'
  | 'double'
  | 'json'
  | 'string'
  | 'text'
  | 'datetime'
  | 'time'
  | 'enum';

/** Map of factory functions for creating type-safe property builders (scalars, enums, embeddables, and relations). */
export type PropertyBuilders = {
  [K in Exclude<keyof typeof types, PropertyBuildersOverrideKeys>]: () => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<(typeof types)[K]>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
} & {
  bigint: <Mode extends 'bigint' | 'number' | 'string' = 'bigint'>(
    mode?: Mode,
  ) => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<typeof types.bigint<Mode>>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
  array: <T = string>(
    toJsValue?: (i: string) => T,
    toDbValue?: (i: T) => string,
  ) => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<typeof types.array<T>>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
  decimal: <Mode extends 'number' | 'string' = 'string'>(
    mode?: Mode,
  ) => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<typeof types.decimal<Mode>>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
  double: <Mode extends 'number' | 'string' = 'number'>(
    mode?: Mode,
  ) => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<typeof types.double<Mode>>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
  json: <T>() => UniversalPropertyOptionsBuilder<T, EmptyOptions, IncludeKeysForProperty>;
  string: () => StringPropertyOptionsBuilder<InferPropertyValueType<typeof types.string>, EmptyOptions>;
  text: () => StringPropertyOptionsBuilder<InferPropertyValueType<typeof types.text>, EmptyOptions>;
  formula: <T>(
    formula: string | FormulaCallback<any>,
  ) => UniversalPropertyOptionsBuilder<T, EmptyOptions, IncludeKeysForProperty>;
  datetime: (
    length?: number,
  ) => UniversalPropertyOptionsBuilder<
    InferPropertyValueType<typeof types.datetime>,
    EmptyOptions,
    IncludeKeysForProperty
  >;
  time: (
    length?: number,
  ) => UniversalPropertyOptionsBuilder<InferPropertyValueType<typeof types.time>, EmptyOptions, IncludeKeysForProperty>;
  type: <T extends PropertyValueType>(
    type: T,
  ) => UniversalPropertyOptionsBuilder<InferPropertyValueType<T>, EmptyOptions, IncludeKeysForProperty>;
  enum: <const T extends readonly (number | string)[] | Dictionary | (() => Dictionary)>(
    items?: T,
  ) => UniversalPropertyOptionsBuilder<
    T extends () => Dictionary
      ? ValueOf<ReturnType<T>>
      : T extends readonly (infer Value)[]
        ? Value
        : T extends Dictionary
          ? ValueOf<T>
          : T,
    EmptyOptions,
    IncludeKeysForEnumOptions
  >;
  embedded: <Target extends EntityTarget | EntityTarget[]>(
    target: Target,
  ) => PropertyChain<InferEntity<Target extends (infer T)[] ? T : Target>, EmptyOptions & { kind: 'embedded' }>;
  manyToMany: <Target extends EntityTarget>(
    target: Target,
  ) => PropertyChain<InferEntity<Target>, EmptyOptions & { kind: 'm:n' }>;
  manyToOne: <Target extends EntityTarget | EntityTarget[]>(
    target: Target,
  ) => PropertyChain<InferEntity<Target extends (infer T)[] ? T : Target>, EmptyOptions & { kind: 'm:1' }>;
  oneToMany: <Target extends EntityTarget>(
    target: Target,
  ) => PropertyChain<InferEntity<Target>, EmptyOptions & { kind: '1:m' }>;
  oneToOne: <Target extends EntityTarget | EntityTarget[]>(
    target: Target,
  ) => PropertyChain<InferEntity<Target extends (infer T)[] ? T : Target>, EmptyOptions & { kind: '1:1' }>;
};

function getBuilderOptions(builder: any) {
  return '~options' in builder ? builder['~options'] : builder;
}

/** Own keys + base entity keys (when TBase is not `never`). Guards against `keyof never = string | number | symbol`. */
type AllKeys<TProperties, TBase> = keyof TProperties | (IsNever<TBase> extends true ? never : keyof TBase);

// Loose `where` filter for index/unique definitions. Using the fully inferred entity
// (`InferEntityFromProperties`) here forces eager evaluation while contextually typing the
// `defineEntity` argument, which is circular for self-referencing relations (e.g. `() => m:1(Self)`).
// A shallow key-only shape breaks that cycle, at the cost of per-property value typing and
// unknown-key rejection in the filter (the `unknown` values make `FilterQuery` accept any key).
// GH #7440 dodged the same trap for `filters.cond` by falling back to a loose `Dictionary` there.
type PartialWhere<TProperties, TBase> = string | FilterQuery<{ [K in AllKeys<TProperties, TBase> & string]?: unknown }>;

// mirrors FilterDefResolved with `FilterQuery<any>` instead of the inferred entity to avoid circular type inference (GH #7440)
type DefineEntityFilterMap = Dictionary<{
  name: string;
  cond:
    | Dictionary
    | ((
        args: Dictionary,
        type: 'read' | 'update' | 'delete',
        em: any,
        options?: FindOptions<any, any, any, any> | FindOneOptions<any, any, any, any>,
        entityName?: string,
      ) => MaybePromise<FilterQuery<any>>);
  default?: boolean;
  entity?: EntityName<any> | EntityName<any>[];
  args?: boolean;
  strict?: boolean;
  rls?: boolean | { setting?: string };
}>;

// non-fresh `filters` checked only against a map with optional props cycle through `repository` (GH #8478), so this arm lists required props only
type DefineEntityFilterMapLoose = Dictionary<{
  name: string;
  cond: Dictionary;
}>;

/** Metadata descriptor for `defineEntity()`, combining entity options with property definitions. */
export interface EntityMetadataWithProperties<
  TName extends string,
  TTableName extends string,
  TProperties extends Record<string, any>,
  TPK extends (keyof TProperties)[] | undefined = undefined,
  TBase = never,
  TRepository = never,
  TForceObject extends boolean = false,
  TDiscriminatorColumn extends string | undefined = undefined,
  TDiscriminatorValue extends string | number | undefined = undefined,
  TBaseDiscriminatorColumn extends string | undefined = undefined,
  TEmbeddable extends boolean = false,
  TForceUndefined extends boolean = false,
  TParams = never,
> extends Omit<
  Partial<EntityMetadata<InferEntityFromProperties<TProperties, TPK, TBase, TRepository>>>,
  | 'properties'
  | 'extends'
  | 'primaryKeys'
  | 'hooks'
  | 'discriminator'
  | 'discriminatorColumn'
  | 'discriminatorValue'
  | 'versionProperty'
  | 'concurrencyCheckKeys'
  | 'serializedPrimaryKey'
  | 'indexes'
  | 'uniques'
  | 'triggers'
  | 'repository'
  | 'filters'
  | 'orderBy'
  | 'expression'
> {
  name: TName;
  tableName?: TTableName;
  // Uses ~entity marker for fast type inference (avoids expensive EntitySchema matching).
  // Also accepts entity constructors for class-based entities. The optional `~discriminatorColumn`
  // marker lets the child narrow the inherited discriminator property to its literal value (GH #7677).
  extends?:
    | { '~entity': TBase; '~discriminatorColumn'?: TBaseDiscriminatorColumn }
    | (EntityCtor<TBase> & { '~discriminatorColumn'?: TBaseDiscriminatorColumn });
  properties: TProperties | ((properties: PropertyBuilders) => TProperties);
  primaryKeys?: TPK & NoInfer<InferPrimaryKeyConstraint<TProperties>>[];
  hooks?: DefineEntityHooks;
  // Capture the repository type for InferEntity to include EntityRepositoryType
  repository?: () => TRepository;
  // loose arm only when a repository is inferred, so non-fresh filters stay fully checked without one
  filters?: DefineEntityFilterMap | IsNever<TRepository, never, DefineEntityFilterMapLoose>;
  /**
   * SQL query (or an aggregation in MongoDB) that maps to a {@doclink virtual-entities | virtual entity}, or for view
   * entities, the view definition. Annotate the callback options with `ExpressionOptions` to declare input parameters.
   */
  expression?:
    | string
    | ((
        em: any,
        where: ObjectQuery<InferEntityFromProperties<TProperties, TPK, TBase, TRepository>>,
        options: Omit<
          FindOptions<InferEntityFromProperties<TProperties, TPK, TBase, TRepository>, any, any, any>,
          'params'
        > & { params?: TParams },
        stream?: boolean,
      ) => MaybePromise<Raw | object | string>);
  forceObject?: TForceObject;
  /** Hydrate `null` as `undefined` for this entity and infer nullable properties as `T | undefined`. */
  forceUndefined?: TForceUndefined;
  // Captured as a literal so `NarrowDiscriminator` can keep the discriminator required for
  // polymorphic embeddables, where the ORM cannot auto-fill it (the value picks the subtype).
  embeddable?: TEmbeddable;

  // Table-per-type inheritance (each entity has its own table)
  inheritance?: 'tpt';

  // use keyof TProperties (+ keyof TBase when present) instead of EntityKey<T> to avoid circular type inference
  orderBy?:
    | { [K in Extract<AllKeys<TProperties, TBase>, string>]?: QueryOrderKeysFlat }
    | { [K in Extract<AllKeys<TProperties, TBase>, string>]?: QueryOrderKeysFlat }[];
  // Captured as const literals (overriding `EntityMetadata`'s broad types) so children form a
  // proper discriminated union narrowed to their `discriminatorValue` (GH #7677).
  discriminator?: TDiscriminatorColumn;
  /** Alias for `discriminator`. */
  discriminatorColumn?: TDiscriminatorColumn;
  discriminatorValue?: TDiscriminatorValue;
  versionProperty?: NoInfer<AllKeys<TProperties, TBase>>;
  concurrencyCheckKeys?: Set<NoInfer<AllKeys<TProperties, TBase>>>;
  serializedPrimaryKey?: NoInfer<AllKeys<TProperties, TBase>>;
  indexes?: {
    properties?: NoInfer<AllKeys<TProperties, TBase>> | NoInfer<AllKeys<TProperties, TBase>>[];
    name?: string;
    type?: string;
    options?: Dictionary;
    expression?: string | IndexCallback<InferEntityFromProperties<TProperties, TPK, TBase>>;
    where?: NoInfer<PartialWhere<TProperties, TBase>>;
    columns?: IndexColumnOptions[];
    include?: NoInfer<AllKeys<TProperties, TBase>> | NoInfer<AllKeys<TProperties, TBase>>[];
    fillFactor?: number;
    invisible?: boolean;
    disabled?: boolean;
    clustered?: boolean;
  }[];
  uniques?: {
    properties?: NoInfer<AllKeys<TProperties, TBase>> | NoInfer<AllKeys<TProperties, TBase>>[];
    name?: string;
    options?: Dictionary;
    expression?: string | IndexCallback<InferEntityFromProperties<TProperties, TPK, TBase>>;
    where?: NoInfer<PartialWhere<TProperties, TBase>>;
    deferMode?: DeferMode | `${DeferMode}`;
    columns?: IndexColumnOptions[];
    include?: NoInfer<AllKeys<TProperties, TBase>> | NoInfer<AllKeys<TProperties, TBase>>[];
    fillFactor?: number;
    disabled?: boolean;
  }[];
  triggers?: {
    name?: string;
    timing: 'before' | 'after' | 'instead of';
    events: ('insert' | 'update' | 'delete' | 'truncate')[];
    forEach?: 'row' | 'statement';
    body?: string | Raw | TriggerCallback<InferEntityFromProperties<TProperties, TPK, TBase>>;
    when?: string;
    expression?: string;
    deferMode?: DeferMode | `${DeferMode}`;
  }[];
}

/** Defines an entity schema using property builders, with full type inference from the property definitions. */
export function defineEntity<
  const TName extends string,
  const TTableName extends string,
  const TProperties extends Record<string, any>,
  const TPK extends (keyof TProperties)[] | undefined = undefined,
  const TBase = never,
  const TRepository = never,
  const TForceObject extends boolean = false,
  const TDiscriminatorColumn extends string | undefined = undefined,
  const TDiscriminatorValue extends string | number | undefined = undefined,
  const TBaseDiscriminatorColumn extends string | undefined = undefined,
  const TEmbeddable extends boolean = false,
  const TForceUndefined extends boolean = false,
  TParams = never,
>(
  meta: EntityMetadataWithProperties<
    TName,
    TTableName,
    TProperties,
    TPK,
    TBase,
    TRepository,
    TForceObject,
    TDiscriminatorColumn,
    TDiscriminatorValue,
    TBaseDiscriminatorColumn,
    TEmbeddable,
    TForceUndefined,
    TParams
  >,
): EntitySchemaWithMeta<
  TName,
  TTableName,
  MaybeForceUndefined<
    InferEntityFromProperties<
      TProperties,
      TPK,
      TBase,
      TRepository,
      TForceObject,
      TBaseDiscriminatorColumn,
      TDiscriminatorValue,
      TEmbeddable,
      TForceUndefined,
      TParams
    >,
    EffectiveForceUndefined<TForceUndefined, TBase>
  >,
  TBase,
  TProperties,
  EntityCtor<
    MaybeForceUndefined<
      InferEntityFromProperties<
        TProperties,
        TPK,
        TBase,
        TRepository,
        TForceObject,
        TBaseDiscriminatorColumn,
        TDiscriminatorValue,
        TEmbeddable,
        TForceUndefined,
        TParams
      >,
      EffectiveForceUndefined<TForceUndefined, TBase>
    >
  >,
  TDiscriminatorColumn
>;

/** Defines an entity schema for an existing class, combining the class with property builders. */
export function defineEntity<
  const TEntity = any,
  const TProperties extends Record<string, any> = Record<string, any>,
  const TClassName extends string = string,
  const TTableName extends string = string,
  const TBase = never,
  const TClass extends EntityCtor = EntityCtor<TEntity>,
>(
  meta: Omit<Partial<EntityMetadata<TEntity>>, 'properties' | 'extends' | 'className' | 'tableName' | 'hooks'> & {
    class: TClass;
    className?: TClassName;
    tableName?: TTableName;
    extends?: TBase;
    properties: TProperties | ((properties: PropertyBuilders) => TProperties);
    hooks?: DefineEntityHooks<TEntity>;
  },
): EntitySchemaWithMeta<TClassName, TTableName, TEntity, TBase, TProperties, TClass>;

export function defineEntity(
  meta:
    | (Omit<Partial<EntityMetadata>, 'properties' | 'extends'> & {
        extends?: EntityName;
        properties: Record<string, any> | ((properties: PropertyBuilders) => Record<string, any>);
      })
    | EntityMetadataWithProperties<any, any, any, any, any, any, any>,
): EntitySchemaWithMeta<any, any, any, any, any, any> {
  const { properties: propertiesOrGetter, ...options } = meta;
  const propertyOptions =
    typeof propertiesOrGetter === 'function' ? propertiesOrGetter(propertyBuilders) : propertiesOrGetter;
  const properties = {};
  const values = new Map<string, any>();
  for (const [key, builder] of Object.entries(propertyOptions)) {
    if (typeof builder === 'function') {
      Object.defineProperty(properties, key, {
        get: () => {
          let value = values.get(key);
          if (value === undefined) {
            value = getBuilderOptions(builder());
            values.set(key, value);
          }
          return value;
        },
        set: (value: any) => {
          values.set(key, value);
        },
        enumerable: true,
      });
    } else {
      Object.defineProperty(properties, key, {
        value: getBuilderOptions(builder),
        writable: true,
        enumerable: true,
      });
    }
  }
  return new EntitySchema({ properties, ...options } as any) as EntitySchemaWithMeta<any, any, any, any, any>;
}

defineEntity.properties = propertyBuilders;
/** Shorthand alias for `defineEntity.properties` - the property builders for use in `defineEntity()`. */
export { propertyBuilders as p };

type EntityHookValue<T, K extends keyof EventSubscriber<T>> = (keyof T | NonNullable<EventSubscriber<T>[K]>)[];

/** Lifecycle hook definitions for entities created via `defineEntity()`. */
export interface DefineEntityHooks<T = any> {
  onInit?: EntityHookValue<T, 'onInit'>;
  onLoad?: EntityHookValue<T, 'onLoad'>;
  beforeCreate?: EntityHookValue<T, 'beforeCreate'>;
  afterCreate?: EntityHookValue<T, 'afterCreate'>;
  beforeUpdate?: EntityHookValue<T, 'beforeUpdate'>;
  afterUpdate?: EntityHookValue<T, 'afterUpdate'>;
  beforeUpsert?: EntityHookValue<T, 'beforeUpsert'>;
  afterUpsert?: EntityHookValue<T, 'afterUpsert'>;
  beforeDelete?: EntityHookValue<T, 'beforeDelete'>;
  afterDelete?: EntityHookValue<T, 'afterDelete'>;
}

type PropertyValueType = PropertyOptions<any>['type'];

type InferPropertyValueType<T extends PropertyValueType> = T extends string
  ? InferTypeByString<T>
  : T extends NumberConstructor
    ? number
    : T extends StringConstructor
      ? string
      : T extends BooleanConstructor
        ? boolean
        : T extends DateConstructor
          ? Date
          : T extends ArrayConstructor
            ? string[]
            : T extends Constructor<infer TType>
              ? TType extends Type<infer TValue, any>
                ? NonNullable<TValue>
                : TType
              : T extends Type<infer TValue, any>
                ? NonNullable<TValue>
                : any;

type InferTypeByString<T extends string> = T extends keyof typeof types
  ? InferJSType<(typeof types)[T]>
  : InferColumnType<T>;

type InferJSType<T> = T extends typeof Type<infer TValue, any> ? NonNullable<TValue> : never;

type InferColumnType<T extends string> = T extends
  | 'int'
  | 'int4'
  | 'integer'
  | 'bigint'
  | 'int8'
  | 'int2'
  | 'tinyint'
  | 'smallint'
  | 'mediumint'
  ? number
  : T extends 'double' | 'double precision' | 'real' | 'float8' | 'decimal' | 'numeric' | 'float' | 'float4'
    ? number
    : T extends
          | 'datetime'
          | 'time'
          | 'time with time zone'
          | 'timestamp'
          | 'timestamp with time zone'
          | 'timetz'
          | 'timestamptz'
          | 'date'
          | 'interval'
      ? Date
      : T extends
            | 'ObjectId'
            | 'objectId'
            | 'character varying'
            | 'varchar'
            | 'char'
            | 'character'
            | 'uuid'
            | 'text'
            | 'tinytext'
            | 'mediumtext'
            | 'longtext'
            | 'enum'
        ? string
        : T extends 'boolean' | 'bool' | 'bit'
          ? boolean
          : T extends 'blob' | 'tinyblob' | 'mediumblob' | 'longblob' | 'bytea'
            ? Buffer
            : T extends 'point' | 'line' | 'lseg' | 'box' | 'circle' | 'path' | 'polygon' | 'geometry'
              ? number[]
              : T extends 'tsvector' | 'tsquery'
                ? string[]
                : T extends 'json' | 'jsonb'
                  ? any
                  : any;

// Methods using `<Entity extends this>` in BaseEntity resolve `this` to BaseEntity
// in intersection types, losing the entity's own properties. We fix this by prepending
// correctly-typed method signatures from IWrappedEntity (which uses explicit Entity generic)
// before the Base in the intersection — TypeScript picks earlier overloads first.
type BaseEntityMethodKeys = 'toObject' | 'toPOJO' | 'serialize' | 'assign' | 'populate' | 'init' | 'toReference';

// `in out` skips variance measurement, which would otherwise structurally compare every `IWrappedEntity` method whenever two inferred entity types meet
interface BaseEntityMethods<in out Entity extends object> extends Pick<IWrappedEntity<Entity>, BaseEntityMethodKeys> {}

// Applied once on the resolved entity type: anything per property would be re-instantiated on every
// inference round of the `defineEntity()` call and blow up the type benchmark.
type MaybeForceUndefined<Entity, ForceUndefined> = [ForceUndefined] extends [true]
  ? { [K in keyof Entity]: SwapNull<Entity[K]> }
  : Entity;

// `null` never appears at runtime with `forceUndefined`, so it becomes `undefined` in the inferred type,
// including inside `ScalarReference` (which wraps the nullability) while keeping any `Opt`/`Hidden` brands.
type SwapNull<Value> = [Value] extends [ScalarReference<infer Inner>]
  ? [Extract<keyof Value, symbol>] extends [never]
    ? ScalarReference<SwapNull<Inner>>
    : ScalarReference<SwapNull<Inner>> & Pick<Value, Extract<keyof Value, symbol>>
  : null extends Value
    ? Exclude<Value, null> | undefined
    : Value;

// `forceUndefined` is inherited from the base entity's `[Config]`, so subclasses need not repeat it.
type EffectiveForceUndefined<Flag, Base> = [Flag] extends [true]
  ? true
  : IsNever<Base> extends true
    ? false
    : [Base] extends [{ [Config]?: infer C }]
      ? [NonNullable<C>] extends [{ forceUndefined: true }]
        ? true
        : false
      : false;

/** Infers the entity type from a `defineEntity()` properties map, resolving builders, base classes, and primary keys. */
export type InferEntityFromProperties<
  Properties extends Record<string, any>,
  PK extends (keyof Properties)[] | undefined = undefined,
  Base = never,
  Repository = never,
  ForceObject extends boolean = false,
  BaseDiscriminatorColumn extends string | undefined = undefined,
  DiscriminatorValue extends string | number | undefined = undefined,
  Embeddable extends boolean = false,
  ForceUndefined extends boolean = false,
  Params = never,
> = (IsNever<Base> extends true
  ? {}
  : Base extends { toObject(...args: any[]): any }
    ? BaseEntityMethods<
        {
          -readonly [K in keyof Properties]: InferBuilderValue<MaybeReturnType<Properties[K]>>;
        } & {
          [PrimaryKeyProp]?: InferCombinedPrimaryKey<Properties, PK, Base>;
        } & (IsNever<Repository> extends true
            ? {}
            : { [EntityRepositoryType]?: Repository extends Constructor<infer R> ? R : Repository }) &
          NarrowDiscriminator<
            Omit<Base, typeof PrimaryKeyProp>,
            BaseDiscriminatorColumn,
            DiscriminatorValue,
            Embeddable
          >
      >
    : {}) & {
  -readonly [K in keyof Properties]: InferBuilderValue<MaybeReturnType<Properties[K]>>;
} & {
  [PrimaryKeyProp]?: InferCombinedPrimaryKey<Properties, PK, Base>;
} & (IsNever<Repository> extends true
    ? {}
    : { [EntityRepositoryType]?: Repository extends Constructor<infer R> ? R : Repository }) &
  (IsNever<Base> extends true
    ? {}
    : NarrowDiscriminator<Omit<Base, typeof PrimaryKeyProp>, BaseDiscriminatorColumn, DiscriminatorValue, Embeddable>) &
  (ForceObject extends true ? { [Config]?: DefineConfig<{ forceObject: true }> } : {}) &
  (ForceUndefined extends true ? { [Config]?: DefineConfig<{ forceUndefined: true }> } : {}) &
  (IsNever<Params> extends true ? {} : { [ExpressionParams]?: Params }) & {
    [IndexHints]?: [Omit<ExtractBaseProperties<Base>, keyof Properties> & Properties];
  };

// Recovers a base entity's (already-merged) property builders from its `[IndexHints]` marker; `{}`
// when there is no base or it's a decorator class. Because each base's marker is itself built this way,
// the merge is transitive across multi-level `extends`, so inferred Kysely columns and index hints span
// the full ancestor chain (own props win on clash).
type ExtractBaseProperties<Base> = [ExtractDefineEntityProperties<Base>] extends [infer P extends Record<string, any>]
  ? [P] extends [never]
    ? {}
    : P
  : {};

// Recovers the `[OptionalProps]` declaration of a base entity, so `NarrowDiscriminator` can extend
// it instead of replacing it; `never` when there is none.
type ExtractOptionalProps<Base> = Base extends { [OptionalProps]?: infer K } ? (K extends string ? K : never) : never;

// Narrows the inherited discriminator property on `Base` to the literal `DiscValue` so a union
// of sibling subtypes forms a proper discriminated union (GH #7677), and marks it optional for
// `em.create()`, as the ORM fills it in from the schema (GH #8200). Falls through to `Base` when
// either marker is absent (parent without `discriminatorColumn`, or self-defined entity).
// Polymorphic embeddables keep the discriminator required — there the provided value is the only
// thing that identifies which subtype a plain object is, so it cannot be auto-filled.
type NarrowDiscriminator<
  Base,
  DiscColumn extends string | undefined,
  DiscValue,
  Embeddable extends boolean = false,
> = DiscColumn extends string
  ? DiscColumn extends keyof Base
    ? DiscValue extends string | number
      ? Embeddable extends true
        ? Omit<Base, DiscColumn> & { [K in DiscColumn]: DiscValue }
        : Omit<Base, DiscColumn | typeof OptionalProps> & { [K in DiscColumn]: DiscValue } & {
            [OptionalProps]?: DiscColumn | ExtractOptionalProps<Base>;
          }
      : Base
    : Base
  : Base;

// Combines primary keys from child properties and base entity
type InferCombinedPrimaryKey<Properties extends Record<string, any>, PK, Base> = PK extends undefined
  ? CombinePrimaryKeys<InferPrimaryKey<Properties>, ExtractBasePrimaryKey<Base>>
  : PK;

// Extract primary key from base entity type, falling back to `_id`/`id`/`uuid` detection (as in `Primary`) for plain classes without `[PrimaryKeyProp]`
type ExtractBasePrimaryKey<Base> = typeof PrimaryKeyProp extends keyof Base
  ? Base extends { [PrimaryKeyProp]?: infer BasePK }
    ? BasePK
    : never
  : [keyof Base] extends [never] // a structurally empty base would falsely match the weak `{ _id?: any }` check below
    ? never
    : Base extends { _id?: any }
      ? '_id'
      : Base extends { id?: any }
        ? 'id'
        : Base extends { uuid?: any }
          ? 'uuid'
          : never;

// Combine child and base primary keys into a union
type CombinePrimaryKeys<ChildPK, BasePK> = [ChildPK] extends [never]
  ? BasePK
  : [BasePK] extends [never]
    ? IsUnion<ChildPK> extends true
      ? ChildPK[]
      : ChildPK
    : ChildPK | BasePK;

/** Extracts the primary key property names from a properties map by finding builders with `primary: true`. */
export type InferPrimaryKey<Properties extends Record<string, any>> = {
  [K in keyof Properties]: MaybeReturnType<Properties[K]> extends { '~options': { primary: true } } ? K : never;
}[keyof Properties];

/** Like InferPrimaryKey, but skips evaluating function return types to prevent circular inference (GH #7445). */
export type InferPrimaryKeyConstraint<Properties extends Record<string, any>> = {
  [K in keyof Properties]: Properties[K] extends (...args: any) => any
    ? K
    : Properties[K] extends { '~options': { primary: true } }
      ? K
      : never;
}[keyof Properties];

type InferBuilderValue<Builder> = Builder extends { '~type'?: { value: infer Value }; '~options'?: infer Options }
  ? MaybeHidden<
      MaybeOpt<
        MaybeScalarRef<
          MaybeNullable<MaybeRelationRef<MaybeMapToPk<MaybeArray<Value, Options>, Options>, Options>, Options>,
          Options
        >,
        Options
      >,
      Options
    >
  : never;

type MaybeArray<Value, Options> = Options extends { array: true } ? Value[] : Value;

/** The runtime value passed to a custom serializer — the property value as stored on the entity (e.g. `Collection`/`Ref` for relations). Skips `MaybeMapToPk`, as its `Primary<Value>` branch is too costly for the type checker. */
type SerializerValue<Value, Options> = MaybeNullable<MaybeRelationRef<MaybeArray<Value, Options>, Options>, Options>;

type MaybeMapToPk<Value, Options> = Options extends { mapToPk: true } ? Primary<Value> : Value;

type MaybeNullable<Value, Options> = Options extends { nullable: true }
  ? Options extends { strictNullable: true }
    ? Value | null
    : Value | null | undefined
  : Value;

type MaybeRelationRef<Value, Options> = Options extends { mapToPk: true }
  ? Value
  : Options extends { lazyRef: true; kind: '1:1' | 'm:1' }
    ? Value extends object
      ? LazyRef<Value>
      : never
    : Options extends { ref: true; kind: '1:1' }
      ? Value extends object
        ? Ref<Value>
        : never
      : Options extends { ref: true; kind: 'm:1' }
        ? Value extends object
          ? Ref<Value>
          : never
        : Options extends { kind: '1:m' }
          ? Value extends object
            ? Collection<Value>
            : never
          : Options extends { kind: 'm:n' }
            ? Value extends object
              ? Collection<Value>
              : never
            : Value;

type MaybeScalarRef<Value, Options> = Options extends { kind: '1:1' | 'm:1' | '1:m' | 'm:n' }
  ? Value
  : Options extends { ref: true }
    ? ScalarReference<Value>
    : Value;

type IsAllPropsOpt<T> = [Exclude<keyof T, symbol>] extends [never]
  ? false
  : { [K in Exclude<keyof T, symbol>]-?: T[K] extends Opt ? never : K }[Exclude<keyof T, symbol>] extends never
    ? true
    : false;

type MaybeOpt<Value, Options> = Options extends { mapToPk: true }
  ? Value extends Opt<infer OriginalValue>
    ? OriginalValue
    : Value
  : Options extends
        | { autoincrement: true }
        | { onCreate: Function }
        | { default: string | string[] | number | number[] | boolean | null | Date | Raw }
        | { defaultRaw: string }
        | { persist: false }
        | { version: true }
        | { formula: string | ((...args: any[]) => any) }
    ? Opt<NonNullable<Value>> | Extract<Value, null | undefined>
    : Options extends { kind: 'embedded' }
      ? IsAllPropsOpt<Value> extends true
        ? Opt<NonNullable<Value>> | Extract<Value, null | undefined>
        : Value
      : Value;

type MaybeHidden<Value, Options> = Options extends { hidden: true }
  ? Hidden<NonNullable<Value>> | Extract<Value, null | undefined>
  : Value;

type ValueOf<T extends Dictionary> = T[keyof T] extends infer V
  ? V extends (...args: any[]) => any
    ? never
    : V
  : never;

type IsUnion<T, U = T> = T extends U ? ([U] extends [T] ? false : true) : false;
