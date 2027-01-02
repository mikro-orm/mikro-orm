import type {
  AnyEntity,
  Constructor,
  EntityName,
  AnyString,
  CheckCallback,
  GeneratedColumnCallback,
  FormulaCallback,
  FilterQuery,
  Dictionary,
  AutoPath,
  EntityClass,
  IndexCallback,
  ObjectQuery,
  Raw,
  SchemaColumns,
  TriggerDef,
  PolicyDef,
} from '../typings.js';
import type { Cascade, LoadStrategy, DeferMode, QueryOrderMap, EmbeddedPrefixMode } from '../enums.js';
import type { Type, types } from '../types/index.js';
import type { EntityManager } from '../EntityManager.js';
import type { FilterOptions, FindOptions } from '../drivers/IDatabaseDriver.js';
import type { SerializeOptions } from '../serialization/EntitySerializer.js';

/** Supported PostgreSQL partitioning strategies. */
export type EntityPartitionType = 'hash' | 'list' | 'range';

/**
 * Partition key expression for PostgreSQL partitioned tables.
 *
 * You can use:
 * - a property name, e.g. `'type'`
 * - a list of property names for composite expressions, e.g. `['tenant', 'createdAt']`
 * - a raw SQL expression string, e.g. `"date_trunc('month', created_at)"`
 * - a callback that receives schema column mappings and returns SQL
 */
export type EntityPartitionExpression<E = AnyEntity> =
  | (keyof E & string)
  | readonly (keyof E & string)[]
  | AnyString
  | ((columns: SchemaColumns<E>) => string);

/** Explicit child partition definition for PostgreSQL `list` and `range` partitioning. */
export interface EntityPartition<E = AnyEntity> {
  /**
   * Optional child table name. Defaults to `<tableName>_<index>`. A single `.` is treated as a
   * `schema.table` separator; names with more than one `.` are rejected to avoid ambiguity.
   */
  name?: string;
  /** Partition bound clause, either as `for values ...` or the trailing part such as `in (...)`, `from ... to ...`, or `default`. */
  values: string;
}

/**
 * PostgreSQL table partitioning definition.
 *
 * - `hash` partitions generate child tables automatically from the partition count
 * - `list` and `range` partitions require explicit child partition definitions
 */
export type EntityPartitionBy<E = AnyEntity> =
  | {
      type: Extract<EntityPartitionType, 'hash'>;
      expression: EntityPartitionExpression<E>;
      /**
       * Hash partition fan-out: either a number (auto-named as `${tableName}_N`) or an array of
       * explicit partition names in remainder order. Names may be `schema.name` to create the
       * child in a non-default schema.
       */
      partitions: number | readonly string[];
    }
  | {
      type: Exclude<EntityPartitionType, 'hash'>;
      expression: EntityPartitionExpression<E>;
      /** Explicit child partitions created in the order provided. */
      partitions: EntityPartition<E>[];
    };

export type EntityOptions<T, E = T extends EntityClass<infer P> ? P : T> = {
  /** Override default collection/table name. Alias for `collection`. */
  tableName?: string;
  /** Sets the schema name. */
  schema?: string;
  /** Override default collection/table name. Alias for `tableName`. */
  collection?: string;
  /**
   * Set default ordering for this entity. This ordering is applied when:
   * - Querying the entity directly via `em.find()`, `em.findAll()`, etc.
   * - Populating the entity as a relation
   *
   * All orderings are combined together. Precedence (highest to lowest):
   * 1. Runtime `FindOptions.orderBy`
   * 2. Relation-level `@OneToMany({ orderBy })` / `@ManyToMany({ orderBy })`
   * 3. Entity-level `@Entity({ orderBy })`
   */
  orderBy?: QueryOrderMap<E> | QueryOrderMap<E>[];
  /** For {@doclink inheritance-mapping#single-table-inheritance | Single Table Inheritance}. Property name on the entity that stores the discriminator value. */
  discriminator?: (T extends EntityClass<infer P> ? keyof P : string) | AnyString;
  /** For {@doclink inheritance-mapping#single-table-inheritance | Single Table Inheritance}. Override the discriminator column name (the property is named via `discriminator`; defaults to the naming-strategy-derived column). */
  discriminatorColumn?: string;
  /** For {@doclink inheritance-mapping#single-table-inheritance | Single Table Inheritance}. */
  discriminatorMap?: Dictionary<string>;
  /** For {@doclink inheritance-mapping#single-table-inheritance | Single Table Inheritance}. */
  discriminatorValue?: number | string;
  /** Set inheritance strategy: 'tpt' for {@doclink inheritance-mapping#table-per-type-inheritance-tpt | Table-Per-Type} inheritance. When set on the root entity, each entity in the hierarchy gets its own table with a FK from child PK to parent PK. */
  inheritance?: 'tpt';
  /**	Enforce use of constructor when creating managed entity instances. */
  forceConstructor?: boolean;
  /** Specify constructor parameters to be used in `em.create` or when `forceConstructor` is enabled. Those should be names of declared entity properties in the same order as your constructor uses them. The ORM tries to infer those automatically, use this option in case the inference fails. */
  constructorParams?: (T extends EntityClass<infer P> ? keyof P : string)[];
  /** Specify comment to table. (SQL only) */
  comment?: string;
  /**	Marks entity as abstract, such entities are inlined during discovery. */
  abstract?: boolean;
  /** Disables change tracking - such entities are ignored during flush. */
  readonly?: boolean;
  /** Hydrate `null` values as `undefined` for this entity, overriding the global `forceUndefined` option. */
  forceUndefined?: boolean;
  /** Marks entity as {@doclink virtual-entities | virtual}. This is set automatically when you use `expression` option (unless `view` is set). */
  virtual?: boolean;
  /**
   * Marks entity as a database view. Unlike virtual entities which evaluate expressions at query time,
   * view entities create actual database views. The `expression` option must be provided when `view` is true.
   * View entities are read-only by default.
   *
   * Use `view: true` for regular views, or `view: { materialized: true }` for materialized views (PostgreSQL only).
   * Materialized views store the query results and must be refreshed to update data.
   * Use `view: { materialized: true, withData: false }` to create an unpopulated materialized view.
   */
  view?: boolean | { materialized?: boolean; withData?: boolean };
  /** Used to make ORM aware of externally defined triggers. This is needed for MS SQL Server multi inserts, ignored in other dialects. */
  hasTriggers?: boolean;
  /** Database triggers to create for this entity's table. (SQL drivers only) */
  triggers?: TriggerDef<E>[];
  /** PostgreSQL row level security policies for this entity's table. Declaring policies implicitly enables RLS. */
  policies?: PolicyDef<E>[];
  /** Enables PostgreSQL row level security on this entity's table. `'force'` also enforces it for the table owner. Set to `false` to keep declared policies staged while leaving RLS disabled. */
  rowLevelSecurity?: boolean | 'force';
  /**
   * PostgreSQL partitioning definition for this table.
   *
   * Partitioned tables are tracked by the schema generator and introspected back from PostgreSQL.
   * Changing an existing partition layout still requires a manual migration.
   */
  partitionBy?: EntityPartitionBy<E>;
  // we need to use `em: any` here otherwise an expression would not be assignable with more narrow type like `SqlEntityManager`
  // also return type is unknown as it can be either QB instance (which we cannot type here) or array of POJOs (e.g. for mongodb)
  /** SQL query that maps to a {@doclink virtual-entities | virtual entity}, or for view entities, the view definition. */
  expression?:
    | string
    | ((em: any, where: ObjectQuery<E>, options: FindOptions<E, any, any, any>, stream?: boolean) => object);
  /** Set {@doclink repositories#custom-repository | custom repository class}. */
  repository?: () => Constructor;
};

export interface PropertyOptions<Owner> {
  /**
   * Alias for `fieldName`.
   */
  name?: string;
  /**
   * Specify database column name for this property.
   *
   * @see https://mikro-orm.io/docs/naming-strategy
   */
  fieldName?: string;
  /**
   * Specify database column names for this property.
   * Same as `fieldName` but for composite FKs.
   *
   * @see https://mikro-orm.io/docs/naming-strategy
   */
  fieldNames?: string[];
  /**
   * Specify an exact database column type for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. This option is only for simple properties represented by a single column. (SQL only)
   */
  columnType?: ColumnType | AnyString;
  /**
   * Specify an exact database column type for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. This option is suitable for composite keys, where one property is represented by multiple columns. (SQL only)
   */
  columnTypes?: (ColumnType | AnyString)[];
  /**
   * Explicitly specify the runtime type.
   *
   * @see https://mikro-orm.io/docs/metadata-providers
   * @see https://mikro-orm.io/docs/custom-types
   */
  type?:
    | keyof typeof types
    | 'ObjectId'
    | Date
    | Constructor<AnyEntity>
    | Constructor<Type<any>>
    | Type<any>
    | (() => unknown)
    | ColumnType
    | AnyString;
  /**
   * Runtime type of the property. This is the JS type that your property is mapped to, e.g. `string` or `number`, and is normally inferred automatically via `reflect-metadata`.
   * In some cases, the inference won't work, and you might need to specify the `runtimeType` explicitly - the most common one is when you use a union type with null like `foo: number | null`.
   */
  runtimeType?: string;
  /**
   * Set length of database column, used for datetime/timestamp/varchar column types for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  length?: number;
  /**
   * Set precision of database column to represent the number of significant digits. (SQL only)
   */
  precision?: number;
  /**
   * Set scale of database column to represents the number of digits after the decimal point. (SQL only)
   */
  scale?: number;
  /**
   * Explicitly specify the auto increment of the primary key.
   */
  autoincrement?: boolean;
  /**
   * Start value and increment of an autoincrement column. (SQL only)
   * Applied only when the column is created (and by `orm.schema.clear()`), never diffed by the schema generator.
   * `incrementBy` is not supported on MySQL, MariaDB and SQLite.
   */
  sequence?: SequenceOptions;
  /**
   * Add the property to the `returning` clause of inserts, updates and upserts, reloading the database value into the entity.
   */
  returning?: boolean;
  /**
   * Automatically set the property value when entity gets created, executed during flush operation.
   * @param entity
   */
  onCreate?: (entity: Owner, em: EntityManager) => any;
  /**
   * Automatically update the property value every time entity gets updated, executed during flush operation.
   * @param entity
   */
  onUpdate?: (entity: Owner, em: EntityManager) => any;
  /**
   * Specify default column value for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}.
   * This is a runtime value, assignable to the entity property. (SQL only)
   */
  default?: string | string[] | number | number[] | boolean | null | Date | Raw;
  /**
   * Specify SQL functions for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   * Since v4 you should use defaultRaw for SQL functions. e.g. now()
   */
  defaultRaw?: string | Raw;
  /**
   * Set to map some SQL snippet for the entity.
   *
   * @see https://mikro-orm.io/docs/defining-entities#formulas Formulas
   */
  formula?: string | FormulaCallback<Owner>;
  /**
   * For generated columns. This will be appended to the column type after the `generated always` clause.
   */
  generated?: string | Raw | GeneratedColumnCallback<Owner>;
  /**
   * Set column as nullable for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}.
   */
  nullable?: boolean;
  /**
   * Set column as unsigned for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  unsigned?: boolean;
  /**
   * Set false to define {@link https://mikro-orm.io/docs/serializing#shadow-properties Shadow Property}.
   */
  persist?: boolean;
  /**
   * Set false to disable hydration of this property. Useful for persisted getters.
   */
  hydrate?: boolean;
  /**
   * Enable `ScalarReference` wrapper for lazy values. Use this in combination with `lazy: true` to have a type-safe accessor object in place of the value.
   */
  ref?: boolean;
  /**
   * Set to true to omit the property when {@link https://mikro-orm.io/docs/serializing Serializing}.
   */
  hidden?: boolean;
  /**
   * Store the value encrypted, see {@link https://mikro-orm.io/docs/encryption Encryption}. The value is encrypted
   * in the application with AES-256-GCM, so the database only ever sees the ciphertext. Requires the `encryption.keys`
   * ORM option. Use the `blindIndex` option to allow querying the property for equality.
   */
  encrypted?: boolean | EncryptedOptions;
  /**
   * Set to true to enable {@link https://mikro-orm.io/docs/transactions#optimistic-locking Optimistic Locking} via version field. (SQL only)
   */
  version?: boolean;
  /**
   * Set to true to enable {@link https://mikro-orm.io/docs/transactions#optimistic-locking Optimistic Locking} via concurrency fields.
   */
  concurrencyCheck?: boolean;
  /**
   * Explicitly specify index on a property.
   */
  index?: boolean | string;
  /**
   * Set column as unique for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  unique?: boolean | string;
  /**
   * Specify column with check constraints. (Postgres driver only)
   *
   * @see https://mikro-orm.io/docs/defining-entities#check-constraints
   */
  check?: string | CheckCallback<Owner>;
  /**
   * Set to omit the property from the select clause for lazy loading.
   *
   * @see https://mikro-orm.io/docs/defining-entities#lazy-scalar-properties
   */
  lazy?: boolean;
  /**
   * Marks this property as an array. When used with a custom type, the type is automatically
   * wrapped in an `ArrayType` that delegates element conversion to the inner type.
   * The column type is inferred as `innerType[]` (e.g. `int[]`, `time[]`).
   */
  array?: boolean;
  /**
   * Set true to define entity's unique primary key identifier.
   * Alias for `@PrimaryKey()` decorator
   *
   * @see https://mikro-orm.io/docs/decorators#primarykey
   */
  primary?: boolean;
  /**
   * Set true to define the properties as setter. (virtual)
   *
   * @example
   * ```ts
   * @Property({ setter: true })
   * set address(value: string) {
   *     this._address = value.toLocaleLowerCase();
   * }
   * ```
   */
  setter?: boolean;
  /**
   * Set true to define the properties as getter. (virtual)
   *
   * @example
   * ```ts
   * @Property({ getter: true })
   * get fullName() {
   *   return this.firstName + this.lastName;
   * }
   * ```
   */
  getter?: boolean;
  /**
   * When defining a property over a method (not a getter, a regular function), you can use this option to point
   * to the method name.
   *
   * @example
   * ```ts
   * @Property({ getter: true })
   * getFullName() {
   *   return this.firstName + this.lastName;
   * }
   * ```
   */
  getterName?: keyof Owner;
  /**
   * When using a private property backed by a public get/set pair, use the `accessor` option to point to the other side.
   *
   * > The `fieldName` will be inferred based on the accessor name unless specified explicitly.
   *
   * If the `accessor` option points to something, the ORM will use the backing property directly.
   *
   * @example
   * ```ts
   * @Entity()
   * export class User {
   *   // the ORM will use the backing field directly
   *   @Property({ accessor: 'email' })
   *   private _email: string;
   *
   *   get email() {
   *     return this._email;
   *   }
   *
   *   set email() {
   *     return this._email;
   *   }
   * }
   *```
   *
   * If you want to the ORM to use your accessor internally too, use `accessor: true` on the get/set property instead.
   * This is handy if you want to use a native private property for the backing field.
   *
   * @example
   * ```ts
   * @Entity({ forceConstructor: true })
   * export class User {
   *   #email: string;
   *
   *   // the ORM will use the accessor internally
   *   @Property({ accessor: true })
   *   get email() {
   *     return this.#email;
   *   }
   *
   *   set email() {
   *     return this.#email;
   *   }
   * }
   * ```
   */
  accessor?: keyof Owner | AnyString | boolean;
  /**
   * Set to define serialized primary key for MongoDB. (virtual)
   * Alias for `@SerializedPrimaryKey()` decorator.
   *
   * @see https://mikro-orm.io/docs/decorators#serializedprimarykey
   */
  serializedPrimaryKey?: boolean;
  /**
   * Set to use serialize property. Allow to specify a callback that will be used when serializing a property.
   *
   * @see https://mikro-orm.io/docs/serializing#property-serializers
   */
  serializer?: (value: any, options?: SerializeOptions<any>) => any;
  /**
   * Specify name of key for the serialized value.
   */
  serializedName?: string;
  /**
   * Specify serialization groups for `serialize()` calls. If a property does not specify any group, it will be included,
   * otherwise only properties with a matching group are included.
   */
  groups?: string[];
  /**
   * Specify a custom order based on the values. (SQL only)
   */
  customOrder?: string[] | number[] | boolean[];
  /**
   * Specify comment of column for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   */
  comment?: string;
  /**
   * Specify column-level collation for {@link https://mikro-orm.io/docs/schema-generator Schema Generator}. (SQL only)
   * Emits a `COLLATE` clause on the column definition; the accepted collation names are dialect-specific.
   */
  collation?: string;
  /** mysql only */
  extra?: string;
  /**
   * Set to avoid a perpetual diff from the {@link https://mikro-orm.io/docs/schema-generator Schema Generator} when columns are generated.
   *
   * @see https://mikro-orm.io/docs/defining-entities#sql-generated-columns
   */
  ignoreSchemaChanges?: ('type' | 'extra' | 'default' | 'collation')[];
}

export interface ReferenceOptions<Owner, Target> extends PropertyOptions<Owner> {
  /** Set target entity type. For polymorphic relations, pass an array of entity types. */
  entity?: () => EntityName<Target> | EntityName[];

  /** Set what actions on owning entity should be cascaded to the relationship. Defaults to [Cascade.PERSIST, Cascade.MERGE] (see {@doclink cascading}). */
  cascade?: Cascade[];

  /** Always load the relationship. Discouraged for use with to-many relations for performance reasons. */
  eager?: boolean;

  /** Override the default loading strategy for this property. This option has precedence over the global `loadStrategy`, but can be overridden by `FindOptions.strategy`. */
  strategy?: LoadStrategy | `${LoadStrategy}`;

  /** Control filter parameters for the relation. This will serve as a default value when processing filters on this relation. It's value can be overridden via `em.fork()` or `FindOptions`. */
  filters?: FilterOptions;
}

/**
 * Inspired by https://github.com/typeorm/typeorm/blob/941b584ba135617e55d6685caef671172ec1dc03/src/driver/types/ColumnTypes.ts
 * @ignore
 */
export type ColumnType =
  | 'int'
  | 'int4'
  | 'integer'
  | 'bigint'
  | 'int8'
  | 'int2'
  | 'tinyint'
  | 'smallint'
  | 'mediumint'
  | 'double'
  | 'double precision'
  | 'real'
  | 'float8'
  | 'decimal'
  | 'numeric'
  | 'float'
  | 'float4'
  | 'datetime'
  | 'time'
  | 'time with time zone'
  | 'timestamp'
  | 'timestamp with time zone'
  | 'timetz'
  | 'timestamptz'
  | 'date'
  | 'interval'
  | 'character varying'
  | 'varchar'
  | 'char'
  | 'character'
  | 'uuid'
  | 'text'
  | 'tinytext'
  | 'mediumtext'
  | 'longtext'
  | 'boolean'
  | 'bool'
  | 'bit'
  | 'enum'
  | 'blob'
  | 'tinyblob'
  | 'mediumblob'
  | 'longblob'
  | 'bytea'
  | 'point'
  | 'line'
  | 'lseg'
  | 'box'
  | 'circle'
  | 'path'
  | 'polygon'
  | 'geometry'
  | 'tsvector'
  | 'tsquery'
  | 'json'
  | 'jsonb';

interface PolymorphicOptions {
  /**
   * For polymorphic relations. Specifies the property name that stores the entity type discriminator.
   * Defaults to the property name. Only used when `entity` returns an array of types.
   * For M:N relations, this is the column name in the pivot table.
   */
  discriminator?: string;

  /**
   * For polymorphic relations. Custom mapping of discriminator values to entity class names.
   * If not provided, table names are used as discriminator values.
   */
  discriminatorMap?: Dictionary<string>;
}

export interface ManyToOneOptions<Owner, Target, Through = Target>
  extends ReferenceOptions<Owner, Target>, PolymorphicOptions {
  /** Point to the inverse side property name. */
  inversedBy?: (string & keyof Target) | ((e: Target) => any);

  /** Resolve this read-only relation via a subquery on another entity: a pivot entity with FKs to both sides, or the target itself to pick a single item out of a to-many relation (see {@doclink relationships#to-one-relations-through-another-entity | To-one relations through another entity}). */
  through?: () => EntityName<Through>;

  /** Condition applied on the `through` entity. */
  where?: FilterQuery<Through>;

  /** Ordering applied on the `through` entity, the first matching row is used. */
  orderBy?: QueryOrderMap<Through> | QueryOrderMap<Through>[];

  /** Wrap the entity in {@apilink Reference} wrapper. */
  ref?: boolean;

  /** Use this relation as a primary key. */
  primary?: boolean;

  /** Map this relation to the primary key value instead of an entity. */
  mapToPk?: boolean;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  joinColumn?: string;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  joinColumns?: string[];

  /** When a part of a composite column is shared in other properties, use this option to specify what columns are considered as owned by this property. This is useful when your composite property is nullable, but parts of it are not. */
  ownColumns?: string[];

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  referenceColumnName?: string;

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  referencedColumnNames?: string[];

  /** Specify the property name on the target entity that this FK references instead of the primary key. */
  targetKey?: string & keyof Target;

  /** What to do when the target entity gets deleted. */
  deleteRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** What to do when the reference to the target entity gets updated. */
  updateRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** Set the constraint type. Immediate constraints are checked for each statement, while deferred ones are only checked at the end of the transaction. Only for postgres unique constraints. */
  deferMode?: DeferMode | `${DeferMode}`;

  /** Enable/disable foreign key constraint creation on this relation */
  createForeignKeyConstraint?: boolean;

  /** Set a custom foreign key constraint name, overriding NamingStrategy.indexName(). */
  foreignKeyName?: string;
}

export interface OneToManyOptions<Owner, Target> extends ReferenceOptions<Owner, Target> {
  /** Remove the entity when it gets disconnected from the relationship (see {@doclink cascading | Cascading}). */
  orphanRemoval?: boolean;

  /** Set default ordering. */
  orderBy?: QueryOrderMap<Target> | QueryOrderMap<Target>[];

  /** Condition for {@doclink collections#declarative-partial-loading | Declarative partial loading}. */
  where?: FilterQuery<Target>;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  joinColumn?: string;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  joinColumns?: string[];

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  inverseJoinColumn?: string;

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  inverseJoinColumns?: string[];

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  referenceColumnName?: string;

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  referencedColumnNames?: string[];

  /** Point to the owning side property name. */
  mappedBy: (string & keyof Target) | ((e: Target) => any);
}

export interface OneToOneOptions<Owner, Target, Through = Target>
  extends Partial<Omit<OneToManyOptions<Owner, Target>, 'orderBy' | 'where'>>, PolymorphicOptions {
  /** Set this side as owning. Owning side is where the foreign key is defined. This option is not required if you use `inversedBy` or `mappedBy` to distinguish owning and inverse side. */
  owner?: boolean;

  /** Resolve this read-only relation via a subquery on another entity: a pivot entity with FKs to both sides, or the target itself to pick a single item out of a to-many relation (see {@doclink relationships#to-one-relations-through-another-entity | To-one relations through another entity}). */
  through?: () => EntityName<Through>;

  /** Condition for {@doclink collections#declarative-partial-loading | Declarative partial loading}, or the condition applied on the `through` entity. */
  where?: FilterQuery<Through>;

  /** Ordering applied on the `through` entity, the first matching row is used. */
  orderBy?: QueryOrderMap<Through> | QueryOrderMap<Through>[];

  /** Point to the inverse side property name. */
  inversedBy?: (string & keyof Target) | ((e: Target) => any);

  /** Wrap the entity in {@apilink Reference} wrapper. */
  ref?: boolean;

  /** Use this relation as a primary key. */
  primary?: boolean;

  /** Map this relation to the primary key value instead of an entity. */
  mapToPk?: boolean;

  /** When a part of a composite column is shared in other properties, use this option to specify what columns are considered as owned by this property. This is useful when your composite property is nullable, but parts of it are not. */
  ownColumns?: string[];

  /** Specify the property name on the target entity that this FK references instead of the primary key. */
  targetKey?: string & keyof Target;

  /** What to do when the target entity gets deleted. */
  deleteRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** What to do when the reference to the target entity gets updated. */
  updateRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** Set the constraint type. Immediate constraints are checked for each statement, while deferred ones are only checked at the end of the transaction. Only for postgres unique constraints. */
  deferMode?: DeferMode | `${DeferMode}`;

  /** Set a custom foreign key constraint name, overriding NamingStrategy.indexName(). */
  foreignKeyName?: string;

  /** Enable/disable foreign key constraint creation on this relation */
  createForeignKeyConstraint?: boolean;
}

export interface ManyToManyOptions<Owner, Target> extends ReferenceOptions<Owner, Target>, PolymorphicOptions {
  /** Set this side as owning. Owning side is where the foreign key is defined. This option is not required if you use `inversedBy` or `mappedBy` to distinguish owning and inverse side. */
  owner?: boolean;

  /** Point to the inverse side property name. */
  inversedBy?: (string & keyof Target) | ((e: Target) => any);

  /** Point to the owning side property name. */
  mappedBy?: (string & keyof Target) | ((e: Target) => any);

  /** Condition for {@doclink collections#declarative-partial-loading | Declarative partial loading}. */
  where?: FilterQuery<Target>;

  /** Set default ordering. */
  orderBy?: QueryOrderMap<Target> | QueryOrderMap<Target>[];

  /** Force stable insertion order of items in the collection (see {@doclink collections | Collections}). */
  fixedOrder?: boolean;

  /** Override default order column name (`id`) for fixed ordering. */
  fixedOrderColumn?: string;

  /** Override default name for pivot table (see {@doclink naming-strategy | Naming Strategy}). */
  pivotTable?: string;

  /** Set pivot entity for this relation (see {@doclink collections#custom-pivot-table-entity | Custom pivot table entity}). */
  pivotEntity?: () => EntityName;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  joinColumn?: string;

  /** Override the default database column name on the owning side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  joinColumns?: string[];

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  inverseJoinColumn?: string;

  /** Override the default database column name on the inverse side (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  inverseJoinColumns?: string[];

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is only for simple properties represented by a single column. */
  referenceColumnName?: string;

  /** Override the default database column name on the target entity (see {@doclink naming-strategy | Naming Strategy}). This option is suitable for composite keys, where one property is represented by multiple columns. */
  referencedColumnNames?: string[];

  /** What to do when the target entity gets deleted. */
  deleteRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** What to do when the reference to the target entity gets updated. */
  updateRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;

  /** Enable/disable foreign key constraint creation on this relation */
  createForeignKeyConstraint?: boolean;
}

export interface EmbeddedOptions<Owner, Target> extends PropertyOptions<Owner> {
  entity?: () => EntityName<Target> | EntityName[];
  prefix?: string | boolean;
  prefixMode?: EmbeddedPrefixMode;
  object?: boolean;
  array?: boolean;
}

export interface EmbeddableOptions<Owner> {
  /** Specify constructor parameters to be used in `em.create` or when `forceConstructor` is enabled. Those should be names of declared entity properties in the same order as your constructor uses them. The ORM tries to infer those automatically, use this option in case the inference fails. */
  constructorParams?: (Owner extends EntityClass<infer P> ? keyof P : string)[];
  /** For polymorphic embeddables. Property name on the embeddable class that stores the discriminator value. */
  discriminator?: (Owner extends EntityClass<infer P> ? keyof P : string) | AnyString;
  /** For polymorphic embeddables. Override the discriminator column name (the property is named via `discriminator`; defaults to the naming-strategy-derived column). */
  discriminatorColumn?: string;
  discriminatorMap?: Dictionary<string>;
  discriminatorValue?: number | string;
  abstract?: boolean;
}

export interface EnumOptions<T> extends PropertyOptions<T> {
  items?: readonly (number | string)[] | Dictionary | (() => Dictionary);
  array?: boolean;
  /** for postgres, by default it uses text column with check constraint */
  nativeEnumName?: string;
}

export interface SequenceOptions {
  /** The first value the autoincrement column generates. */
  startWith?: number;
  /** The step between generated values. Not supported on MySQL, MariaDB and SQLite. */
  incrementBy?: number;
}

export interface PrimaryKeyOptions<T> extends PropertyOptions<T> {}

export interface SerializedPrimaryKeyOptions<T> extends PropertyOptions<T> {
  type?: any;
}

type MaybeArray<T> = T | T[];
type Properties<T, H extends string> = MaybeArray<AutoPath<T, H>>;

/** Options for column within an index, supporting advanced index features like prefix length and collation. */
export interface IndexColumnOptions {
  /** Column name or property path. */
  name: string;
  /** Sort order for the column (default: ASC). */
  sort?: 'ASC' | 'DESC' | 'asc' | 'desc';
  /** NULLS ordering for the column (PostgreSQL). */
  nulls?: 'FIRST' | 'LAST' | 'first' | 'last';
  /** Prefix length for the column (MySQL, MariaDB). */
  length?: number;
  /** Collation for the column (PostgreSQL, SQLite, or MySQL/MariaDB via expression). */
  collation?: string;
}

interface BaseOptions<T, H extends string> {
  name?: string;
  properties?: T extends EntityClass<infer P> ? Properties<P, H> : Properties<T, H>;
  options?: Dictionary;
  expression?: string | (T extends EntityClass<infer P> ? IndexCallback<P> : IndexCallback<T>);
  /**
   * Advanced column options for the index.
   * When specified, allows fine-grained control over each column in the index including
   * sort order, nulls ordering, prefix length, and collation.
   * If both `columns` and `properties` are specified, `columns` takes precedence for index creation.
   */
  columns?: IndexColumnOptions[];
  /**
   * Columns to include in the index but not as part of the key (PostgreSQL, MSSQL).
   * These columns are stored in the leaf level of the index but not used for searching.
   */
  include?: T extends EntityClass<infer P> ? Properties<P, H> : Properties<T, H>;
  /** Fill factor for the index as a percentage 0-100 (PostgreSQL, MSSQL). */
  fillFactor?: number;
  /**
   * Predicate for partial indexes. Object form is a `FilterQuery` and is portable across
   * SQL drivers and MongoDB; string form is a raw SQL fragment (SQL drivers only).
   *
   * Native support: PostgreSQL, SQLite, MSSQL (`WHERE`), MongoDB (`partialFilterExpression`).
   * MySQL 8.0.13+ / Oracle: emulated via `CASE WHEN` functional index (uniqueness only enforced
   * where the predicate holds). MariaDB is not supported — it has no inline expression indexes;
   * define a virtual generated column and index that instead.
   */
  where?: string | FilterQuery<NoInfer<T> extends EntityClass<infer P> ? P : NoInfer<T>>;
}

export interface UniqueOptions<T, H extends string = string> extends BaseOptions<T, H> {
  deferMode?: DeferMode | `${DeferMode}`;
  /**
   * Whether the index is disabled (MSSQL only).
   * A disabled index is not used for query planning and is not maintained on writes.
   * It can be re-enabled later using `ALTER INDEX ... REBUILD`.
   */
  disabled?: boolean;
}

export interface IndexOptions<T, H extends string = string> extends BaseOptions<T, H> {
  type?: string;
  /**
   * Whether the index is invisible/hidden from the query optimizer (MySQL 8+, MariaDB 10.6+, MongoDB).
   * An invisible index is still maintained on writes but not used for query planning.
   * Useful for testing the impact of removing an index before actually dropping it.
   */
  invisible?: boolean;
  /**
   * Whether the index is disabled (MSSQL only).
   * A disabled index is not used for query planning and is not maintained on writes.
   * It can be re-enabled later using `ALTER INDEX ... REBUILD`.
   */
  disabled?: boolean;
  /**
   * Whether the index should be clustered (MariaDB, MSSQL).
   * A clustered index determines the physical order of data in the table.
   * Only one clustered index can exist per table.
   */
  clustered?: boolean;
}

/** Options for the blind index of an encrypted property. */
export interface BlindIndexOptions {
  /** Name of the column holding the blind index, defaults to the column name of the property suffixed with `_blind_index`. */
  fieldName?: string;
  /** Normalizes the value before hashing, e.g. to make the lookups case-insensitive. */
  normalize?: (value: any) => unknown;
}

/** Options for an encrypted property. */
export interface EncryptedOptions {
  /**
   * Maintain a blind index of the value in a second column, a keyed hash that allows querying the property for
   * equality (`$eq`, `$ne`, `$in`, `$nin`) and defining unique constraints and indexes on it. Equal values share
   * the same blind index, so anyone with read access to the database can tell which rows hold the same value.
   */
  blindIndex?: boolean | BlindIndexOptions;
  /**
   * Every value is bound to the table and column it is stored in: it cannot be decrypted, and its blind index
   * does not match, anywhere else. After renaming the table or the column, set the names the existing values
   * were encrypted with here, otherwise they become unreadable. Defaults to the current table and column names.
   */
  binding?: { tableName?: string; fieldName?: string };
}
