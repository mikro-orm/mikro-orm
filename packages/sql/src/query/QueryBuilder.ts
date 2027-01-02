import {
  type AbortQueryOptions,
  type AnyEntity,
  type AutoPath,
  type Collection,
  type ConnectionType,
  type Dictionary,
  EncryptionError,
  type EntityData,
  type EntityDTOFlat,
  type EntityDTOProp,
  type EntityKey,
  type EntityManager,
  EntityMetadata,
  type EntityName,
  type EntityProperty,
  type ExpandProperty,
  type FilterObject,
  type FilterOptions,
  type FilterQuery,
  type FilterValue,
  type FlatQueryOrderMap,
  type FlushMode,
  type FormulaColumns,
  type GroupOperator,
  helper,
  inspect,
  isRaw,
  type Loaded,
  LoadStrategy,
  LockMode,
  type LoggingOptions,
  type QueryCompilation,
  type MetadataStorage,
  type PrimaryProperty,
  type ObjectQuery,
  PopulateHint,
  type PopulateOptions,
  type PopulatePath,
  QueryFlag,
  QueryHelper,
  type QueryOrderKeysFlat,
  type QueryOrderMap,
  type QueryResult,
  raw,
  RawQueryFragment,
  Reference,
  ReferenceKind,
  type Raw,
  type RequiredEntityData,
  type Scalar,
  serialize,
  type SerializeDTO,
  type Subquery,
  SUBQUERY_BRAND,
  type Transaction,
  Utils,
  validatePaginationValue,
  ValidationError,
} from '@mikro-orm/core';
import { JoinType, QueryType } from './enums.js';
import type { AbstractSqlDriver } from '../AbstractSqlDriver.js';
import { type Alias, type OnConflictClause, QueryBuilderHelper } from './QueryBuilderHelper.js';
import type { SqlEntityManager } from '../SqlEntityManager.js';
import { CriteriaNodeFactory } from './CriteriaNodeFactory.js';
import type { ICriteriaNodeProcessOptions, InternalField, IQueryBuilder, JoinOptions } from '../typings.js';
import type { AbstractSqlPlatform } from '../AbstractSqlPlatform.js';
import { type CteOptions, NativeQueryBuilder } from './NativeQueryBuilder.js';
import type { AbstractSqlConnection } from '../AbstractSqlConnection.js';

/**
 * Tags a {@link NativeQueryBuilder} produced by `qb.as(alias)` with the alias literal, so it can be
 * matched back to its `orderBy`/pagination usage. A symbol is used (rather than a string key) so the
 * tag survives `clone()` — {@link Utils.copy} preserves non-enumerable symbols but drops string keys.
 */
const VirtualFieldAlias = Symbol('virtualFieldAlias');

export interface ExecuteOptions {
  mapResults?: boolean;
  mergeResults?: boolean;
}

export interface QBStreamOptions {
  /**
   * How many rows to fetch in one round-trip.
   * Lower values will result in more queries and network bandwidth, but less memory usage.
   * Higher values will result in fewer queries and network bandwidth, but higher memory usage.
   * Note that the results are iterated one row at a time regardless of this value.
   *
   * Honored on PostgreSQL (cursor-based fetch), MSSQL (tedious stream chunk size)
   * and Oracle (mapped to `fetchArraySize`). Ignored on MySQL, MariaDB, SQLite and
   * libSQL, where the underlying driver already streams row-by-row with no batching
   * knob.
   *
   * @default 100 on dialects that honor it.
   */
  chunkSize?: number;
  /**
   * Results are mapped to entities, if you set `mapResults: false` you will get POJOs instead.
   *
   * @default true
   */
  mapResults?: boolean;

  /**
   * When populating to-many relations, the ORM streams fully merged entities instead of yielding every row.
   * You can opt out of this behavior by specifying `mergeResults: false`. This will yield every row from
   * the SQL result, but still mapped to entities, meaning that to-many collections will contain at most
   * one item, and you will get duplicate root entities when they have multiple items in the populated
   * collection.
   *
   * @default true
   */
  mergeResults?: boolean;

  /**
   * When enabled, the driver will return the raw database results without renaming the fields to match the entity property names.
   *
   * @default false
   */
  rawResults?: boolean;
}

type IsNever<T, True = true, False = false> = [T] extends [never] ? True : False;
type GetAlias<T extends string> = T extends `${infer A}.${string}` ? A : never;
type GetPropName<T extends string> = T extends `${string}.${infer P}` ? P : T;
type AppendToHint<Parent extends string, Child extends string> = `${Parent}.${Child}`;
/**
 * Resolves to `{}` for any real `Fields`, but stays generic for the markers TS uses to measure variance, where it
 * fails in both directions. TS then knows right away that the builder is invariant in `Fields`, and that it has to
 * compare two builders structurally when their type arguments are not related by the variance annotations.
 */
type FieldsVariance<Fields extends string> = { [K in Fields as never]: Fields };

/**
 * `true` for `never` and for a widened `string`, `false` for literals and template literal patterns. Unlike
 * `string extends T`, this keeps `T` in a check position, which TS needs to relate the alias-aware types under
 * the `in` variance annotations of `QueryBuilder`.
 */
type IsWideOrNever<T extends string> = [T] extends [never]
  ? true
  : [T] extends [infer S]
    ? string extends S
      ? true
      : false
    : false;

type IsRootAlias<Alias, RootAlias> = [RootAlias] extends [Alias]
  ? IsNever<RootAlias, false, true>
  : IsWideOrNever<RootAlias & string> extends true
    ? IsNever<RootAlias, false, true>
    : Alias extends RootAlias
      ? true
      : false;
/**
 * Extracts the entity type from a query builder via its main alias. Matching against
 * `QueryBuilder<infer T>` is unreliable once another generic, such as selected fields,
 * differs from its default.
 */
type QueryBuilderEntity<Q extends SubQueryBuilder> = Q['mainAlias'] extends Alias<infer T extends object> ? T : object;

/**
 * A `QueryBuilder` passed as a subquery. Typed by its shape instead of `QueryBuilder<any>`, which would make TS
 * relate the two builder types structurally, through every method of the class.
 */
interface SubQueryBuilder extends Subquery {
  readonly mainAlias: object;
}
/**
 * Context tuple format: [Path, Alias, Type, Select]
 * - Path: The relation path from root entity (e.g., 'books', 'books.author')
 * - Alias: The SQL alias used in the query (e.g., 'b', 'a1')
 * - Type: The entity type of the joined relation
 * - Select: Whether this join was created via joinAndSelect (affects Fields tracking)
 *
 * Example: After `qb.leftJoin('a.books', 'b')`, Context becomes:
 * { b: ['books', 'b', Book, false] }
 */
type AddToContext<Type extends object, Context, Field extends string, Alias extends string, Select extends boolean> = {
  [K in Alias]: [GetPath<Context, Field>, K, ExpandProperty<Type[GetPropName<Field> & keyof Type]>, Select];
};

type GetPath<Context, Field extends string> =
  GetAlias<Field> extends infer Alias
    ? IsNever<Alias> extends true
      ? GetPropName<Field>
      : Alias extends keyof Context
        ? Context[Alias] extends [infer Path, ...any[]]
          ? AppendToHint<Path & string, GetPropName<Field>>
          : GetPropName<Field>
        : GetPropName<Field>
    : GetPropName<Field>;

type GetType<Type extends object, Context, Field extends string> =
  GetAlias<Field> extends infer Alias
    ? IsNever<Alias> extends true
      ? Type
      : [Context] extends [never]
        ? Type
        : Alias extends keyof Context
          ? Context[Alias] extends [string, string, infer PropType, any]
            ? PropType & object
            : Type
          : Type
    : Type;

type AddToHint<RootAlias, Context, Field extends string, Select extends boolean = false> = Select extends true
  ? GetAlias<Field> extends infer Alias
    ? IsNever<Alias> extends true
      ? GetPropName<Field>
      : Alias extends unknown
        ? IsRootAlias<Alias, RootAlias> extends true
          ? GetPropName<Field>
          : Alias extends keyof Context
            ? Context[Alias] extends [infer Path, ...any[]]
              ? AppendToHint<Path & string, GetPropName<Field>>
              : GetPropName<Field>
            : GetPropName<Field>
        : never
    : GetPropName<Field>
  : never;

export type ModifyHint<RootAlias, Context, Hint extends string, Field extends string, Select extends boolean = false> =
  | Hint
  | AddToHint<RootAlias, Context, Field, Select>;

// Simplified ModifyContext - removed depth tracking for performance
// Depth limiting is handled by TypeScript's own recursion limits
export type ModifyContext<
  Entity extends object,
  Context,
  Field extends string,
  Alias extends string,
  Select extends boolean = false,
> =
  IsNever<Context> extends true
    ? AddToContext<GetType<Entity, object, Field>, object, Field, Alias, Select>
    : Context & AddToContext<GetType<Entity, Context, Field>, Context, Field, Alias, Select>;

// ============================================
// Fields tracking helper types
// ============================================

// Strip root alias prefix from a field path
// - 'a.name' with RootAlias='a' -> 'name'
// - 'a.identity.foo' with RootAlias='a' -> 'identity.foo'
// - 'b.title' with RootAlias='a' and 'b' in Context -> never (joined entity field)
// - 'identity.foo' with RootAlias='a' (embedded path, 'identity' not an alias) -> 'identity.foo'
// - 'name' (no dots) -> 'name'
type StripRootAlias<
  F extends string,
  RootAlias extends string,
  Context = never,
> = F extends `${RootAlias}.${infer Field}`
  ? Field
  : F extends `${infer Alias}.${string}`
    ? // Check if the first segment is a known joined alias
      Alias extends AliasNames<Context>
      ? never
      : // Otherwise it's an embedded property path on root entity
        F
    : F;

// Strip ' as alias' suffix from a field path
type StripFieldAlias<F extends string> = F extends `${infer Path} as ${string}` ? Path : F;

// Extract root entity fields from selected fields
// Context is needed to distinguish between joined alias paths and embedded property paths
type ExtractRootFields<Fields, RootAlias extends string, Context = never> = [Fields] extends ['*']
  ? '*'
  : Fields extends `${RootAlias}.*`
    ? '*'
    : Fields extends string
      ? StripRootAlias<StripFieldAlias<Fields>, RootAlias, Context>
      : never;

// Prefix field with relation path: ('books', 'title') -> 'books.title'
type PrefixWithPath<Path extends string, Field extends string> = `${Path}.${Field}`;

// Strip alias prefix from join field: ('b.title', 'b') -> 'title', ('title', 'b') -> 'title'
type StripJoinAlias<F extends string, Alias extends string> = F extends `${Alias}.${infer Field}` ? Field : F;

// Valid field names for joinAndSelect partial loading: plain key or alias-prefixed key
// Uses `keyof` instead of EntityKey for performance (O(1) vs O(n)), consistent with ContextFieldKeys
export type JoinSelectField<JoinedEntity, Alias extends string> =
  | (keyof JoinedEntity & string)
  | `${Alias}.${keyof JoinedEntity & string}`;

// Add fields from joinAndSelect to the Fields hint
// Uses AddToHint to compute the correct path based on Context
// Strips the alias prefix from fields before adding the property path
type AddJoinFields<
  RootAlias,
  Context,
  Field extends string,
  Alias extends string,
  JoinFields extends readonly string[],
> = JoinFields extends readonly (infer F)[]
  ? F extends string
    ? PrefixWithPath<AddToHint<RootAlias, Context, Field, true> & string, StripJoinAlias<F, Alias>>
    : never
  : never;

// Modify Fields by adding join fields (when fields param is provided to joinAndSelect)
export type ModifyFields<
  CurrentFields extends string,
  RootAlias,
  Context,
  Field extends string,
  Alias extends string,
  JoinFields extends readonly string[] | undefined,
> = JoinFields extends readonly string[]
  ? CurrentFields | AddJoinFields<RootAlias, Context, Field, Alias, JoinFields>
  : CurrentFields;

type EntityRelations<T> = EntityKey<T, true>;

// Extract the joined entity type from a field path (e.g., 'f.user' -> User type)
type JoinedEntityType<Entity extends object, Context, Field extends string> = ExpandProperty<
  GetType<Entity, Context, Field>[GetPropName<Field> & keyof GetType<Entity, Context, Field>]
>;

// Extract alias names from Context
type AliasNames<Context> = Context[keyof Context] extends infer Join
  ? Join extends any
    ? Join extends [string, infer Alias, any, any]
      ? Alias & string
      : never
    : never
  : never;

// Extract relation keys from Context for autocomplete
// Uses EntityRelations which filters to only relation properties
type ContextRelationKeys<Context> = Context[keyof Context] extends infer Join
  ? Join extends any
    ? Join extends [string, infer Alias, infer Type, any]
      ? `${Alias & string}.${EntityRelations<Type & object>}`
      : never
    : never
  : never;

// For JOIN methods - provides autocomplete for relation fields from entity and context
export type QBField<Entity, RootAlias extends string, Context> =
  | EntityRelations<Entity>
  | `${RootAlias}.${EntityRelations<Entity>}`
  | ([Context] extends [never] ? never : ContextRelationKeys<Context>);

// Extract all 'alias.key' patterns from Context for autocomplete in Field
// Uses keyof instead of EntityKey for performance (O(1) vs O(n))
type ContextFieldKeys<Context> = Context[keyof Context] extends infer Join
  ? Join extends any
    ? Join extends [string, infer Alias, infer Type, any]
      ? `${Alias & string}.${keyof Type & string}`
      : never
    : never
  : never;

// Helper type to add ' as alias' variants
type WithAlias<T extends string> = T | `${T} as ${string}`;

// Field type for select/where/etc. - provides autocomplete and validates
export type Field<Entity, RootAlias extends string = never, Context = never> =
  // Autocomplete hints (computed union for IDE support)
  | WithAlias<EntityKey<Entity>>
  | (IsNever<RootAlias> extends true ? never : WithAlias<`${RootAlias}.${EntityKey<Entity>}`> | `${RootAlias}.*`)
  | ([Context] extends [never] ? never : WithAlias<ContextFieldKeys<Context>> | `${AliasNames<Context>}.*`)
  | '*'
  | AnyQueryBuilder
  | NativeQueryBuilder
  | RawQueryFragment<any>
  | (RawQueryFragment & symbol);

// Split mapped types for orderBy (better caching)
type RootAliasOrderKeys<RootAlias extends string, Entity> = {
  [K in `${RootAlias}.${EntityKey<Entity>}`]?: QueryOrderKeysFlat;
};
type ContextOrderKeys<Context> = { [K in ContextFieldKeys<Context>]?: QueryOrderKeysFlat };

// Context-aware orderBy map that supports aliased keys
// Uses split mapped types for better TypeScript caching
type RawOrderKeys<RawAliases extends string> = { [K in RawAliases]?: QueryOrderKeysFlat };

export type ContextOrderByMap<
  Entity,
  RootAlias extends string = never,
  Context = never,
  RawAliases extends string = never,
> =
  | QueryOrderMap<Entity>
  | ((IsNever<RootAlias> extends true ? {} : RootAliasOrderKeys<RootAlias, Entity>) &
      ([Context] extends [never] ? {} : ContextOrderKeys<Context>) &
      (IsWideOrNever<RawAliases> extends true ? {} : RawOrderKeys<RawAliases>));

// Validate aliased paths like 'f.address.city' or 'f.*'
type AliasedPath<Alias extends string, Type, P extends string> = P extends `${Alias}.*`
  ? P
  : P extends `${Alias}.${infer Rest}`
    ? `${Alias}.${AutoPath<Type & object, Rest, `${PopulatePath.ALL}`>}`
    : never;

// Extract and validate paths from Context
type ContextAliasedPath<Context, P extends string> = Context[keyof Context] extends infer Join
  ? Join extends any
    ? Join extends [string, infer Alias, infer Type, any]
      ? AliasedPath<Alias & string, Type, P>
      : never
    : never
  : never;

// Validate nested paths: 'foo', 'f.foo', 'u.foo', '*', 'f.*', 'u.*'
// Note: '*' is handled by AutoPath via PopulatePath.ALL
// Excludes ':ref' patterns which are only valid for populate hints, not select fields
type NestedAutoPath<Entity, RootAlias extends string, Context, P extends string> = P extends `${string}:ref`
  ? never
  : P extends `${infer Path} as ${string}`
    ?
        | AliasedPath<RootAlias, Entity, Path>
        | ContextAliasedPath<Context, Path>
        | AutoPath<Entity, Path, `${PopulatePath.ALL}`> extends never
      ? never
      : P
    : AliasedPath<RootAlias, Entity, P> | ContextAliasedPath<Context, P> | AutoPath<Entity, P, `${PopulatePath.ALL}`>;

// Aliased object query that maps 'alias.property' keys to their filter values
type AliasedObjectQuery<Entity extends object, Alias extends string> = {
  [K in EntityKey<Entity> as `${Alias}.${K}`]?: ObjectQuery<Entity>[K];
};

// Join condition type - supports both direct properties and aliased properties
// Overrides $not/$or/$and to accept aliased keys at all nesting levels
type JoinCondition<JoinedEntity extends object, Alias extends string> = (
  | ObjectQuery<JoinedEntity>
  | AliasedObjectQuery<JoinedEntity, Alias>
) & {
  $not?: JoinCondition<JoinedEntity, Alias>;
  $or?: JoinCondition<JoinedEntity, Alias>[];
  $and?: JoinCondition<JoinedEntity, Alias>[];
};

// Condition type for raw/subquery joins where we don't know the entity type
// Uses string keys with filter values instead of permissive Dictionary
type RawJoinCondition = {
  [key: string]: FilterValue<Scalar> | RawQueryFragment;
};

// Extract raw aliases from a field type (for sql`...`.as('alias') or 'prop as alias')
type ExtractRawAliasFromField<F> =
  F extends RawQueryFragment<infer A>
    ? A extends string
      ? A
      : never
    : F extends `${string} as ${infer A}`
      ? A
      : never;

// Extract all raw aliases from a tuple of fields (preserves literal types)
type ExtractRawAliasesFromTuple<T extends readonly unknown[]> = T extends readonly [infer Head, ...infer Tail]
  ? ExtractRawAliasFromField<Head> | ExtractRawAliasesFromTuple<Tail>
  : never;

// Extract all raw aliases from an array of fields
type ExtractRawAliases<Fields> = Fields extends readonly unknown[]
  ? ExtractRawAliasesFromTuple<Fields>
  : ExtractRawAliasFromField<Fields>;

// Flat operator map for aliased keys - no recursive $and/$or/$not (those are handled by GroupOperators)
// This is significantly cheaper to instantiate than full OperatorMap<T> which has recursive types
type FlatOperatorMap = {
  $eq?: Scalar | readonly Scalar[] | Subquery | null;
  $ne?: Scalar | readonly Scalar[] | Subquery | null;
  $in?: readonly Scalar[] | Raw | Subquery;
  $nin?: readonly Scalar[] | Raw | Subquery;
  $gt?: Scalar | Subquery;
  $gte?: Scalar | Subquery;
  $lt?: Scalar | Subquery;
  $lte?: Scalar | Subquery;
  $like?: string;
  $re?: string;
  $ilike?: string;
  $fulltext?: string;
  $overlap?: readonly string[] | string | object;
  $contains?: readonly string[] | string | object;
  $contained?: readonly string[] | string | object;
  $exists?: boolean;
  $hasKey?: string;
  $hasKeys?: readonly string[];
  $hasSomeKeys?: readonly string[];
};

// Filter value for aliased keys - simpler than FilterValue<Scalar> (no recursive operators)
// Accepts: scalar values, operator maps, arrays, null, and subqueries
type AliasedFilterValue = Scalar | FlatOperatorMap | readonly Scalar[] | null | QueryBuilder<any> | NativeQueryBuilder;

// Type-aware filter value that uses the property type for better validation
// Uses ExpandProperty to unwrap Collection/Reference types
type TypedAliasedFilterValue<T> = FilterValue<ExpandProperty<T>> | QueryBuilder<any> | NativeQueryBuilder;

// Split mapped types for better TypeScript caching
// Each part can be cached independently
// Plain entity keys are NOT included here - they go through ObjectQuery<Entity> in the union

// Root alias keys are type-aware: 'a.name' validates against the actual property type
// No key remapping via `as` here, TS cannot relate remapped keys of two different aliases
type RootAliasFilterKeys<RootAlias extends string, Entity> = {
  [P in `${RootAlias}.${EntityKey<Entity>}`]?: TypedAliasedFilterValue<
    Entity[P extends `${string}.${infer K extends EntityKey<Entity>}` ? K : never]
  >;
};

// Context keys are type-aware: extracts property types from Context tuples
// Each Context entry is [path, alias, Type, select] - we resolve 'alias.prop' to the correct property type
type ContextFieldType<Context, K extends string> = Context[keyof Context] extends infer Join
  ? Join extends any
    ? Join extends [string, infer Alias, infer Type, any]
      ? K extends `${Alias & string}.${infer Prop}`
        ? Prop extends keyof Type
          ? TypedAliasedFilterValue<Type[Prop]>
          : never
        : never
      : never
    : never
  : never;
type ContextFilterKeys<Context> = { [K in ContextFieldKeys<Context>]?: ContextFieldType<Context, K> };
type RawFilterKeys<RawAliases extends string> = { [K in RawAliases]?: AliasedFilterValue };

// Group operators type that accepts both plain entity keys and aliased keys
// Nested conditions reuse `QBFilterQuery` so aliases keep validating at any depth; going through
// `ObjectQuery` instead would widen the element type to `FilterQuery` and disable excess property checking
type GroupOperators<in RootAlias extends string, Context, in out Entity, in RawAliases extends string> = {
  $and?: QBFilterQuery<Entity, RootAlias, Context, RawAliases>[];
  $or?: QBFilterQuery<Entity, RootAlias, Context, RawAliases>[];
  $not?: QBFilterQuery<Entity, RootAlias, Context, RawAliases>;
};

// Aliased keys filter condition - split into separate intersected parts for better caching
// Guards against widened `string` types for RootAlias/RawAliases to prevent string index signatures
export type AliasedFilterCondition<
  RootAlias extends string,
  Context,
  Entity,
  RawAliases extends string = never,
> = (IsWideOrNever<RootAlias> extends true ? {} : RootAliasFilterKeys<RootAlias, Entity>) &
  ([Context] extends [never] ? {} : ContextFilterKeys<Context>) &
  (IsWideOrNever<RawAliases> extends true ? {} : RawFilterKeys<RawAliases>) &
  GroupOperators<RootAlias, Context, Entity, RawAliases>;

// Context-aware filter query for QueryBuilder
// Uses intersection (not union) so that unknown aliased keys trigger excess property errors
export type QBFilterQuery<
  Entity,
  RootAlias extends string = never,
  Context = never,
  RawAliases extends string = never,
> = FilterObject<Entity> & AliasedFilterCondition<RootAlias, Context, Entity, RawAliases>;

/** Matches 'path as alias' — safe because ORM property names are JS identifiers (no spaces). */
const FIELD_ALIAS_RE = /^(.+?)\s+as\s+(\w+)$/i;

/** @internal */
export interface QBState<Entity extends object> {
  type?: QueryType;
  fields?: InternalField<Entity>[];
  populate: PopulateOptions<Entity>[];
  populateWhere?: ObjectQuery<Entity> | PopulateHint | `${PopulateHint}`;
  populateFilter?: ObjectQuery<Entity> | PopulateHint | `${PopulateHint}`;
  resolvedPopulateWhere?: ObjectQuery<Entity> | PopulateHint | `${PopulateHint}`;
  cursorPagination?: boolean;
  populateMap: Dictionary<string>;
  aliasCounter: number;
  flags: Set<QueryFlag>;
  finalized: boolean;
  populateHintFinalized: boolean;
  joins: Dictionary<JoinOptions>;
  explicitAlias: boolean;
  schema?: string;
  cond: Dictionary;
  data?: Dictionary;
  insertSubQuery?: QueryBuilder<any>;
  insertColumns?: string[];
  orderBy: QueryOrderMap<Entity>[];
  groupBy: InternalField<Entity>[];
  having: Dictionary;
  returning?: InternalField<Entity>[];
  onConflict?: OnConflictClause<Entity>[];
  limit?: number;
  offset?: number;
  distinctOn?: string[];
  joinedProps: Map<string, PopulateOptions<any>>;
  cache?: boolean | number | [string, number];
  indexHint?: string;
  collation?: string;
  comments: string[];
  hintComments: string[];
  flushMode?: FlushMode;
  lockMode?: LockMode;
  lockTables?: string[];
  subQueries: Dictionary<string>;
  mainAlias?: Alias<Entity>;
  aliases: Dictionary<Alias<any>>;
  tptAlias: Dictionary<string>;
  unionQuery?: { sql: string; params: readonly unknown[] };
  ctes: (CteOptions & {
    name: string;
    query: NativeQueryBuilder | RawQueryFragment;
    recursive?: boolean;
    meta?: EntityMetadata;
  })[];
  tptJoinsApplied: boolean;
  autoJoinedPaths: string[];
  filteredSubQueries: { qb: QueryBuilder<any>; ownerAlias: string }[];
  partitionLimit?: { partitionBy: string; limit: number; offset?: number };
}

/**
 * SQL query builder with fluent interface.
 *
 * ```ts
 * const qb = orm.em.createQueryBuilder(Publisher);
 * qb.select('*')
 *   .where({
 *     name: 'test 123',
 *     type: PublisherType.GLOBAL,
 *   })
 *   .orderBy({
 *     name: QueryOrder.DESC,
 *     type: QueryOrder.ASC,
 *   })
 *   .limit(2, 1);
 *
 * const publisher = await qb.getSingleResult();
 * ```
 */
export class QueryBuilder<
  // The variance annotations let TS relate two builder types by their type arguments; `Fields` stays unannotated, `__fieldsVariance` keeps the structural fallback
  in out Entity extends object = AnyEntity,
  in RootAlias extends string = never,
  in out Hint extends string = never,
  in Context extends object = never,
  in RawAliases extends string = never,
  Fields extends string = '*',
  out CTEs extends Record<string, object> = {},
> implements Subquery {
  declare readonly __fieldsVariance?: FieldsVariance<Fields>;
  declare readonly __subquery: true;

  #state: QBState<Entity> = QueryBuilder.createDefaultState<Entity>();
  #helper?: QueryBuilderHelper;
  #query?: { sql?: string; params?: readonly unknown[]; qb: NativeQueryBuilder };
  #abortOptions?: AbortQueryOptions;
  #compilation?: QueryCompilation;
  /** Entities of the sub-queries, shared with the clones, as their SQL becomes part of this query. */
  #compiledMetas?: Set<EntityMetadata>;

  /** @internal */
  static createDefaultState<T extends object>(): QBState<T> {
    return {
      aliasCounter: 0,
      explicitAlias: false,
      populateHintFinalized: false,
      joins: {},
      cond: {},
      orderBy: [],
      groupBy: [],
      having: {},
      comments: [],
      hintComments: [],
      subQueries: {},
      aliases: {},
      tptAlias: {},
      ctes: [],
      tptJoinsApplied: false,
      autoJoinedPaths: [],
      filteredSubQueries: [],
      populate: [],
      populateMap: {},
      flags: new Set([QueryFlag.CONVERT_CUSTOM_TYPES]),
      finalized: false,
      joinedProps: new Map(),
    };
  }

  get mainAlias(): Alias<Entity> {
    this.ensureFromClause();
    return this.#state.mainAlias!;
  }

  get alias(): string {
    return this.mainAlias.aliasName;
  }

  get helper(): QueryBuilderHelper {
    this.ensureFromClause();
    return this.#helper!;
  }

  get type(): QueryType {
    return this.#state.type ?? QueryType.SELECT;
  }

  /** @internal */
  get state(): QBState<Entity> {
    return this.#state;
  }

  protected readonly platform: AbstractSqlPlatform;

  /**
   * @internal
   */
  constructor(
    entityName: EntityName<Entity> | QueryBuilder<Entity, any, any, any>,
    protected readonly metadata: MetadataStorage,
    protected readonly driver: AbstractSqlDriver,
    protected readonly context?: Transaction,
    alias?: string,
    protected connectionType?: ConnectionType,
    protected em?: SqlEntityManager,
    protected loggerContext?: LoggingOptions & Dictionary,
  ) {
    this.platform = this.driver.getPlatform();

    if (alias) {
      this.#state.aliasCounter++;
      this.#state.explicitAlias = true;
    }

    // @ts-expect-error union type does not match the overloaded method signature
    this.from(entityName, alias);
  }

  /**
   * Creates a SELECT query, specifying the fields to retrieve.
   *
   * @example
   * ```ts
   * // Select specific fields
   * const qb = em.createQueryBuilder(User, 'u');
   * qb.select(['u.id', 'u.name', 'u.email']);
   *
   * // Select with raw expressions
   * qb.select([raw('count(*) as total')]);
   *
   * // Select with aliases (works for regular and formula properties)
   * qb.select(['id', 'fullName as displayName']);
   * qb.select(['id', sql.ref('fullName').as('displayName')]);
   *
   * // Select with distinct
   * qb.select('*', true);
   * ```
   */
  select<const F extends readonly Field<Entity, RootAlias, Context>[]>(
    fields: F,
    distinct?: boolean,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      Hint,
      Context,
      RawAliases | ExtractRawAliases<F>,
      ExtractRootFields<F[number] & string, RootAlias, Context>,
      CTEs
    >
  >;
  /**
   * Creates a SELECT query, specifying the fields to retrieve.
   *
   * @example
   * ```ts
   * // Select specific fields
   * const qb = em.createQueryBuilder(User, 'u');
   * qb.select(['u.id', 'u.name', 'u.email']);
   *
   * // Select with raw expressions
   * qb.select([raw('count(*) as total')]);
   *
   * // Select with distinct
   * qb.select('*', true);
   * ```
   */
  select<const P extends string>(
    fields: readonly NestedAutoPath<Entity, RootAlias, Context, P>[],
    distinct?: boolean,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, ExtractRootFields<P, RootAlias, Context>, CTEs>
  >;
  /**
   * Creates a SELECT query, specifying the fields to retrieve.
   *
   * @example
   * ```ts
   * // Select specific fields with nested paths (e.g., for embedded properties)
   * const qb = em.createQueryBuilder(User, 'u');
   * qb.select('address.city');
   * ```
   */
  select<const P extends string>(
    fields: NestedAutoPath<Entity, RootAlias, Context, P>,
    distinct?: boolean,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, ExtractRootFields<P, RootAlias, Context>, CTEs>
  >;
  /**
   * Creates a SELECT query, specifying the fields to retrieve.
   *
   * @example
   * ```ts
   * // Select specific fields
   * const qb = em.createQueryBuilder(User, 'u');
   * qb.select(['u.id', 'u.name', 'u.email']);
   *
   * // Select with raw expressions
   * qb.select([raw('count(*) as total')]);
   *
   * // Select with distinct
   * qb.select('*', true);
   * ```
   */
  select<const F extends Field<Entity, RootAlias, Context>>(
    fields: F,
    distinct?: boolean,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      Hint,
      Context,
      RawAliases | ExtractRawAliases<readonly [F]>,
      ExtractRootFields<F & string, RootAlias, Context>,
      CTEs
    >
  >;
  select(
    fields: unknown,
    distinct = false,
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, any, CTEs> {
    this.ensureNotFinalized();
    this.#state.fields = Utils.asArray(fields as Field<Entity, RootAlias, Context>[]).flatMap(f => {
      if (typeof f !== 'string') {
        // Normalize sql.ref('prop') and sql.ref('prop').as('alias') to string form
        if (isRaw(f) && f.sql === '??' && f.params.length === 1) {
          return this.resolveNestedPath(String(f.params[0]));
        }

        if (isRaw(f) && f.sql === '?? as ??' && f.params.length === 2) {
          return `${this.resolveNestedPath(String(f.params[0]))} as ${String(f.params[1])}`;
        }

        return f;
      }

      const asMatch = FIELD_ALIAS_RE.exec(f);

      if (asMatch) {
        return `${this.resolveNestedPath(asMatch[1].trim())} as ${asMatch[2]}`;
      }

      return this.resolveNestedPath(f);
    }) as any;

    if (distinct) {
      this.#state.flags.add(QueryFlag.DISTINCT);
    }

    return this.init(QueryType.SELECT) as any;
  }

  /**
   * Adds fields to an existing SELECT query.
   */
  addSelect<const F extends Field<Entity, RootAlias, Context> | readonly Field<Entity, RootAlias, Context>[]>(
    fields: F,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      Hint,
      Context,
      RawAliases | ExtractRawAliases<F extends readonly unknown[] ? F : [F]>,
      Fields | ExtractRootFields<F extends readonly (infer U)[] ? U & string : F & string, RootAlias, Context>,
      CTEs
    >
  > {
    this.ensureNotFinalized();

    if (this.#state.type && this.#state.type !== QueryType.SELECT) {
      return this as any;
    }

    return this.select([...Utils.asArray(this.#state.fields), ...Utils.asArray(fields as string)] as any) as any;
  }

  distinct(): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();
    return this.setFlag(QueryFlag.DISTINCT) as SelectQueryBuilder<
      Entity,
      RootAlias,
      Hint,
      Context,
      RawAliases,
      Fields,
      CTEs
    >;
  }

  /** postgres only */
  distinctOn<const F extends readonly Field<Entity, RootAlias, Context>[]>(
    fields: F,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  /** postgres only */
  distinctOn<F extends Field<Entity, RootAlias, Context>>(
    fields: F,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  distinctOn(fields: unknown): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();
    this.#state.distinctOn = Utils.asArray(fields as string);
    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  /**
   * Creates an INSERT query with the given data.
   *
   * @example
   * ```ts
   * await em.createQueryBuilder(User)
   *   .insert({ name: 'John', email: 'john@example.com' })
   *   .execute();
   *
   * // Bulk insert
   * await em.createQueryBuilder(User)
   *   .insert([{ name: 'John' }, { name: 'Jane' }])
   *   .execute();
   * ```
   */
  insert(
    data: RequiredEntityData<Entity> | RequiredEntityData<Entity>[],
  ): InsertQueryBuilder<Entity, RootAlias, Context> {
    return this.init(QueryType.INSERT, data) as unknown as InsertQueryBuilder<Entity, RootAlias, Context>;
  }

  /**
   * Creates an INSERT ... SELECT query that copies rows from the source query.
   *
   * Column resolution (3 tiers):
   * 1. No explicit select on source, no explicit columns → all cloneable columns derived from entity metadata
   * 2. Explicit select on source, no explicit columns → columns derived from selected field names
   * 3. Explicit `columns` option → user-provided column list
   *
   * @example
   * ```ts
   * // Clone all fields (columns auto-derived from metadata)
   * const source = em.createQueryBuilder(User).where({ id: 1 });
   * await em.createQueryBuilder(User).insertFrom(source).execute();
   *
   * // Clone with overrides via raw() aliases
   * const source = em.createQueryBuilder(User)
   *   .select(['name', raw("'new@email.com'").as('email')])
   *   .where({ id: 1 });
   * await em.createQueryBuilder(User).insertFrom(source).execute();
   *
   * // Explicit columns for full control
   * await em.createQueryBuilder(User)
   *   .insertFrom(source, { columns: ['name', 'email'] })
   *   .execute();
   * ```
   */
  insertFrom<Column extends Field<Entity, RootAlias, Context> = Field<Entity, RootAlias, Context>>(
    subQuery: SubQueryBuilder,
    // `Column` is never inferred, binding the column type to it keeps builders with unrelated join contexts compatible
    options?: { columns?: NoInfer<Column>[] },
  ): InsertQueryBuilder<Entity, RootAlias, Context> {
    this.ensureNotFinalized();
    this.#state.type = QueryType.INSERT;
    this.#state.insertSubQuery = subQuery as QueryBuilder<any>;

    if (options?.columns) {
      this.#state.insertColumns = Utils.asArray(options.columns as string[]);
    }

    return this as unknown as InsertQueryBuilder<Entity, RootAlias, Context>;
  }

  /**
   * Creates an UPDATE query with the given data.
   * Use `where()` to specify which rows to update.
   *
   * @example
   * ```ts
   * await em.createQueryBuilder(User)
   *   .update({ name: 'John Doe' })
   *   .where({ id: 1 })
   *   .execute();
   * ```
   */
  update(data: EntityData<Entity>): UpdateQueryBuilder<Entity, RootAlias, Context> {
    return this.init(QueryType.UPDATE, data) as unknown as UpdateQueryBuilder<Entity, RootAlias, Context>;
  }

  /**
   * Creates a DELETE query.
   * Use `where()` to specify which rows to delete.
   *
   * @example
   * ```ts
   * await em.createQueryBuilder(User)
   *   .delete()
   *   .where({ id: 1 })
   *   .execute();
   *
   * // Or pass the condition directly
   * await em.createQueryBuilder(User)
   *   .delete({ isActive: false })
   *   .execute();
   * ```
   */
  delete(cond?: QBFilterQuery<Entity, RootAlias, Context, RawAliases>): DeleteQueryBuilder<Entity, RootAlias, Context> {
    return this.init(QueryType.DELETE, undefined, cond) as unknown as DeleteQueryBuilder<Entity, RootAlias, Context>;
  }

  /**
   * Creates a TRUNCATE query to remove all rows from the table.
   */
  truncate(): TruncateQueryBuilder<Entity> {
    return this.init(QueryType.TRUNCATE) as unknown as TruncateQueryBuilder<Entity>;
  }

  /**
   * Creates a COUNT query to count matching rows.
   *
   * @example
   * ```ts
   * const count = await em.createQueryBuilder(User)
   *   .count()
   *   .where({ isActive: true })
   *   .execute('get');
   * ```
   */
  count<F extends Field<Entity, RootAlias, Context>>(
    field?: F | F[],
    distinct = false,
  ): NoInfer<CountQueryBuilder<Entity>> {
    if (field) {
      this.#state.fields = Utils.asArray(field as string);
    } else if (this.#state.distinctOn) {
      this.#state.fields = this.#state.distinctOn;
      distinct = true;
    } else if (distinct || this.#state.flags.has(QueryFlag.DISTINCT) || this.hasToManyJoins()) {
      this.#state.fields = this.mainAlias.meta.primaryKeys;
    } else {
      this.#state.fields = [raw('*')];
    }

    if (distinct) {
      this.#state.flags.add(QueryFlag.DISTINCT);
    }

    return this.init(QueryType.COUNT) as unknown as CountQueryBuilder<Entity>;
  }

  /**
   * Adds a JOIN clause to the query for an entity relation.
   *
   * @example
   * ```ts
   * const qb = em.createQueryBuilder(Book, 'b');
   * qb.select('*')
   *   .join('b.author', 'a')
   *   .where({ 'a.name': 'John' });
   * ```
   */
  join<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field,
    alias: Alias,
    cond?: JoinCondition<NoInfer<JoinedEntity>, Alias>,
    type?: JoinType,
    path?: string,
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>>;

  /**
   * Adds a JOIN clause to the query for a subquery. Use `sql.ref('...')` to join a table or CTE by name.
   */
  join<Alias extends string>(
    field: RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond?: RawJoinCondition,
    type?: JoinType,
    path?: string,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, ModifyContext<Entity, Context, string, Alias>, RawAliases, Fields, CTEs>
  >;

  join<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field | RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> | RawJoinCondition = {},
    type: JoinType = JoinType.innerJoin,
    path?: string,
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>> {
    this.joinReference(field as Field | RawQueryFragment | QueryBuilder<any>, alias, cond, type, path, schema);
    return this as any;
  }

  /**
   * Adds an INNER JOIN clause to the query for an entity relation.
   */
  innerJoin<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field,
    alias: Alias,
    cond?: JoinCondition<NoInfer<JoinedEntity>, Alias>,
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>>;

  /**
   * Adds an INNER JOIN clause to the query for a subquery. Use `sql.ref('...')` to join a table or CTE by name.
   */
  innerJoin<Alias extends string>(
    field: RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond?: RawJoinCondition,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, ModifyContext<Entity, Context, string, Alias>, RawAliases, Fields, CTEs>
  >;

  innerJoin<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field | RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> | RawJoinCondition = {},
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>> {
    this.join(field as any, alias, cond as any, JoinType.innerJoin, undefined, schema);
    return this as any;
  }

  innerJoinLateral<Alias extends string>(
    field: RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond: RawJoinCondition = {},
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, ModifyContext<Entity, Context, string, Alias>, RawAliases, Fields, CTEs>
  > {
    return this.join(field, alias, cond as any, JoinType.innerJoinLateral, undefined, schema) as any;
  }

  /**
   * Adds a LEFT JOIN clause to the query for an entity relation.
   */
  leftJoin<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field,
    alias: Alias,
    cond?: JoinCondition<NoInfer<JoinedEntity>, Alias>,
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>>;

  /**
   * Adds a LEFT JOIN clause to the query for a subquery. Use `sql.ref('...')` to join a table or CTE by name.
   */
  leftJoin<Alias extends string>(
    field: RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond?: RawJoinCondition,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, ModifyContext<Entity, Context, string, Alias>, RawAliases, Fields, CTEs>
  >;

  leftJoin<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias>,
  >(
    field: Field | RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> | RawJoinCondition = {},
    schema?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, NewHint, NewContext, RawAliases, Fields, CTEs>> {
    return this.join(field as any, alias, cond as any, JoinType.leftJoin, undefined, schema) as any;
  }

  leftJoinLateral<Alias extends string>(
    field: RawQueryFragment | SubQueryBuilder,
    alias: Alias,
    cond: RawJoinCondition = {},
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<Entity, RootAlias, Hint, ModifyContext<Entity, Context, string, Alias>, RawAliases, Fields, CTEs>
  > {
    return this.join(field, alias, cond as any, JoinType.leftJoinLateral, undefined, schema) as any;
  }

  /**
   * Adds a JOIN clause and automatically selects the joined entity's fields.
   * This is useful for eager loading related entities.
   *
   * @example
   * ```ts
   * const qb = em.createQueryBuilder(Book, 'b');
   * qb.select('*')
   *   .joinAndSelect('b.author', 'a')
   *   .where({ 'a.name': 'John' });
   * ```
   */
  joinAndSelect<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    const JoinFields extends
      | readonly [JoinSelectField<JoinedEntity, Alias>, ...JoinSelectField<JoinedEntity, Alias>[]]
      | undefined = undefined,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field, true> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias, true>,
  >(
    field: Field | [Field, RawQueryFragment | SubQueryBuilder],
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> = {} as JoinCondition<JoinedEntity, Alias>,
    type = JoinType.innerJoin,
    path?: string,
    fields?: JoinFields,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      NewHint,
      NewContext,
      RawAliases,
      ModifyFields<Fields, RootAlias, Context, Field, Alias, JoinFields>,
      CTEs
    >
  > {
    if (!this.#state.type) {
      this.select('*');
    }

    let subquery: string | undefined;

    if (Array.isArray(field)) {
      const rawFragment = field[1] instanceof QueryBuilder ? field[1].toRaw() : field[1];
      subquery = this.platform.quoteIdentifier(rawFragment);
      field = field[0];
    }

    const { prop, key } = this.joinReference(field as string, alias, cond, type, path, schema, subquery);
    const [fromAlias] = this.helper.splitField(field as string as EntityKey<Entity>);

    if (subquery) {
      this.#state.joins[key].subquery = subquery;
    }

    const populate = this.#state.joinedProps.get(fromAlias);
    const item = { field: prop.name, strategy: LoadStrategy.JOINED, children: [] };

    if (populate) {
      populate.children!.push(item);
    } else {
      // root entity
      this.#state.populate.push(item);
    }

    this.#state.joinedProps.set(alias, item);
    this.addSelect(this.getFieldsForJoinedLoad(prop, alias, fields) as any);

    return this as any;
  }

  leftJoinAndSelect<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    const JoinFields extends
      | readonly [JoinSelectField<JoinedEntity, Alias>, ...JoinSelectField<JoinedEntity, Alias>[]]
      | undefined = undefined,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field, true> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias, true>,
  >(
    field: Field | [Field, RawQueryFragment | SubQueryBuilder],
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> = {} as JoinCondition<JoinedEntity, Alias>,
    fields?: JoinFields,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      NewHint,
      NewContext,
      RawAliases,
      ModifyFields<Fields, RootAlias, Context, Field, Alias, JoinFields>,
      CTEs
    >
  > {
    return this.joinAndSelect<Field, Alias, JoinFields, JoinedEntity, NewHint, NewContext>(
      field,
      alias,
      cond,
      JoinType.leftJoin,
      undefined,
      fields,
      schema,
    );
  }

  leftJoinLateralAndSelect<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    const JoinFields extends
      | readonly [JoinSelectField<JoinedEntity, Alias>, ...JoinSelectField<JoinedEntity, Alias>[]]
      | undefined = undefined,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field, true> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias, true>,
  >(
    field: [Field, RawQueryFragment | SubQueryBuilder],
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> = {} as JoinCondition<JoinedEntity, Alias>,
    fields?: JoinFields,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      NewHint,
      NewContext,
      RawAliases,
      ModifyFields<Fields, RootAlias, Context, Field, Alias, JoinFields>,
      CTEs
    >
  > {
    this.joinAndSelect(field as any, alias, cond as any, JoinType.leftJoinLateral, undefined, fields as any, schema);
    return this as any;
  }

  innerJoinAndSelect<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    const JoinFields extends
      | readonly [JoinSelectField<JoinedEntity, Alias>, ...JoinSelectField<JoinedEntity, Alias>[]]
      | undefined = undefined,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field, true> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias, true>,
  >(
    field: Field | [Field, RawQueryFragment | SubQueryBuilder],
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> = {} as JoinCondition<JoinedEntity, Alias>,
    fields?: JoinFields,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      NewHint,
      NewContext,
      RawAliases,
      ModifyFields<Fields, RootAlias, Context, Field, Alias, JoinFields>,
      CTEs
    >
  > {
    return this.joinAndSelect(field, alias, cond, JoinType.innerJoin, undefined, fields as any, schema) as any;
  }

  innerJoinLateralAndSelect<
    Field extends QBField<Entity, RootAlias, Context>,
    Alias extends string,
    const JoinFields extends
      | readonly [JoinSelectField<JoinedEntity, Alias>, ...JoinSelectField<JoinedEntity, Alias>[]]
      | undefined = undefined,
    JoinedEntity extends object = JoinedEntityType<Entity, Context, Field & string>,
    NewHint extends string = ModifyHint<RootAlias, Context, Hint, Field, true> & {},
    NewContext extends object = ModifyContext<Entity, Context, Field, Alias, true>,
  >(
    field: [Field, RawQueryFragment | SubQueryBuilder],
    alias: Alias,
    cond: JoinCondition<NoInfer<JoinedEntity>, Alias> = {} as JoinCondition<JoinedEntity, Alias>,
    fields?: JoinFields,
    schema?: string,
  ): NoInfer<
    SelectQueryBuilder<
      Entity,
      RootAlias,
      NewHint,
      NewContext,
      RawAliases,
      ModifyFields<Fields, RootAlias, Context, Field, Alias, JoinFields>,
      CTEs
    >
  > {
    this.joinAndSelect(field as any, alias, cond as any, JoinType.innerJoinLateral, undefined, fields as any, schema);
    return this as any;
  }

  protected getFieldsForJoinedLoad(
    prop: EntityProperty<Entity>,
    alias: string,
    explicitFields?: readonly string[],
  ): InternalField<Entity>[] {
    const fields: InternalField<Entity>[] = [];
    const populate: PopulateOptions<Entity>[] = [];
    const joinKey = Object.keys(this.#state.joins).find(join => join.endsWith(`#${alias}`));
    const targetMeta = prop.targetMeta!;
    const schema = this.#state.schema ?? (targetMeta.schema !== '*' ? targetMeta.schema : undefined);

    if (joinKey) {
      const path = this.#state.joins[joinKey].path!.split('.').slice(1);
      let children = this.#state.populate;

      for (let i = 0; i < path.length; i++) {
        const child = children.filter(hint => {
          const [propName] = hint.field.split(':', 2) as [EntityKey<Entity>];
          return propName === path[i];
        });

        children = child.flatMap(c => c.children) as any;
      }

      populate.push(...children);
    }

    for (const p of targetMeta.getPrimaryProps()) {
      fields.push(...this.driver.mapPropToFieldNames<Entity>(this, p, alias, targetMeta, schema));
    }

    if (explicitFields && explicitFields.length > 0) {
      for (const field of explicitFields) {
        const [a, f] = this.helper.splitField(field as EntityKey<Entity>);
        const p = targetMeta.properties[f];

        if (p) {
          fields.push(...this.driver.mapPropToFieldNames<Entity>(this, p, alias, targetMeta, schema, [f]));
        } else {
          fields.push(`${a}.${f} as ${a}__${f}`);
        }
      }
    }

    targetMeta.props
      .filter(prop => {
        if (!explicitFields || explicitFields.length === 0) {
          return this.platform.shouldHaveColumn(prop, populate);
        }

        return prop.primary && !explicitFields.includes(prop.name) && !explicitFields.includes(`${alias}.${prop.name}`);
      })
      .forEach(prop => fields.push(...this.driver.mapPropToFieldNames<Entity>(this, prop, alias, targetMeta, schema)));

    return fields;
  }

  /**
   * Apply filters to the QB where condition.
   */
  async applyFilters(filterOptions: FilterOptions = {}): Promise<void> {
    /* v8 ignore next */
    if (!this.em) {
      throw new Error('Cannot apply filters, this QueryBuilder is not attached to an EntityManager');
    }

    const cond = await this.em.applyFilters(this.mainAlias.entityName, {}, filterOptions, 'read');
    this.andWhere(cond as any);
  }

  /**
   * @internal
   */
  scheduleFilterCheck(path: string): void {
    // deduplicate so filters forming a relation cycle cannot reschedule an already visited path forever
    if (!this.#state.autoJoinedPaths.includes(path)) {
      this.#state.autoJoinedPaths.push(path);
    }
  }

  /**
   * @internal
   */
  scheduleSubQueryFilterCheck(qb: IQueryBuilder<any>, ownerAlias: string): void {
    this.#state.filteredSubQueries.push({ qb: qb as QueryBuilder<any>, ownerAlias });
  }

  /**
   * @internal
   */
  async applyJoinedFilters(em: EntityManager, filterOptions: FilterOptions | undefined): Promise<void> {
    const joins = Object.values(this.#state.joins);
    // nested joins inherit the overrides of their ancestor relations
    const getJoinFilters = (join?: JoinOptions) => {
      const chain = join ? [join] : [];

      for (let parent; (parent = joins.find(j => j.alias === chain[0]?.ownerAlias));) {
        chain.unshift(parent);
      }

      return chain.reduce((acc, j) => QueryHelper.mergePropertyFilters(j.prop.filters, acc), filterOptions);
    };

    for (const path of this.#state.autoJoinedPaths) {
      const join = this.getJoinForPath(path)!;

      if (join.type === JoinType.pivotJoin) {
        continue;
      }

      const joinFilters = getJoinFilters(join);
      let cond = await em.applyFilters(join.prop.targetMeta!.class, join.cond, joinFilters, 'read');
      const criteriaNode = CriteriaNodeFactory.createNode<Entity>(this.metadata, join.prop.targetMeta!.class, cond);
      cond = criteriaNode.process(this as IQueryBuilder<Entity>, {
        matchPopulateJoins: true,
        filter: true,
        alias: join.alias,
        ignoreBranching: true,
        parentPath: join.path,
      });

      if (Utils.hasObjectKeys(cond) || RawQueryFragment.hasObjectFragments(cond)) {
        // remove nested filters, we only care about scalars here, nesting would require another join branch
        for (const key of Object.keys(cond)) {
          if (
            Utils.isPlainObject(cond[key]) &&
            Object.keys(cond[key]).every(
              k => !(Utils.isOperator(k) && !['$some', '$none', '$every', '$size'].includes(k)),
            )
          ) {
            delete cond[key];
          }
        }

        if (Utils.hasObjectKeys(join.cond) || RawQueryFragment.hasObjectFragments(join.cond)) {
          /* v8 ignore next */
          join.cond = { $and: [join.cond, cond] };
        } else {
          join.cond = { ...cond };
        }

        this.nestReferencedJoins(join);

        // For polymorphic LEFT JOIN filters, add a WHERE condition to enforce the filter
        // only for rows matching this target's discriminator value. This ensures rows pointing
        // to other polymorphic targets are not excluded.
        if (
          join.prop.polymorphic &&
          join.prop.targetMeta &&
          join.type === JoinType.leftJoin &&
          join.prop.discriminatorColumn &&
          join.prop.discriminatorMap
        ) {
          const discriminatorValue = QueryHelper.findDiscriminatorValue(
            join.prop.discriminatorMap,
            join.prop.targetMeta.class,
          );

          if (discriminatorValue) {
            const pks = join.prop.targetMeta.primaryKeys;
            this.andWhere({
              $or: [
                { [`${join.ownerAlias}.${join.prop.discriminatorColumn}`]: null },
                { [`${join.ownerAlias}.${join.prop.discriminatorColumn}`]: { $ne: discriminatorValue } },
                { [`${join.alias}.${Utils.getPrimaryKeyHash(pks)}`]: { $ne: null } },
              ],
            } as any);
          }
        }
      }
    }

    for (const sub of this.#state.filteredSubQueries) {
      const filters = getJoinFilters(joins.find(j => j.alias === sub.ownerAlias));
      await sub.qb.applyJoinedFilters(em, filters);
    }
  }

  /**
   * The `on` clause of `condJoin` — its explicit join condition or a filter condition merged into
   * it — can reference the alias of any join in its subtree, both auto-joins created while
   * processing the condition and pre-existing joined paths, all of which render after `condJoin`
   * and would be forward alias references (issues #7681, #8090, #8099). When that happens, fold the
   * subtree into `condJoin`, so it renders as a single parenthesized join group and every alias
   * shares the scope of the outer `on` clause.
   */
  private nestReferencedJoins(condJoin: JoinOptions | undefined): void {
    // m:n pivot joins might not have the target join entry created
    if (!condJoin) {
      return;
    }

    const subtree = this.getJoinSubtree(condJoin);

    if (!subtree.some(j => this.condReferencesAlias(condJoin.cond, j.alias))) {
      return;
    }

    for (const j of subtree) {
      const parent = j.ownerAlias === condJoin.alias ? condJoin : subtree.find(p => p.alias === j.ownerAlias)!;

      if (!parent.nested?.has(j)) {
        const nested = (parent.nested ??= new Set());
        j.type = j.type === JoinType.innerJoin ? JoinType.nestedInnerJoin : JoinType.nestedLeftJoin;
        nested.add(j);
      }
    }
  }

  private getJoinSubtree(join: JoinOptions): JoinOptions[] {
    const children = Object.values(this.#state.joins).filter(j => j !== join && j.ownerAlias === join.alias);
    return children.flatMap(j => [j, ...this.getJoinSubtree(j)]);
  }

  private condReferencesAlias(cond: unknown, alias: string): boolean {
    if (Array.isArray(cond)) {
      return cond.some(c => this.condReferencesAlias(c, alias));
    }

    if (Utils.isPlainObject(cond)) {
      return Object.entries(cond).some(([key, value]) => {
        const [keyAlias, field] = this.helper.splitField(key as EntityKey<Entity>);
        return this.helper.getTPTAliasForProperty(field, keyAlias) === alias || this.condReferencesAlias(value, alias);
      });
    }

    return false;
  }

  withSubQuery(subQuery: RawQueryFragment | NativeQueryBuilder, alias: string): this {
    this.ensureNotFinalized();

    this.#state.subQueries[alias] = this.platform.quoteIdentifier(isRaw(subQuery) ? subQuery : subQuery.toRaw());

    return this;
  }

  /**
   * Adds a WHERE clause to the query using an object condition.
   *
   * Supports filtering by:
   * - Direct entity properties: `{ name: 'John' }`
   * - Nested relations/embedded: `{ author: { name: 'John' } }`
   * - Aliased properties after joins: `{ 'a.name': 'John' }` or `{ 'b.title': 'test' }`
   * - Filter operators: `{ age: { $gte: 18 } }`
   * - Logical operators: `{ $or: [{ name: 'John' }, { name: 'Jane' }] }`
   *
   * @example
   * ```ts
   * // Filter by entity properties
   * qb.where({ name: 'John', age: { $gte: 18 } });
   *
   * // Filter by nested relation
   * qb.where({ author: { name: 'John' } });
   *
   * // Filter by aliased properties after join
   * qb.leftJoin('a.books', 'b').where({ 'b.title': 'test' });
   *
   * // Combine with logical operators
   * qb.where({ $or: [{ status: 'active' }, { role: 'admin' }] });
   * ```
   */
  where(cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases>, operator?: keyof typeof GroupOperator): this;
  /**
   * Adds a WHERE clause to the query using a raw SQL string or fragment.
   *
   * @example
   * ```ts
   * // Raw SQL with parameters
   * qb.where('name = ? AND age >= ?', ['John', 18]);
   *
   * // Using raw() helper
   * qb.where(raw('lower(name) = ?', ['john']));
   * ```
   */
  where(cond: string | RawQueryFragment, params?: any[], operator?: keyof typeof GroupOperator): this;
  where(
    cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string | RawQueryFragment,
    params?: keyof typeof GroupOperator | any[],
    operator?: keyof typeof GroupOperator,
  ): this {
    this.ensureNotFinalized();
    let processedCond: FilterQuery<Entity>;

    if (isRaw(cond)) {
      const sql = this.platform.quoteIdentifier(cond);
      processedCond = { [raw(`(${sql})`)]: Utils.asArray(params) } as FilterQuery<Entity>;
      operator ??= '$and';
    } else if (typeof cond === 'string') {
      processedCond = { [raw(`(${cond})`, Utils.asArray(params))]: [] } as FilterQuery<Entity>;
      operator ??= '$and';
    } else {
      processedCond = QueryHelper.processWhere({
        where: cond as FilterQuery<Entity>,
        entityName: this.mainAlias.entityName,
        metadata: this.metadata,
        platform: this.platform,
        aliasMap: this.getAliasMap(),
        aliased: [QueryType.SELECT, QueryType.COUNT].includes(this.type),
        convertCustomTypes: this.#state.flags.has(QueryFlag.CONVERT_CUSTOM_TYPES),
      }) as FilterQuery<Entity>;
    }

    const op = operator || (params as keyof typeof GroupOperator);
    const topLevel =
      !op || !(Utils.hasObjectKeys(this.#state.cond) || RawQueryFragment.hasObjectFragments(this.#state.cond));
    const criteriaNode = CriteriaNodeFactory.createNode<Entity>(
      this.metadata,
      this.mainAlias.entityName,
      processedCond,
    );
    const ignoreBranching = this.#state.resolvedPopulateWhere === 'infer';

    if (
      [QueryType.UPDATE, QueryType.DELETE].includes(this.type) &&
      criteriaNode.willAutoJoin(this as IQueryBuilder<Entity>, undefined, { ignoreBranching })
    ) {
      // use sub-query to support joining
      this.setFlag(this.type === QueryType.UPDATE ? QueryFlag.UPDATE_SUB_QUERY : QueryFlag.DELETE_SUB_QUERY);
      this.select(this.mainAlias.meta.primaryKeys, true);
    }

    if (topLevel) {
      this.#state.cond = criteriaNode.process(this as IQueryBuilder<Entity>, { ignoreBranching });
    } else if (Array.isArray(this.#state.cond[op])) {
      this.#state.cond[op].push(criteriaNode.process(this as IQueryBuilder<Entity>, { ignoreBranching }));
    } else {
      const cond1 = [this.#state.cond, criteriaNode.process(this as IQueryBuilder<Entity>, { ignoreBranching })];
      this.#state.cond = { [op]: cond1 };
    }

    if (this.#state.onConflict) {
      this.#state.onConflict[this.#state.onConflict.length - 1].where = this.helper.processOnConflictCondition(
        this.#state.cond,
        this.#state.schema,
      );
      this.#state.cond = {};
    }

    return this;
  }

  /**
   * Adds an AND WHERE clause to the query using an object condition.
   *
   * @example
   * ```ts
   * qb.where({ status: 'active' }).andWhere({ role: 'admin' });
   * qb.where({ name: 'John' }).andWhere({ 'b.title': 'test' });
   * ```
   */
  andWhere(cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases>): this;
  /**
   * Adds an AND WHERE clause to the query using a raw SQL string or fragment.
   *
   * @example
   * ```ts
   * qb.where({ status: 'active' }).andWhere('age >= ?', [18]);
   * ```
   */
  andWhere(cond: string | RawQueryFragment, params?: any[]): this;
  andWhere(
    cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string | RawQueryFragment,
    params?: any[],
  ): this {
    return this.where(cond as any, params, '$and');
  }

  /**
   * Adds an OR WHERE clause to the query using an object condition.
   *
   * @example
   * ```ts
   * qb.where({ status: 'active' }).orWhere({ role: 'admin' });
   * qb.where({ name: 'John' }).orWhere({ name: 'Jane' });
   * ```
   */
  orWhere(cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases>): this;
  /**
   * Adds an OR WHERE clause to the query using a raw SQL string or fragment.
   *
   * @example
   * ```ts
   * qb.where({ status: 'active' }).orWhere('role = ?', ['admin']);
   * ```
   */
  orWhere(cond: string | RawQueryFragment, params?: any[]): this;
  orWhere(
    cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string | RawQueryFragment,
    params?: any[],
  ): this {
    return this.where(cond as any, params, '$or');
  }

  /**
   * Adds an ORDER BY clause to the query, replacing any existing order.
   *
   * @example
   * ```ts
   * qb.orderBy({ name: 'asc', createdAt: 'desc' });
   * qb.orderBy([{ name: 'asc' }, { createdAt: 'desc' }]);
   * qb.orderBy({ profile: { bio: 'asc' } }); // nested via object
   * qb.orderBy({ 'profile.bio': 'asc' }); // nested via dot notation
   * ```
   */
  orderBy(
    orderBy:
      | ContextOrderByMap<Entity, RootAlias, Context, RawAliases>
      | ContextOrderByMap<Entity, RootAlias, Context, RawAliases>[],
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  /**
   * Adds an ORDER BY clause to the query, replacing any existing order.
   *
   * @example
   * ```ts
   * qb.orderBy({ name: 'asc', createdAt: 'desc' });
   * qb.orderBy([{ name: 'asc' }, { createdAt: 'desc' }]);
   * qb.orderBy({ profile: { bio: 'asc' } }); // nested via object
   * qb.orderBy({ 'profile.bio': 'asc' }); // nested via dot notation
   * ```
   */
  orderBy<const T extends Record<string, QueryOrderKeysFlat>>(
    orderBy: T & {
      [K in keyof T]: K extends NestedAutoPath<Entity, RootAlias, Context, K & string>
        ? T[K]
        : K extends RawAliases
          ? T[K]
          : never;
    },
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  orderBy(orderBy: unknown): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.processOrderBy(orderBy as QueryOrderMap<Entity>, true);
  }

  /**
   * Adds additional ORDER BY clause without replacing existing order.
   */
  andOrderBy(
    orderBy:
      | ContextOrderByMap<Entity, RootAlias, Context, RawAliases>
      | ContextOrderByMap<Entity, RootAlias, Context, RawAliases>[],
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  /**
   * Adds additional ORDER BY clause without replacing existing order.
   */
  andOrderBy<const T extends Record<string, QueryOrderKeysFlat>>(
    orderBy: T & {
      [K in keyof T]: K extends NestedAutoPath<Entity, RootAlias, Context, K & string>
        ? T[K]
        : K extends RawAliases
          ? T[K]
          : never;
    },
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  andOrderBy(orderBy: unknown): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.processOrderBy(orderBy as QueryOrderMap<Entity>, false);
  }

  private processOrderBy(
    orderBy: QueryOrderMap<Entity> | QueryOrderMap<Entity>[],
    reset = true,
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();

    if (reset) {
      this.#state.orderBy = [];
    }

    const selectAliases = this.getSelectAliases();

    Utils.asArray<QueryOrderMap<Entity>>(orderBy).forEach(orig => {
      // Shallow clone to avoid mutating the caller's object — safe because the clone
      // is only used within this loop iteration and `orig` is not referenced afterward.
      const o = { ...orig } as Dictionary;

      // Wrap known select aliases in raw() so they bypass property validation and alias prefixing
      for (const key of Object.keys(o)) {
        if (selectAliases.has(key)) {
          o[raw('??', [key]) as any] = o[key];
          delete o[key];
        }

        // an alias-prefixed composite FK needs all its columns, like the unprefixed form gets in `renameFieldToPK()`
        const [alias, field] = key.includes('.') ? this.helper.splitField(key as EntityKey, true) : [];
        const prop = field && !Utils.isPlainObject(o[key]) ? this.helper.getProperty(field, alias) : undefined;

        if (
          prop &&
          prop.joinColumns?.length > 1 &&
          (prop.kind === ReferenceKind.MANY_TO_ONE || (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner))
        ) {
          const columns = prop.polymorphic ? prop.fieldNames : prop.joinColumns;
          o[Utils.getPrimaryKeyHash(columns.map(col => `${alias}.${col}`))] = o[key];
          delete o[key];
        }
      }

      this.helper.validateQueryOrder(o);
      const processed = QueryHelper.processWhere({
        where: o as FilterQuery<Entity>,
        entityName: this.mainAlias.entityName,
        metadata: this.metadata,
        platform: this.platform,
        aliasMap: this.getAliasMap(),
        aliased: [QueryType.SELECT, QueryType.COUNT].includes(this.type),
        convertCustomTypes: false,
        type: 'orderBy',
      });
      this.#state.orderBy.push(
        CriteriaNodeFactory.createNode<Entity>(this.metadata, this.mainAlias.entityName, processed).process(
          this as IQueryBuilder<Entity>,
          {
            matchPopulateJoins: true,
            type: 'orderBy',
          },
        ),
      );
    });

    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  /** Collect custom aliases from select fields (stored as 'resolved as alias' strings by select()). */
  private getSelectAliases(): Set<string> {
    const aliases = new Set<string>();

    for (const field of this.#state.fields ?? []) {
      if (typeof field === 'string') {
        const m = FIELD_ALIAS_RE.exec(field);

        if (m) {
          aliases.add(m[2]);
        }
      }
    }

    return aliases;
  }

  /**
   * Adds a GROUP BY clause to the query.
   *
   * @example
   * ```ts
   * qb.select([raw('count(*) as count'), 'status'])
   *   .groupBy('status');
   * ```
   */
  groupBy<const F extends readonly Field<Entity, RootAlias, Context>[]>(
    fields: F,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  /**
   * Adds a GROUP BY clause to the query.
   *
   * @example
   * ```ts
   * qb.select([raw('count(*) as count'), 'status'])
   *   .groupBy('status');
   * ```
   */
  groupBy<F extends Field<Entity, RootAlias, Context>>(
    fields: F,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  /**
   * Adds a GROUP BY clause to the query.
   *
   * @example
   * ```ts
   * qb.select([raw('count(*) as count'), 'status'])
   *   .groupBy('status');
   * ```
   */
  groupBy<const P extends string>(
    fields: NestedAutoPath<Entity, RootAlias, Context, P> | readonly NestedAutoPath<Entity, RootAlias, Context, P>[],
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  groupBy(fields: unknown): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();
    this.#state.groupBy = Utils.asArray(
      fields as Field<Entity, RootAlias, Context> | readonly Field<Entity, RootAlias, Context>[],
    ).flatMap(f => {
      if (typeof f !== 'string') {
        // Normalize sql.ref('prop') to string for proper formula resolution
        if (isRaw(f) && f.sql === '??' && f.params.length === 1) {
          return this.resolveNestedPath(String(f.params[0]));
        }

        return f;
      }
      return this.resolveNestedPath(f);
    }) as any;

    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  /**
   * Adds a HAVING clause to the query, typically used with GROUP BY.
   *
   * @example
   * ```ts
   * qb.select([raw('count(*) as count'), 'status'])
   *   .groupBy('status')
   *   .having({ count: { $gt: 5 } });
   * ```
   */
  having(
    cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string = {},
    params?: any[],
    operator?: keyof typeof GroupOperator,
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();

    if (typeof cond === 'string') {
      cond = { [raw(`(${cond})`, params)]: [] } as QBFilterQuery<Entity, RootAlias, Context, RawAliases>;
    }

    const processed = CriteriaNodeFactory.createNode<Entity>(
      this.metadata,
      this.mainAlias.entityName,
      cond as FilterQuery<Entity>,
      undefined,
      undefined,
      false,
    ).process(this as IQueryBuilder<Entity>, { type: 'having' });

    if (!this.#state.having || !operator) {
      this.#state.having = processed as FilterQuery<Entity>;
    } else {
      const cond1 = [this.#state.having, processed];
      this.#state.having = { [operator]: cond1 };
    }

    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  andHaving(
    cond?: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string,
    params?: any[],
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.having(cond, params, '$and');
  }

  orHaving(
    cond?: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string,
    params?: any[],
  ): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.having(cond, params, '$or');
  }

  onConflict<F extends Field<Entity, RootAlias, Context>>(
    fields: F | F[] | RawQueryFragment = [] as F[],
  ): NoInfer<InsertQueryBuilder<Entity, RootAlias, Context>> {
    const meta = this.mainAlias.meta as EntityMetadata<Entity>;
    this.ensureNotFinalized();
    this.#state.onConflict ??= [];
    this.#state.onConflict.push({
      fields: isRaw(fields)
        ? fields
        : Utils.asArray(fields as string).flatMap(f => {
            const key = f.toString() as EntityKey<Entity>;
            const prop = meta.properties[key];

            if (prop?.encrypted && !prop.blindIndex) {
              throw new EncryptionError(
                `Cannot use encrypted property ${meta.className}.${prop.name} in 'onConflict' without a blind index`,
              );
            }

            // the ciphertext is different every time, the row is matched via the blind index
            const target = prop?.blindIndex ? meta.properties[prop.blindIndex as EntityKey<Entity>] : prop;
            /* v8 ignore next */
            return target?.fieldNames ?? [key];
          }),
    });
    return this as unknown as InsertQueryBuilder<Entity, RootAlias, Context>;
  }

  ignore(): this {
    if (!this.#state.onConflict) {
      throw new Error('You need to call `qb.onConflict()` first to use `qb.ignore()`');
    }

    this.#state.onConflict[this.#state.onConflict.length - 1].ignore = true;
    return this;
  }

  merge<const P extends string>(data: readonly NestedAutoPath<Entity, RootAlias, Context, P>[]): this;
  merge<F extends Field<Entity, RootAlias, Context>>(data?: EntityData<Entity> | F[]): this;
  merge(data?: EntityData<Entity> | readonly string[]): this {
    if (!this.#state.onConflict) {
      throw new Error('You need to call `qb.onConflict()` first to use `qb.merge()`');
    }

    if (Array.isArray(data) && data.length === 0) {
      return this.ignore();
    }

    this.#state.onConflict[this.#state.onConflict.length - 1].merge = data as
      | EntityData<Entity>
      | InternalField<Entity>[];
    return this;
  }

  returning<F extends Field<Entity, RootAlias, Context>>(fields?: F | F[]): this {
    this.#state.returning = Utils.asArray(fields as string);
    return this;
  }

  /**
   * @internal
   */
  populate(
    populate: PopulateOptions<Entity>[],
    populateWhere?: ObjectQuery<Entity> | PopulateHint | `${PopulateHint}`,
    populateFilter?: ObjectQuery<Entity> | PopulateHint | `${PopulateHint}`,
  ): this {
    this.ensureNotFinalized();
    this.#state.populate = populate;
    this.#state.populateWhere = populateWhere;
    this.#state.populateFilter = populateFilter;

    return this;
  }

  /**
   * Sets a LIMIT clause to restrict the number of results.
   *
   * @example
   * ```ts
   * qb.select('*').limit(10);        // First 10 results
   * qb.select('*').limit(10, 20);    // 10 results starting from offset 20
   * ```
   */
  limit(limit?: number, offset = 0): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();
    this.#state.limit = validatePaginationValue(limit, 'limit');

    if (offset) {
      this.offset(offset);
    }

    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  /**
   * Sets an OFFSET clause to skip a number of results.
   *
   * @example
   * ```ts
   * qb.select('*').limit(10).offset(20);  // Results 21-30
   * ```
   */
  offset(offset?: number): SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    this.ensureNotFinalized();
    this.#state.offset = validatePaginationValue(offset, 'offset');
    return this as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  withSchema(schema?: string): this {
    this.ensureNotFinalized();
    this.#state.schema = schema;

    return this;
  }

  setLockMode(mode?: LockMode, tables?: string[]): this {
    this.ensureNotFinalized();

    if (mode != null && ![LockMode.OPTIMISTIC, LockMode.NONE].includes(mode) && !this.context) {
      throw ValidationError.transactionRequired();
    }

    this.#state.lockMode = mode;
    this.#state.lockTables = tables;

    return this;
  }

  setFlushMode(flushMode?: FlushMode): this {
    this.ensureNotFinalized();
    this.#state.flushMode = flushMode;
    return this;
  }

  setFlag(flag: QueryFlag): this {
    this.ensureNotFinalized();
    this.#state.flags.add(flag);
    return this;
  }

  unsetFlag(flag: QueryFlag): this {
    this.ensureNotFinalized();
    this.#state.flags.delete(flag);
    return this;
  }

  hasFlag(flag: QueryFlag): boolean {
    return this.#state.flags.has(flag);
  }

  /** @internal */
  setPartitionLimit(opts: { partitionBy: string; limit: number; offset?: number }): this {
    this.ensureNotFinalized();
    this.#state.partitionLimit = opts;
    return this;
  }

  cache(config: boolean | number | [string, number] = true): this {
    this.ensureNotFinalized();
    this.#state.cache = config;
    return this;
  }

  /**
   * Adds index hint to the FROM clause.
   */
  indexHint(sql: string | undefined): this {
    this.ensureNotFinalized();
    this.#state.indexHint = sql;
    return this;
  }

  /**
   * Adds COLLATE clause to ORDER BY expressions.
   */
  collation(collation: string | undefined): this {
    this.ensureNotFinalized();
    this.#state.collation = collation;
    return this;
  }

  /**
   * Prepend comment to the sql query using the syntax `/* ... *&#8205;/`. Some characters are forbidden such as `/*, *&#8205;/` and `?`.
   */
  comment(comment: string | string[] | undefined): this {
    this.ensureNotFinalized();
    this.#state.comments.push(...Utils.asArray(comment));
    return this;
  }

  /**
   * Add hints to the query using comment-like syntax `/*+ ... *&#8205;/`. MySQL and Oracle use this syntax for optimizer hints.
   * Also various DB proxies and routers use this syntax to pass hints to alter their behavior. In other dialects the hints
   * are ignored as simple comments.
   */
  hintComment(comment: string | string[] | undefined): this {
    this.ensureNotFinalized();
    this.#state.hintComments.push(...Utils.asArray(comment));
    return this;
  }

  /**
   * Specifies FROM which entity's table select/update/delete will be executed, removing all previously set FROM-s.
   * Allows setting a main string alias of the selection data.
   */
  from<Entity extends object>(
    target: Subquery & { readonly mainAlias: Alias<Entity> },
    aliasName?: string,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  /**
   * Specifies FROM which entity's table select/update/delete will be executed, removing all previously set FROM-s.
   * Allows setting a main string alias of the selection data.
   */
  from<Entity extends object>(
    target: EntityName<Entity>,
  ): NoInfer<SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>>;
  /**
   * Specifies a CTE name as the FROM source, with full type safety.
   * The entity type is inferred from the CTE definition passed to `.with()`.
   */
  from<Name extends string & keyof CTEs, Alias extends string = Name, CteEntity extends object = CTEs[Name]>(
    target: Name,
    aliasName?: Alias,
  ): NoInfer<SelectQueryBuilder<CteEntity, Alias, never, never, never, Fields, CTEs>>;
  from(target: EntityName<any> | Subquery | string, aliasName?: string): any {
    this.ensureNotFinalized();

    if (target instanceof QueryBuilder) {
      this.fromSubQuery(target as any, aliasName);
    } else if (typeof target === 'string' && !this.metadata.find(target as any)) {
      this.fromRawTable(target, aliasName);
    } else {
      if (
        aliasName &&
        this.#state.mainAlias &&
        Utils.className(target as EntityName<any>) !== this.#state.mainAlias.aliasName
      ) {
        throw new Error(
          `Cannot override the alias to '${aliasName}' since a query already contains references to '${this.#state.mainAlias.aliasName}'`,
        );
      }

      this.fromEntityName(target as any, aliasName);
    }

    return this as unknown as SelectQueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>;
  }

  getNativeQuery(processVirtualEntity = true): NativeQueryBuilder {
    if (this.#state.unionQuery) {
      if (!this.#query?.qb) {
        this.#query = {} as any;
        const nqb = this.platform.createNativeQueryBuilder();
        nqb.select('*');
        nqb.from(raw(`(${this.#state.unionQuery.sql})`, this.#state.unionQuery.params));
        this.#query!.qb = nqb;
      }

      return this.#query!.qb;
    }

    if (this.#query?.qb) {
      return this.#query.qb;
    }

    this.#query = {} as any;
    this.finalize();
    const qb = this.getQueryBase(processVirtualEntity);

    for (const cte of this.#state.ctes) {
      const query = cte.query;
      const opts: CteOptions = { columns: cte.columns, materialized: cte.materialized };

      if (cte.recursive) {
        qb.withRecursive(cte.name, query, opts);
      } else {
        qb.with(cte.name, query, opts);
      }
    }

    const schema = this.getSchema(this.mainAlias);
    const isNotEmptyObject = (obj: Dictionary) => Utils.hasObjectKeys(obj) || RawQueryFragment.hasObjectFragments(obj);

    Utils.runIfNotEmpty(
      () => this.helper.appendQueryCondition(this.type, this.#state.cond, qb),
      this.#state.cond && !this.#state.onConflict,
    );
    Utils.runIfNotEmpty(
      () => qb.groupBy(this.prepareFields(this.#state.groupBy, 'groupBy', schema)),
      isNotEmptyObject(this.#state.groupBy),
    );
    Utils.runIfNotEmpty(
      () => this.helper.appendQueryCondition(this.type, this.#state.having, qb, undefined, 'having'),
      isNotEmptyObject(this.#state.having),
    );
    Utils.runIfNotEmpty(() => {
      const queryOrder = this.helper.getQueryOrder(
        this.type,
        this.rewriteVirtualFieldOrderBy(this.#state.orderBy as FlatQueryOrderMap[]),
        this.#state.populateMap,
        this.#state.collation,
      );

      if (queryOrder.length > 0) {
        const sql = Utils.unique(queryOrder).join(', ');
        qb.orderBy(sql);
        return;
      }
    }, isNotEmptyObject(this.#state.orderBy));
    Utils.runIfNotEmpty(() => qb.limit(this.#state.limit!), this.#state.limit != null);
    Utils.runIfNotEmpty(() => qb.offset(this.#state.offset!), this.#state.offset);
    Utils.runIfNotEmpty(() => qb.comment(this.#state.comments), this.#state.comments);
    Utils.runIfNotEmpty(() => qb.hintComment(this.#state.hintComments), this.#state.hintComments);
    Utils.runIfNotEmpty(
      () =>
        this.helper.appendOnConflictClause(
          QueryType.UPSERT,
          this.#state.onConflict!,
          qb,
          this.#state.flags.has(QueryFlag.CONVERT_CUSTOM_TYPES),
        ),
      this.#state.onConflict,
    );

    if (this.#state.lockMode) {
      this.helper.getLockSQL(qb, this.#state.lockMode, this.#state.lockTables, this.#state.joins);
    }

    this.processReturningStatement(
      qb,
      this.mainAlias.meta,
      this.#state.insertSubQuery ? undefined : this.#state.data,
      this.#state.returning,
    );

    if (this.#state.partitionLimit) {
      return (this.#query!.qb = this.wrapPartitionLimitSubQuery(qb));
    }

    return (this.#query!.qb = qb);
  }

  protected processReturningStatement(
    qb: NativeQueryBuilder,
    meta?: EntityMetadata,
    data?: Dictionary,
    returning?: Field<any>[],
  ): void {
    const usesReturningStatement = this.platform.usesReturningStatement() || this.platform.usesOutputStatement();

    if (!meta || !usesReturningStatement) {
      return;
    }

    if (!data && !this.#state.insertSubQuery) {
      return;
    }

    // always respect explicit returning hint
    if (returning && returning.length > 0) {
      qb.returning(returning.map(field => this.helper.mapper(field as string, this.type)));

      return;
    }

    if (this.type === QueryType.INSERT) {
      const returningProps = meta.hydrateProps
        .filter(
          prop =>
            prop.returning || (prop.persist !== false && ((prop.primary && prop.autoincrement) || prop.defaultRaw)),
        )
        // a TPT table can only return its own columns
        .filter(
          prop => meta.inheritanceType !== 'tpt' || prop.primary || meta.ownProps!.some(p => p.name === prop.name),
        )
        .filter(prop => prop.returning || !data || !(prop.name in data));

      if (returningProps.length > 0) {
        qb.returning(Utils.flatten(returningProps.map(prop => prop.fieldNames)));
      }

      return;
    }

    if (this.type === QueryType.UPDATE && data) {
      const returningProps = meta.hydrateProps
        .filter(prop => prop.returning || (prop.fieldNames && isRaw(data[prop.fieldNames[0]])))
        // a TPT table can only return its own columns
        .filter(
          prop => meta.inheritanceType !== 'tpt' || prop.primary || meta.ownProps!.some(p => p.name === prop.name),
        );

      if (returningProps.length > 0) {
        const fields = returningProps.flatMap(prop => prop.fieldNames);
        qb.returning(fields.map(field => this.helper.mapper(field, this.type)));
      }
    }
  }

  /**
   * Returns the query with parameters as wildcards.
   */
  getQuery(): string {
    const { sql, params } = this.toQuery();
    // nothing gets bound without params, so the escaped question marks are resolved here
    return params.length === 0 ? this.platform.formatQuery(sql, []) : sql;
  }

  /**
   * Returns raw fragment representation of this QueryBuilder.
   */
  toRaw(): RawQueryFragment {
    const { sql, params } = this.toQuery();
    return raw(sql, params);
  }

  toQuery(): { sql: string; params: readonly unknown[] } {
    if (this.#state.unionQuery) {
      return this.#state.unionQuery;
    }

    if (this.#query?.sql) {
      return { sql: this.#query.sql, params: this.#query.params! };
    }

    const query = this.getNativeQuery().compile();
    this.#query!.sql = query.sql;
    this.#query!.params = query.params;

    return { sql: this.#query!.sql, params: this.#query!.params };
  }

  /**
   * Returns the list of all parameters for this query.
   */
  getParams(): readonly unknown[] {
    return this.toQuery().params;
  }

  /**
   * Returns raw interpolated query string with all the parameters inlined.
   */
  getFormattedQuery(): string {
    const query = this.toQuery();
    return this.platform.formatQuery(query.sql, query.params);
  }

  /**
   * @internal
   */
  getAliasForJoinPath(path?: string | JoinOptions, options?: ICriteriaNodeProcessOptions): string | undefined {
    if (!path || path === this.mainAlias.meta.className) {
      return this.mainAlias.aliasName;
    }

    const join = typeof path === 'string' ? this.getJoinForPath(path, options) : path;

    if (join?.path?.endsWith('[pivot]')) {
      return join.alias;
    }

    return join?.inverseAlias || join?.alias;
  }

  /**
   * @internal
   */
  getJoinForPath(path: string, options?: ICriteriaNodeProcessOptions): JoinOptions | undefined {
    const joins = Object.values(this.#state.joins);

    if (joins.length === 0) {
      return undefined;
    }

    let join = joins.find(j => j.path === path);

    if (options?.preferNoBranch) {
      join = joins.find(j => {
        return j.path?.replace(/\[\d+]|\[populate]/g, '') === path.replace(/\[\d+]|\[populate]/g, '');
      });
    }

    if (!join && options?.ignoreBranching) {
      join = joins.find(j => {
        return j.path?.replace(/\[\d+]/g, '') === path.replace(/\[\d+]/g, '') && !this.branchesConflict(j.path!, path);
      });
    }

    if (!join && options?.matchPopulateJoins && options?.ignoreBranching) {
      join = joins.find(j => {
        return (
          j.path?.replace(/\[\d+]|\[populate]/g, '') === path.replace(/\[\d+]|\[populate]/g, '') &&
          !this.branchesConflict(j.path!, path)
        );
      });
    }

    if (!join && options?.matchPopulateJoins) {
      join = joins.find(j => {
        return j.path?.replace(/\[populate]/g, '') === path.replace(/\[populate]/g, '');
      });
    }

    return join;
  }

  /** Branch-insensitive path matching still must not cross branches — segments with different explicit branch markers (e.g. `Mobile[0]` vs `Mobile[1]`) belong to sibling joins. */
  private branchesConflict(path1: string, path2: string): boolean {
    const markers = (path: string) => path.split('.').map(segment => /\[(\d+)]/.exec(segment)?.[1]);
    const markers2 = markers(path2);
    return markers(path1).some((m, idx) => m != null && markers2[idx] != null && m !== markers2[idx]);
  }

  /**
   * @internal
   */
  getNextAlias(entityName: string | EntityName = 'e'): string {
    entityName = Utils.className(entityName);
    return this.driver.config.getNamingStrategy().aliasName(entityName, this.#state.aliasCounter++);
  }

  /**
   * Registers a join for a specific polymorphic target type.
   * Used by the driver to create per-target LEFT JOINs for JOINED loading.
   * @internal
   */
  addPolymorphicJoin(
    prop: EntityProperty,
    targetMeta: EntityMetadata,
    ownerAlias: string,
    alias: string,
    type: JoinType,
    path: string,
    schema?: string,
  ): void {
    // Override referencedColumnNames to use the specific target's PK (or `targetKey`) columns
    // (polymorphic targets may have different PK column names, e.g. org_id vs user_id)
    const referencedColumnNames = prop.targetKey
      ? targetMeta.properties[prop.targetKey].fieldNames
      : targetMeta.getPrimaryProps().flatMap(pk => pk.fieldNames);
    const targetProp = { ...prop, targetMeta, referencedColumnNames } as EntityProperty;
    const aliasedName = `${ownerAlias}.${prop.name}[${targetMeta.className}]#${alias}`;
    this.#state.joins[aliasedName] = this.helper.joinManyToOneReference(
      targetProp,
      ownerAlias,
      alias,
      type,
      {},
      schema,
    );
    this.#state.joins[aliasedName].path = path;
    this.createAlias(targetMeta.class, alias);
  }

  /**
   * @internal
   */
  getAliasMap(): Dictionary<EntityName> {
    return Object.fromEntries(
      Object.entries(this.#state.aliases).map(([key, value]: [string, Alias<any>]) => [key, value.entityName]),
    );
  }

  /**
   * Executes this QB and returns the raw results, mapped to the property names (unless disabled via last parameter).
   * Use `method` to specify what kind of result you want to get (array/single/meta).
   */
  async execute<U = any>(method?: 'all' | 'get' | 'run', options?: ExecuteOptions | boolean): Promise<U> {
    options = typeof options === 'boolean' ? { mapResults: options } : (options ?? {});
    options.mergeResults ??= true;
    options.mapResults ??= true;
    const type = this.getExecuteType();
    const isRunType = [QueryType.INSERT, QueryType.UPDATE, QueryType.DELETE, QueryType.TRUNCATE].includes(type);
    method ??= isRunType ? 'run' : 'all';

    if (!this.connectionType && (isRunType || this.context)) {
      this.connectionType = 'write';
    }

    if (!this.#state.finalized && method === 'get' && type === QueryType.SELECT) {
      this.limit(1);
    }

    const query = this.toQuery();
    const compilation = this.#compilation;

    if (compilation) {
      compilation.count = (compilation.count ?? 0) + 1;
      compilation.sql = query.sql;
      compilation.params = query.params;
      compilation.state = { qb: this, method, mapResults: options.mapResults, mergeResults: options.mergeResults };

      if (compilation.dry) {
        this.releaseContext();
        this.#compilation = undefined;
        compilation.guards = this.createCompilationGuards();
        return (method === 'all' ? [] : undefined) as U;
      }
    }

    const cacheKey: unknown[] = ['qb.execute', query.sql, query.params, method];
    // session context (row level security) scopes cached rows per tenant/role, avoiding cross-context serves
    const qbSessionContext = this.em?.getSessionContext();

    if (qbSessionContext) {
      cacheKey.push(qbSessionContext);
    }

    const cached = await this.em?.tryCache<Entity, U>(this.mainAlias.entityName, this.#state.cache, cacheKey);

    if (cached?.data !== undefined) {
      return cached.data as unknown as U;
    }

    const loggerContext = { id: this.em?.id, ...this.loggerContext, ...this.#abortOptions };
    const conn = this.getConnection();
    // outside a transaction, wrap in a short implicit one so RLS `set local` session context applies (no-op when unset)
    const sessionContext = this.context ? undefined : this.em?.getTransactionSessionContext();
    const sql = this.getQuery();
    let res: EntityData<AnyEntity>[];

    // a QueryBuilder used directly must honour the same `convertException` contract as the driver methods
    try {
      res = await (sessionContext
        ? conn.transactional(trx => conn.execute(sql, query.params, method, trx, loggerContext), {
            sessionContext,
            loggerContext,
          })
        : conn.execute(sql, query.params, method, this.context, loggerContext));
    } catch (e) {
      throw this.driver.convertException(e as Error);
    }
    const meta = this.mainAlias.meta;

    if (!options.mapResults || !meta) {
      await this.em?.storeCache(this.#state.cache, cached!, res);
      return res as unknown as U;
    }

    if (method === 'run') {
      return res as U;
    }

    const mapped = this.mapRows(res, meta, options.mergeResults);

    if (method === 'get') {
      await this.em?.storeCache(this.#state.cache, cached!, mapped[0]);
      return mapped[0] as U;
    }

    await this.em?.storeCache(this.#state.cache, cached!, mapped);

    return mapped as U;
  }

  /** The compiled query cache keeps this instance with its sub-queries, so they must not hold on to the context of the call. */
  private releaseContext(): void {
    this.em = undefined;
    this.loggerContext = undefined;
    this.#abortOptions = undefined;

    const visit = (value: unknown): void => {
      if (value instanceof QueryBuilder) {
        if (value.em) {
          value.releaseContext();
        }
      } else if (Array.isArray(value)) {
        value.forEach(visit);
      } else if (Utils.isPlainObject(value)) {
        Object.values(value).forEach(visit);
      }
    };
    visit(this.#state.cond);
    this.#state.filteredSubQueries.forEach(sub => visit(sub.qb));
  }

  /**
   * SQL that user code (formulas and custom types) produces for the entities of this query. It becomes part of the
   * compiled query, so it is produced again before every use to see that it did not change.
   */
  private createCompilationGuards(): QueryCompilation['guards'] {
    const guards: NonNullable<QueryCompilation['guards']> = [];
    const metas = new Set(this.#compiledMetas);
    Object.values(this.#state.aliases).forEach(alias => metas.add(alias.meta as EntityMetadata));
    const add = (fn: () => string) => guards.push({ fn, sql: fn() });

    for (const meta of metas) {
      const alias = this.platform.quoteIdentifier('a');
      const table = this.helper.createFormulaTable(alias, meta);
      let columns: FormulaColumns<any> | undefined;

      for (const prop of meta.props) {
        if (typeof prop.formula === 'function') {
          const formula = prop.formula;
          columns ??= meta.createColumnMappingObject(alias, alias);
          add(() => this.driver.evaluateFormula(formula, columns, table));
        }

        for (const type of prop.customTypes ?? [prop.customType]) {
          if (type?.convertToJSValueSQL) {
            add(() => type.convertToJSValueSQL!('?', this.platform));
          }

          if (type?.convertToDatabaseValueSQL) {
            add(() => type.convertToDatabaseValueSQL!('?', this.platform));
          }
        }
      }
    }

    return guards.length > 0 ? guards : undefined;
  }

  private mapRows(
    res: EntityData<AnyEntity> | EntityData<AnyEntity>[],
    meta: EntityMetadata<Entity>,
    mergeResults?: boolean,
  ): EntityData<Entity>[] {
    const joinedProps = this.driver.joinedProps(meta, this.#state.populate);

    if (!Array.isArray(res)) {
      return [this.driver.mapResult<Entity>(res as Entity, meta, joinedProps, this as any)!];
    }

    const map: Dictionary = {};
    const mapped = res.map(r =>
      this.driver.mapResult<Entity>(r as Entity, meta, this.#state.populate, this as any, map)!,
    );

    if (mergeResults && joinedProps.length > 0 && this.canRepeatRootRows()) {
      return this.driver.mergeJoinedResult(mapped, this.mainAlias.meta, joinedProps);
    }

    return mapped;
  }

  /** @internal */
  setCompilation(compilation: QueryCompilation | undefined): void {
    this.#compilation = compilation;
  }

  /**
   * Executes SQL this query builder compiled earlier with other parameters, on behalf of another call.
   * Mirrors `execute()`, taking everything call specific from `run` instead of the instance.
   *
   * @internal
   */
  async executeCompiled<U = any>(
    sql: string,
    params: readonly unknown[],
    state: { method: 'all' | 'get' | 'run'; mapResults?: boolean; mergeResults?: boolean },
    run: {
      ctx?: Transaction;
      em?: SqlEntityManager;
      connectionType: ConnectionType;
      logging?: LoggingOptions;
      abortOptions?: AbortQueryOptions;
    },
  ): Promise<U> {
    const loggerContext = { id: run.em?.id, ...run.logging, ...run.abortOptions };
    const conn = this.driver.getConnection(run.connectionType);
    // same as `getQuery()`, nothing gets bound without params, so the escaped question marks are resolved here
    sql = params.length === 0 ? this.platform.formatQuery(sql, []) : sql;
    const sessionContext = run.ctx ? undefined : run.em?.getTransactionSessionContext();
    let res: EntityData<AnyEntity>[];

    try {
      res = await (sessionContext
        ? conn.transactional(trx => conn.execute(sql, params, state.method, trx, loggerContext), {
            sessionContext,
            loggerContext,
          })
        : conn.execute(sql, params, state.method, run.ctx, loggerContext));
    } catch (e) {
      throw this.driver.convertException(e as Error);
    }

    const meta = this.mainAlias.meta;

    if (!state.mapResults || !meta) {
      return res as unknown as U;
    }

    const mapped = this.mapRows(res, meta, state.mergeResults);

    return (state.method === 'get' ? mapped[0] : mapped) as U;
  }

  /**
   * An update or delete with auto-joined conditions stays a select until `finalize()` wraps it,
   * so read the same flags `wrapModifySubQuery()` uses.
   */
  private getExecuteType(): QueryType {
    if (this.#state.flags.has(QueryFlag.UPDATE_SUB_QUERY)) {
      return QueryType.UPDATE;
    }

    if (this.#state.flags.has(QueryFlag.DELETE_SUB_QUERY)) {
      return QueryType.DELETE;
    }

    return this.type;
  }

  private getConnection(): AbstractSqlConnection {
    const write = !this.platform.getConfig().get('preferReadReplicas');
    const type = this.connectionType || (write ? 'write' : 'read');
    return this.driver.getConnection(type);
  }

  /**
   * Executes the query and returns an async iterable (async generator) that yields results one by one.
   * By default, the results are merged and mapped to entity instances, without adding them to the identity map.
   * You can disable merging and mapping by passing the options `{ mergeResults: false, mapResults: false }`.
   * This is useful for processing large datasets without loading everything into memory at once.
   *
   * ```ts
   * const qb = em.createQueryBuilder(Book, 'b');
   * qb.select('*').where({ title: '1984' }).leftJoinAndSelect('b.author', 'a');
   *
   * for await (const book of qb.stream()) {
   *   // book is an instance of Book entity
   *   console.log(book.title, book.author.name);
   * }
   * ```
   */
  async *stream(options?: QBStreamOptions): AsyncIterableIterator<Loaded<Entity, Hint, Fields>> {
    // mirror EntityManager.stream — a stream can't open the implicit session-context transaction, so under the
    // 'transaction' strategy fail closed instead of silently running the cursor without the staged context
    if (!this.context && this.em?.getTransactionSessionContext()) {
      throw ValidationError.sessionContextStreamRequiresTransaction();
    }

    options ??= {};
    options.mergeResults ??= true;
    options.mapResults ??= true;
    const chunkSize = options.chunkSize ?? 100;

    const query = this.toQuery();
    const loggerContext = { id: this.em?.id, ...this.loggerContext, ...this.#abortOptions };
    const res = this.convertStreamExceptions(
      this.getConnection().stream(this.getQuery(), query.params, this.context, loggerContext, chunkSize),
    );
    const meta = this.mainAlias.meta;

    if (options.rawResults || !meta) {
      yield* res as AsyncIterableIterator<Loaded<Entity, Hint, Fields>>;
      return;
    }

    const joinedProps = this.driver.joinedProps(meta, this.#state.populate);
    const stack = [] as EntityData<Entity>[];
    const hash = (data: EntityData<Entity>) => {
      return Utils.getPrimaryKeyHash(meta.primaryKeys.map(pk => data[pk as EntityKey]));
    };

    const map: Dictionary = {};

    for await (const row of res) {
      const mapped = this.driver.mapResult<Entity>(row as Entity, meta, this.#state.populate, this as any, map)!;

      if (!options.mergeResults || joinedProps.length === 0) {
        yield this.mapResult(mapped, options.mapResults);
        continue;
      }

      if (stack.length > 0 && hash(stack[stack.length - 1]) !== hash(mapped)) {
        const res = this.driver.mergeJoinedResult(stack, this.mainAlias.meta, joinedProps);

        for (const row of res) {
          yield this.mapResult(row, options.mapResults);
        }

        stack.length = 0;
      }

      stack.push(mapped);
    }

    if (stack.length > 0) {
      const merged = this.driver.mergeJoinedResult(stack, this.mainAlias.meta, joinedProps);

      for (const row of merged) {
        yield this.mapResult(row, options.mapResults);
      }
    }
  }

  private async *convertStreamExceptions<T>(res: AsyncIterableIterator<T>): AsyncIterableIterator<T> {
    try {
      yield* res;
    } catch (e) {
      throw this.driver.convertException(e as Error);
    }
  }

  /**
   * Alias for `qb.getResultList()`
   */
  async getResult(): Promise<Loaded<Entity, Hint, Fields>[]> {
    return this.getResultList();
  }

  /**
   * Executes the query, returning array of results mapped to entity instances.
   */
  async getResultList(limit?: number): Promise<Loaded<Entity, Hint, Fields>[]> {
    await this.em!.tryFlush(this.mainAlias.entityName, { flushMode: this.#state.flushMode });
    const res = await this.execute<EntityData<Entity>[]>('all', true);
    return this.mapResults(res, limit);
  }

  private propagatePopulateHint<U extends object>(entity: U, hint: PopulateOptions<U>[]) {
    helper(entity).__serializationContext.populate = hint.concat(helper(entity).__serializationContext.populate ?? []);
    hint.forEach(hint => {
      const [propName] = hint.field.split(':', 2) as [EntityKey<Entity>];
      const value = Reference.unwrapReference(entity[propName as never] as object);

      if (Utils.isEntity<U>(value)) {
        this.propagatePopulateHint<any>(value, hint.children ?? []);
      } else if (Utils.isCollection(value)) {
        value.populated();
        value.getItems(false).forEach(item => this.propagatePopulateHint<any>(item, hint.children ?? []));
      }
    });
  }

  private mapResult(row: EntityData<Entity>, map = true): Loaded<Entity, Hint, Fields> {
    if (!map) {
      return row as Loaded<Entity, Hint, Fields>;
    }

    const entity = this.em!.map<Entity>(this.mainAlias.entityName, row, {
      schema: this.#state.schema,
      mapped: true,
    }) as Loaded<Entity, Hint, Fields>;
    this.propagatePopulateHint(entity as Entity, this.#state.populate);

    return entity;
  }

  private mapResults(res: EntityData<Entity>[], limit?: number): Loaded<Entity, Hint, Fields>[] {
    const entities: Loaded<Entity, Hint, Fields>[] = [];

    for (const row of res) {
      const entity = this.mapResult(row);
      entities.push(entity);

      if (limit != null && --limit === 0) {
        break;
      }
    }

    return Utils.unique(entities);
  }

  /**
   * Executes the query, returning the first result or null
   */
  async getSingleResult(): Promise<Loaded<Entity, Hint, Fields> | null> {
    if (!this.#state.finalized) {
      this.limit(1);
    }

    const [res] = await this.getResultList(1);
    return res || null;
  }

  /**
   * Executes count query (without offset and limit), returning total count of results
   */
  async getCount<F extends Field<Entity, RootAlias, Context>>(field?: F | F[], distinct?: boolean): Promise<number>;
  async getCount(
    field?: Field<Entity, RootAlias, Context> | Field<Entity, RootAlias, Context>[],
    distinct?: boolean,
  ): Promise<number> {
    let res: { count: number };

    if (this.type === QueryType.COUNT) {
      res = await this.execute<{ count: number }>('get', false);
    } else {
      const qb = (this.#state.type === undefined ? this : this.clone()) as unknown as QueryBuilder<
        Entity,
        RootAlias,
        Hint,
        Context
      >;
      qb.processPopulateHint(); // needs to happen sooner so `qb.hasToManyJoins()` reports correctly
      qb.count(field, distinct ?? qb.hasToManyJoins())
        .limit(undefined)
        .offset(undefined)
        .orderBy([]);
      res = await qb.execute<{ count: number }>('get', false);
    }

    return res ? +res.count : 0;
  }

  /**
   * Executes the query, returning both array of results and total count query (without offset and limit).
   */
  async getResultAndCount(): Promise<[Loaded<Entity, Hint, Fields>[], number]> {
    // `getCount()` clones by itself, except when the type is not set yet
    const countQb = this.#state.type === undefined ? this.clone() : this;
    return [await this.clone().getResultList(), await countQb.getCount()];
  }

  /**
   * Returns native query builder instance with sub-query aliased with given alias.
   * The alias literal is preserved in the type so `addSelect()` exposes it on `execute()` results.
   */
  as<Alias extends string>(alias: Alias): NativeQueryBuilder & RawQueryFragment<Alias>;

  /**
   * Returns native query builder instance with sub-query aliased with given alias.
   * You can provide the target entity name as the first parameter and use the second parameter to point to an existing property to infer its field name.
   */
  as<T>(targetEntity: EntityName<T>, alias: EntityKey<T>): NativeQueryBuilder;

  as<T>(aliasOrTargetEntity: string | EntityName<T>, alias?: EntityKey<T>): NativeQueryBuilder {
    const qb = this.getNativeQuery();
    let finalAlias = aliasOrTargetEntity as string;

    /* v8 ignore next */
    if (typeof aliasOrTargetEntity === 'string' && aliasOrTargetEntity.includes('.')) {
      throw new Error(
        'qb.as(alias) no longer supports target entity name prefix, use qb.as(TargetEntity, key) signature instead',
      );
    }

    if (alias) {
      const meta = this.metadata.get(aliasOrTargetEntity as EntityName<T>);
      /* v8 ignore next */
      finalAlias = meta.properties[alias]?.fieldNames[0] ?? alias;
    }

    qb.as(finalAlias);

    // tag the instance, so it is possible to detect it easily (symbol survives clone, see VirtualFieldAlias)
    Object.defineProperty(qb, VirtualFieldAlias, { value: finalAlias });

    return qb;
  }

  /**
   * Combines the current query with one or more other queries using `UNION ALL`.
   * All queries must select the same columns. Returns a `QueryBuilder` that
   * can be used with `$in`, passed to `qb.from()`, or converted via `.getQuery()`,
   * `.getParams()`, `.toQuery()`, `.toRaw()`, etc.
   *
   * ```ts
   * const qb1 = em.createQueryBuilder(Employee).select('id').where(condition1);
   * const qb2 = em.createQueryBuilder(Employee).select('id').where(condition2);
   * const qb3 = em.createQueryBuilder(Employee).select('id').where(condition3);
   * const subquery = qb1.unionAll(qb2, qb3);
   *
   * const results = await em.find(Employee, { id: { $in: subquery } });
   * ```
   */
  unionAll(
    ...others: (SubQueryBuilder | NativeQueryBuilder)[]
  ): QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.buildUnionQuery('union all', others);
  }

  /**
   * Combines the current query with one or more other queries using `UNION` (with deduplication).
   * All queries must select the same columns. Returns a `QueryBuilder` that
   * can be used with `$in`, passed to `qb.from()`, or converted via `.getQuery()`,
   * `.getParams()`, `.toQuery()`, `.toRaw()`, etc.
   *
   * ```ts
   * const qb1 = em.createQueryBuilder(Employee).select('id').where(condition1);
   * const qb2 = em.createQueryBuilder(Employee).select('id').where(condition2);
   * const subquery = qb1.union(qb2);
   *
   * const results = await em.find(Employee, { id: { $in: subquery } });
   * ```
   */
  union(
    ...others: (SubQueryBuilder | NativeQueryBuilder)[]
  ): QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    return this.buildUnionQuery('union', others);
  }

  private buildUnionQuery(
    separator: 'union' | 'union all',
    others: (SubQueryBuilder | NativeQueryBuilder)[],
  ): QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    const all = [this, ...others] as (QueryBuilder<any> | NativeQueryBuilder)[];
    const parts: string[] = [];
    const params: unknown[] = [];

    for (const qb of all) {
      const compiled = qb instanceof QueryBuilder ? qb.toQuery() : qb.compile();
      parts.push(`(${compiled.sql})`);
      params.push(...compiled.params);
    }

    const result = this.clone(true);
    result.#state.unionQuery = { sql: parts.join(` ${separator} `), params };
    return result;
  }

  /**
   * Adds a Common Table Expression (CTE) to the query.
   * When a `QueryBuilder` is passed, its entity type is tracked for type-safe `from()`.
   *
   * @example
   * ```ts
   * const recentBooks = em.createQueryBuilder(Book, 'b').select('*').where({ ... });
   * const qb = em.createQueryBuilder(Author, 'a')
   *   .with('recent_books', recentBooks)
   *   .select('*')
   *   .from('recent_books', 'rb'); // entity type inferred as Book
   * ```
   */
  with<Name extends string, Q extends SubQueryBuilder>(
    name: Name,
    query: Q,
    options?: CteOptions,
  ): NoInfer<
    QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs & Record<Name, QueryBuilderEntity<Q>>>
  >;
  /**
   * Adds a Common Table Expression (CTE) to the query using a `NativeQueryBuilder` or raw SQL fragment.
   * The CTE name is tracked but without entity type inference — use `from()` to query from it.
   */
  with<Name extends string>(
    name: Name,
    query: NativeQueryBuilder | RawQueryFragment,
    options?: CteOptions,
  ): NoInfer<QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs & Record<Name, object>>>;
  with(name: string, query: SubQueryBuilder | NativeQueryBuilder | RawQueryFragment, options?: CteOptions): any {
    return this.addCte(name, query, options);
  }

  /**
   * Adds a recursive Common Table Expression (CTE) to the query.
   * When a `QueryBuilder` is passed, its entity type is tracked for type-safe `from()`.
   *
   * @example
   * ```ts
   * const base = em.createQueryBuilder(Category).select('*').where({ parent: null });
   * const rec = em.createQueryBuilder(Category, 'c').select('c.*')
   *   .leftJoin('c.parent', 'ct', { id: sql.ref('c.parentId') });
   * const qb = em.createQueryBuilder(Category)
   *   .withRecursive('category_tree', base.unionAll(rec))
   *   .select('*')
   *   .from('category_tree', 'ct'); // entity type inferred as Category
   * ```
   */
  withRecursive<Name extends string, Q extends SubQueryBuilder>(
    name: Name,
    query: Q,
    options?: CteOptions,
  ): NoInfer<
    QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs & Record<Name, QueryBuilderEntity<Q>>>
  >;
  /**
   * Adds a recursive Common Table Expression (CTE) to the query using a `NativeQueryBuilder` or raw SQL fragment.
   * The CTE name is tracked but without entity type inference — use `from()` to query from it.
   */
  withRecursive<Name extends string>(
    name: Name,
    query: NativeQueryBuilder | RawQueryFragment,
    options?: CteOptions,
  ): NoInfer<QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs & Record<Name, object>>>;
  withRecursive(
    name: string,
    query: SubQueryBuilder | NativeQueryBuilder | RawQueryFragment,
    options?: CteOptions,
  ): any {
    return this.addCte(name, query, options, true);
  }

  private addCte(
    name: string,
    query: SubQueryBuilder | NativeQueryBuilder | RawQueryFragment,
    options?: CteOptions,
    recursive?: boolean,
  ): this {
    this.ensureNotFinalized();

    if (this.#state.ctes.some(cte => cte.name === name)) {
      throw new Error(`CTE with name '${name}' already exists`);
    }

    // Eagerly compile QueryBuilder to RawQueryFragment — later mutations to the sub-query won't be reflected
    const compiled = query instanceof QueryBuilder ? query.toRaw() : (query as NativeQueryBuilder | RawQueryFragment);
    this.#state.ctes.push({
      name,
      query: compiled,
      recursive,
      columns: options?.columns,
      materialized: options?.materialized,
      meta: query instanceof QueryBuilder ? query.mainAlias.meta : undefined,
    });
    return this;
  }

  clone(
    reset?: boolean | (keyof QBState<Entity>)[],
    preserve?: (keyof QBState<Entity>)[],
  ): QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
    const qb = new QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs>(
      this.#state.mainAlias!.entityName,
      this.metadata,
      this.driver,
      this.context,
      this.#state.mainAlias!.aliasName,
      this.connectionType,
      this.em,
    );

    if (reset !== true) {
      qb.#state = Utils.copy(this.#state);
      // CTEs contain NativeQueryBuilder instances that should not be deep-cloned
      qb.#state.ctes = this.#state.ctes.map(cte => ({ ...cte }));

      if (Array.isArray(reset)) {
        const fresh = QueryBuilder.createDefaultState<Entity>();
        for (const key of reset) {
          (qb.#state as any)[key] = (fresh as any)[key];
        }
      }
    } else if (preserve) {
      for (const key of preserve) {
        (qb.#state as any)[key] = Utils.copy((this.#state as any)[key]);
      }
    }

    qb.#state.finalized = false;
    qb.#query = undefined;
    qb.#helper = qb.createQueryBuilderHelper();
    qb.#abortOptions = this.#abortOptions;
    qb.#compiledMetas = this.#compiledMetas ??= new Set();

    return qb;
  }

  /**
   * Sets logger context for this query builder.
   */
  setLoggerContext(context: LoggingOptions & Dictionary): void {
    this.loggerContext = context as LoggingOptions;
  }

  /**
   * Gets logger context for this query builder.
   */
  getLoggerContext<T extends Dictionary & LoggingOptions = Dictionary>(): T {
    this.loggerContext ??= {};
    return this.loggerContext as T;
  }

  /**
   * Configures cancellation behavior for this query builder. The signal is forwarded to the
   * underlying database client; see {@apilink AbortQueryOptions} for the available strategies.
   */
  setAbortOptions(options: AbortQueryOptions | undefined): void {
    this.#abortOptions = options;
  }

  private fromVirtual<T extends object>(meta: EntityMetadata<T>): string {
    if (typeof meta.expression === 'string') {
      return `(${meta.expression}) as ${this.platform.quoteIdentifier(this.alias)}`;
    }

    const res = meta.expression!(this.em, this.#state.cond as any, {});

    if (typeof res === 'string') {
      return `(${res}) as ${this.platform.quoteIdentifier(this.alias)}`;
    }

    if (res instanceof QueryBuilder) {
      return `(${this.platform.quoteIdentifier(res.toRaw())}) as ${this.platform.quoteIdentifier(this.alias)}`;
    }

    if (isRaw(res)) {
      const query = this.platform.quoteIdentifier(res);
      return `(${query}) as ${this.platform.quoteIdentifier(this.alias)}`;
    }

    /* v8 ignore next */
    return res as unknown as string;
  }

  /**
   * Adds a join from a property object. Used internally for TPT joins where the property
   * is synthetic (not in entity.properties) but defined on metadata (e.g., tptParentProp).
   * The caller must create the alias first via createAlias().
   * @internal
   */
  addPropertyJoin(
    prop: EntityProperty,
    ownerAlias: string,
    alias: string,
    type: JoinType,
    path: string,
    schema?: string,
  ): string {
    schema ??= prop.targetMeta?.schema === '*' ? '*' : this.driver.getSchemaName(prop.targetMeta);
    const key = `[tpt]${ownerAlias}#${alias}`;
    this.#state.joins[key] =
      prop.kind === ReferenceKind.MANY_TO_ONE
        ? this.helper.joinManyToOneReference(prop, ownerAlias, alias, type, {}, schema)
        : this.helper.joinOneToReference(prop, ownerAlias, alias, type, {}, schema);
    this.#state.joins[key].path = path;
    return key;
  }

  private joinReference(
    field: string | RawQueryFragment | NativeQueryBuilder | QueryBuilder,
    alias: string,
    cond: Dictionary,
    type: JoinType,
    path?: string,
    schema?: string,
    subquery?: string,
  ): { prop: EntityProperty<Entity>; key: string } {
    this.ensureNotFinalized();

    if (typeof field === 'object') {
      const prop = {
        name: '__subquery__',
        kind: ReferenceKind.MANY_TO_ONE,
      } as EntityProperty;

      if (field instanceof QueryBuilder) {
        prop.type = Utils.className(field.mainAlias.entityName);
        prop.targetMeta = field.mainAlias.meta!;
        field = field.getNativeQuery();
      }

      const key = `${this.alias}.${prop.name}#${alias}`;
      const join = { prop, alias, type, cond, schema, ownerAlias: this.alias } as unknown as JoinOptions;

      // `sql.ref('...')` is a bare table/CTE reference, join it by name instead of wrapping it as a sub-query
      if (isRaw(field) && field.sql === '??' && field.params.length === 1) {
        join.table = String(field.params[0]);
      } else {
        join.subquery = this.platform.quoteIdentifier(isRaw(field) ? field : field.toRaw());
      }

      this.#state.joins[key] = join;

      return { prop, key };
    }

    if (!subquery && type.includes('lateral')) {
      throw new Error(`Lateral join can be used only with a sub-query.`);
    }

    const [fromAlias, fromField] = this.helper.splitField(field as EntityKey<Entity>);
    const q = (str: string) => `'${str}'`;

    if (!this.#state.aliases[fromAlias]) {
      throw new Error(
        `Trying to join ${q(fromField)} with alias ${q(fromAlias)}, but ${q(fromAlias)} is not a known alias. Available aliases are: ${Object.keys(this.#state.aliases).map(q).join(', ')}.`,
      );
    }

    const entityName = this.#state.aliases[fromAlias].entityName;
    const meta = this.metadata.get(entityName);
    const prop = meta.properties[fromField];

    if (!prop) {
      throw new Error(
        `Trying to join ${q(field)}, but ${q(fromField)} is not a defined relation on ${meta.className}.`,
      );
    }

    // For TPT inheritance, owning relations (M:1 and owning 1:1) may have FK columns in a parent table
    // Resolve the correct alias for the table that owns the FK column
    let ownerAlias = fromAlias;

    if (prop.kind === ReferenceKind.MANY_TO_ONE || (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner)) {
      if (meta.tptParent?.properties[fromField]) {
        // the parent table has no alias until it is joined
        this.ensureTPTJoins();
      }

      ownerAlias = this.helper.getTPTAliasForProperty(fromField, fromAlias);
    }

    this.createAlias(prop.targetMeta!.class, alias);
    cond = QueryHelper.processWhere({
      where: cond as FilterQuery<Entity>,
      entityName: this.mainAlias.entityName,
      metadata: this.metadata,
      platform: this.platform,
      aliasMap: this.getAliasMap(),
      aliased: [QueryType.SELECT, QueryType.COUNT].includes(this.type),
    })!;
    const criteriaNode = CriteriaNodeFactory.createNode<Entity>(this.metadata, prop.targetMeta!.class, cond);
    cond = criteriaNode.process(this as IQueryBuilder<Entity>, { ignoreBranching: true, alias });
    let aliasedName = `${fromAlias}.${prop.name}#${alias}`;
    path ??= `${Object.values(this.#state.joins).find(j => j.alias === fromAlias)?.path ?? meta.className}.${prop.name}`;

    if (prop.kind === ReferenceKind.ONE_TO_MANY) {
      this.#state.joins[aliasedName] = this.helper.joinOneToReference(prop, fromAlias, alias, type, cond, schema);
      this.#state.joins[aliasedName].path ??= path;
    } else if (prop.kind === ReferenceKind.MANY_TO_MANY) {
      let pivotAlias = alias;

      if (type !== JoinType.pivotJoin) {
        const oldPivotAlias = this.getAliasForJoinPath(path + '[pivot]');
        pivotAlias = oldPivotAlias ?? this.getNextAlias(prop.pivotEntity);
        aliasedName = `${fromAlias}.${prop.name}#${pivotAlias}`;
      }

      const joins = this.helper.joinManyToManyReference(prop, fromAlias, alias, pivotAlias, type, cond, path, schema);

      Object.assign(this.#state.joins, joins);
      this.createAlias(prop.pivotEntity, pivotAlias);
      this.#state.joins[aliasedName].path ??= path;
      aliasedName = Object.keys(joins)[1];
    } else if (prop.kind === ReferenceKind.ONE_TO_ONE) {
      this.#state.joins[aliasedName] = this.helper.joinOneToReference(prop, ownerAlias, alias, type, cond, schema);
      this.#state.joins[aliasedName].path ??= path;
    } else {
      // MANY_TO_ONE
      this.#state.joins[aliasedName] = this.helper.joinManyToOneReference(prop, ownerAlias, alias, type, cond, schema);
      this.#state.joins[aliasedName].path ??= path;
    }

    if (prop.targetMeta!.inheritanceType === 'tpt' && prop.targetMeta!.tptParent) {
      this.addTPTParentJoins(prop.targetMeta!, alias, path);
    }

    this.nestReferencedJoins(this.#state.joins[aliasedName]);

    return { prop, key: aliasedName };
  }

  /**
   * Walks the TPT inheritance chain of `leafMeta` and INNER JOINs each parent table.
   * Registers the parent aliases in `state.tptAlias` so column resolution finds them
   * when conditions reference parent-table columns.
   * @internal
   */
  addTPTParentJoins(leafMeta: EntityMetadata, leafAlias: string, basePath: string): void {
    let childAlias = leafAlias;
    let childMeta: EntityMetadata = leafMeta;

    while (childMeta.tptParent) {
      const parentMeta = childMeta.tptParent;
      const parentAlias = this.getNextAlias(parentMeta.className);
      this.createAlias(parentMeta.class, parentAlias);
      this.#state.tptAlias[`${leafAlias}:${parentMeta.className}`] = parentAlias;
      this.addPropertyJoin(
        childMeta.tptParentProp!,
        childAlias,
        parentAlias,
        JoinType.innerJoin,
        `${basePath}.[tpt]${childMeta.className}`,
      );
      childAlias = parentAlias;
      childMeta = parentMeta;
    }
  }

  protected prepareFields<T>(
    fields: InternalField<T>[],
    type: 'where' | 'groupBy' | 'sub-query' = 'where',
    schema?: string,
  ): (string | RawQueryFragment)[] {
    const ret: InternalField<T>[] = [];
    const getFieldName = (name: string, customAlias?: string) => {
      const alias = customAlias ?? (type === 'groupBy' ? null : undefined);
      return this.helper.mapper(name, this.type, undefined, alias, schema);
    };

    fields.forEach(originalField => {
      if (typeof originalField !== 'string') {
        ret.push(originalField);
        return;
      }

      // Strip 'as alias' suffix if present — the alias is passed to mapper at the end
      let field = originalField;
      let customAlias: string | undefined;
      const asMatch = FIELD_ALIAS_RE.exec(originalField);

      if (asMatch) {
        field = asMatch[1].trim();
        customAlias = asMatch[2];
      }

      // an aliased field is always a column, never a relation to expand, even when an FK column is named like its relation
      const join = customAlias
        ? undefined
        : Object.keys(this.#state.joins).find(k => field === k.substring(0, k.indexOf('#')));

      if (join && type === 'where') {
        ret.push(...(this.helper.mapJoinColumns(this.type, this.#state.joins[join]) as string[]));
        return;
      }

      const [a, f] = this.helper.splitField(field as EntityKey<T>);
      const prop = this.helper.getProperty(f, a);

      /* v8 ignore next */
      if (prop && [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(prop.kind)) {
        return;
      }

      // the joined strategy selects by column name, which can collide with the name of another property
      const shadowed =
        customAlias &&
        prop &&
        (prop.kind === ReferenceKind.EMBEDDED ||
          (customAlias.endsWith(`__${f}`) && (prop.persist === false || !prop.fieldNames.includes(f)))) &&
        (this.#state.aliases[a]?.meta ?? this.mainAlias.meta).props.some(
          p =>
            p !== prop &&
            p.persist !== false &&
            (p.kind !== ReferenceKind.EMBEDDED || p.object) &&
            p.fieldNames?.includes(f),
        );

      if (shadowed) {
        ret.push(raw('?? as ??', [`${a}.${f}`, customAlias]));
        return;
      }

      if (prop?.persist === false && !prop.embedded && !prop.formula && type === 'where') {
        return;
      }

      if (prop?.embedded || (prop?.kind === ReferenceKind.EMBEDDED && prop.object)) {
        const name = prop.formula ? prop.name : (prop.embeddedPath?.join('.') ?? prop.fieldNames[0]);
        const aliased = this.#state.aliases[a] ? `${a}.${name}` : name;
        ret.push(getFieldName(aliased, customAlias));
        return;
      }

      if (prop?.kind === ReferenceKind.EMBEDDED) {
        if (customAlias) {
          throw new Error(
            `Cannot use 'as ${customAlias}' alias on embedded property '${field}' because it expands to multiple columns. Alias individual fields instead (e.g. '${field}.propertyName as ${customAlias}').`,
          );
        }

        const nest = (prop: EntityProperty): void => {
          for (const childProp of Object.values(prop.embeddedProps)) {
            if (childProp.persist === false && !childProp.formula) {
              continue;
            }

            if (childProp.fieldNames && (childProp.kind !== ReferenceKind.EMBEDDED || childProp.object)) {
              const name = childProp.formula ? childProp.name : childProp.fieldNames[0];
              ret.push(getFieldName(this.#state.aliases[a] ? `${a}.${name}` : name));
            } else {
              nest(childProp);
            }
          }
        };

        nest(prop);
        return;
      }

      if (prop && prop.fieldNames.length > 1 && !prop.fieldNames.includes(f)) {
        if (customAlias) {
          throw new Error(
            `Cannot use 'as ${customAlias}' alias on '${field}' because it expands to multiple columns (${prop.fieldNames.join(', ')}).`,
          );
        }

        ret.push(...prop.fieldNames.map(f => getFieldName(f)));
        return;
      }

      ret.push(getFieldName(field, customAlias));
    });

    const requiresSQLConversion = this.mainAlias.meta.props.filter(
      p => p.hasConvertToJSValueSQL && p.persist !== false,
    );

    if (
      this.#state.flags.has(QueryFlag.CONVERT_CUSTOM_TYPES) &&
      (fields.includes('*') || fields.includes(`${this.mainAlias.aliasName}.*`)) &&
      requiresSQLConversion.length > 0
    ) {
      for (const p of requiresSQLConversion) {
        ret.push(this.helper.mapper(p.name, this.type));
      }
    }

    for (const f of Object.keys(this.#state.populateMap)) {
      if (type === 'where' && this.#state.joins[f]) {
        ret.push(...this.helper.mapJoinColumns(this.type, this.#state.joins[f]));
      }
    }

    return Utils.unique(ret) as string[];
  }

  /**
   * Resolves nested paths like `a.books.title` to their actual field references.
   * Auto-joins relations as needed and returns `{alias}.{field}`.
   * For embeddeds: navigates into flattened embeddeds to return the correct field name.
   */
  protected resolveNestedPath(field: string): string | string[] {
    if (typeof field !== 'string' || !field.includes('.')) {
      return field;
    }

    const parts = field.split('.');

    // Simple alias.property case - let prepareFields handle it
    if (parts.length === 2 && this.#state.aliases[parts[0]]) {
      return field;
    }

    // Start with root alias
    let currentAlias = parts[0];
    let currentMeta = this.#state.aliases[currentAlias]
      ? this.metadata.get(this.#state.aliases[currentAlias].entityName)
      : this.mainAlias.meta;

    // If first part is not an alias, it's a property of the main entity
    if (!this.#state.aliases[currentAlias]) {
      currentAlias = this.mainAlias.aliasName;
      parts.unshift(currentAlias);
    }

    // Walk through the path parts (skip the alias)
    for (let i = 1; i < parts.length; i++) {
      const propName = parts[i];
      const prop = (currentMeta.properties as Dictionary<EntityProperty>)[propName];

      if (!prop) {
        return field; // Unknown property, return as-is for raw SQL support
      }

      const isLastPart = i === parts.length - 1;

      // Handle embedded properties - navigate into flattened embeddeds
      if (prop.kind === ReferenceKind.EMBEDDED) {
        if (prop.object) {
          return `${currentAlias}.${propName}`;
        }

        // Navigate through remaining path to find the leaf property
        const remainingPath = parts.slice(i + 1);
        let embeddedProp: EntityProperty | undefined = prop;

        for (const part of remainingPath) {
          embeddedProp = embeddedProp?.embeddedProps?.[part];
          if (embeddedProp?.object && embeddedProp.fieldNames?.[0]) {
            return `${currentAlias}.${embeddedProp.fieldNames[0]}`;
          }
        }

        const name = embeddedProp?.formula ? embeddedProp.name : (embeddedProp?.fieldNames?.[0] ?? propName);
        return `${currentAlias}.${name}`;
      }

      // Handle relations - auto-join if not the last part
      if (
        prop.kind === ReferenceKind.MANY_TO_ONE ||
        prop.kind === ReferenceKind.ONE_TO_ONE ||
        prop.kind === ReferenceKind.ONE_TO_MANY ||
        prop.kind === ReferenceKind.MANY_TO_MANY
      ) {
        if (isLastPart) {
          return `${currentAlias}.${propName}`;
        }

        // Find existing join or create new one
        const joinPath = parts.slice(0, i + 1).join('.');
        const existingJoinKey = Object.keys(this.#state.joins).find(k => {
          const join = this.#state.joins[k];
          // Check by path or by key prefix (key format is `alias.field#joinAlias`)
          return join.path === joinPath || k.startsWith(`${currentAlias}.${propName}#`);
        });

        let joinAlias: string;
        if (existingJoinKey) {
          joinAlias = this.#state.joins[existingJoinKey].alias;
        } else {
          joinAlias = this.getNextAlias(prop.targetMeta?.className ?? propName);
          this.join(`${currentAlias}.${propName}` as any, joinAlias, {}, JoinType.leftJoin);
        }

        currentAlias = joinAlias;
        currentMeta = prop.targetMeta!;
        continue;
      }

      // Scalar property - return it (if not last part, it's an invalid path but let SQL handle it)
      return `${currentAlias}.${propName}`;
    }

    return field;
  }

  protected init(type: QueryType, data?: any, cond?: any): this {
    this.ensureNotFinalized();
    this.#state.type = type;

    if ([QueryType.UPDATE, QueryType.DELETE].includes(type) && Utils.hasObjectKeys(this.#state.cond)) {
      throw new Error(
        `You are trying to call \`qb.where().${type.toLowerCase()}()\`. Calling \`qb.${type.toLowerCase()}()\` before \`qb.where()\` is required.`,
      );
    }

    if (!this.helper.isTableNameAliasRequired(type)) {
      this.#state.fields = undefined;
    }

    if (data) {
      if (Utils.isEntity(data)) {
        data = this.em?.getComparator().prepareEntity(data as Entity) ?? serialize(data as Entity);
      }

      this.#state.data = this.helper.processData(data, this.#state.flags.has(QueryFlag.CONVERT_CUSTOM_TYPES), false);
    }

    if (cond) {
      this.where(cond);
    }

    return this;
  }

  private getQueryBase(processVirtualEntity: boolean): NativeQueryBuilder {
    const qb = this.platform.createNativeQueryBuilder().setFlags(this.#state.flags);
    const { subQuery, aliasName, entityName, meta, rawTableName } = this.mainAlias;
    const requiresAlias =
      this.#state.finalized && (this.#state.explicitAlias || this.helper.isTableNameAliasRequired(this.type));
    const alias = requiresAlias ? aliasName : undefined;
    const schema = this.getSchema(this.mainAlias);
    const tableName = rawTableName
      ? rawTableName
      : subQuery instanceof NativeQueryBuilder
        ? subQuery.as(aliasName)
        : subQuery
          ? raw(`(${subQuery.sql}) as ${this.platform.quoteIdentifier(aliasName)}`, subQuery.params)
          : this.helper.getTableName(entityName);
    const joinSchema = this.#state.schema ?? this.em?.schema ?? schema;
    const schemaOverride = this.#state.schema ?? this.em?.schema;

    if (meta.virtual && processVirtualEntity) {
      qb.from(raw(this.fromVirtual(meta)), { indexHint: this.#state.indexHint });
    } else {
      qb.from(tableName, {
        schema: rawTableName ? undefined : schema,
        alias,
        indexHint: this.#state.indexHint,
      });
    }

    switch (this.type) {
      case QueryType.SELECT:
        qb.select(this.prepareFields(this.#state.fields!, 'where', schema));

        if (this.#state.distinctOn) {
          qb.distinctOn(this.prepareFields(this.#state.distinctOn, 'where', schema) as string[]);
        } else if (this.#state.flags.has(QueryFlag.DISTINCT)) {
          qb.distinct();
        }

        this.helper.processJoins(qb, this.#state.joins, joinSchema, schemaOverride);
        break;
      case QueryType.COUNT: {
        const fields = this.#state.fields!.map(f =>
          this.helper.mapper(f as string, this.type, undefined, undefined, schema),
        );
        qb.count(fields, this.#state.flags.has(QueryFlag.DISTINCT));

        if (this.#state.distinctOn && this.#state.flags.has(QueryFlag.DISTINCT)) {
          qb.distinctOn(this.prepareFields(this.#state.distinctOn, 'where', schema) as string[]);
        }

        this.helper.processJoins(qb, this.#state.joins, joinSchema, schemaOverride);
        break;
      }
      case QueryType.INSERT:
        if (this.#state.insertSubQuery) {
          const columns = this.resolveInsertFromColumns();
          const compiled = this.#state.insertSubQuery.toQuery();
          qb.insertSelect(columns, raw(compiled.sql, compiled.params));
        } else {
          qb.insert(this.#state.data!);
        }

        break;
      case QueryType.UPDATE:
        qb.update(this.#state.data!);
        this.helper.processJoins(qb, this.#state.joins, joinSchema, schemaOverride);
        this.helper.updateVersionProperty(qb, this.#state.data!);
        break;
      case QueryType.DELETE:
        qb.delete();
        break;
      case QueryType.TRUNCATE:
        qb.truncate();
        break;
    }

    return qb;
  }

  /**
   * Resolves the INSERT column list for `insertFrom()`.
   *
   * Tier 1: Explicit `insertColumns` from `options.columns` → map property names to field names
   * Tier 2: Source QB has explicit select fields → derive from those
   * Tier 3: Derive from target entity metadata (all cloneable columns), auto-populate source select
   */
  private resolveInsertFromColumns(): string[] {
    const meta = this.mainAlias.meta;
    const subQuery = this.#state.insertSubQuery!;

    // Tier 1: explicit columns
    if (this.#state.insertColumns?.length) {
      return this.#state.insertColumns.flatMap(col => {
        const prop = meta?.properties[col as EntityKey<Entity>];
        return prop?.fieldNames ?? [col];
      });
    }

    // Tier 2: source QB has explicit select fields
    const sourceFields = subQuery.state.fields;
    if (sourceFields && subQuery.state.type === QueryType.SELECT) {
      return sourceFields
        .filter((field: any) => typeof field === 'string' || isRaw(field))
        .flatMap((field: any) => {
          if (typeof field === 'string') {
            // Strip alias prefix like 'a0.'
            const bare = field.replace(/^\w+\./, '');
            const prop = meta?.properties[bare as EntityKey<Entity>];
            return prop?.fieldNames ?? [bare];
          }

          // RawQueryFragment with alias: raw('...').as('name')
          const alias = String(field.params[field.params.length - 1]);
          const prop = meta?.properties[alias as EntityKey<Entity>];
          return prop?.fieldNames ?? [alias];
        });
    }

    // Tier 3: derive from metadata — all cloneable columns
    const cloneableProps = this.driver.getCloneableProps(meta!);
    const selectFields: (string | RawQueryFragment)[] = [];
    const columns: string[] = [];

    for (const prop of cloneableProps) {
      for (const fieldName of prop.fieldNames) {
        columns.push(fieldName);
        selectFields.push(fieldName);
      }
    }

    // Auto-populate source select with matching fields
    if (!sourceFields) {
      subQuery.select(selectFields as any);
    }

    return columns;
  }

  private applyDiscriminatorCondition(): void {
    const meta = this.mainAlias.meta;

    if (meta.root.inheritanceType !== 'sti' || !meta.discriminatorValue) {
      return;
    }

    this.andWhere({ [meta.root.discriminatorColumn!]: this.helper.getDiscriminatorCondition(meta) } as any);
  }

  /**
   * Ensures TPT joins are applied. Can be called early before finalize() to populate
   * the _tptAlias map for use in join resolution. Safe to call multiple times.
   * @internal
   */
  ensureTPTJoins(): void {
    this.applyTPTJoins();
  }

  /**
   * For TPT (Table-Per-Type) inheritance: INNER JOINs parent tables.
   * When querying a child entity, we need to join all parent tables.
   * Field selection is handled separately in addTPTParentFields().
   */
  private applyTPTJoins(): void {
    const meta = this.mainAlias.meta;

    if (
      meta?.inheritanceType !== 'tpt' ||
      !meta.tptParent ||
      ![QueryType.SELECT, QueryType.COUNT].includes(this.type)
    ) {
      return;
    }

    if (this.#state.tptJoinsApplied) {
      return;
    }
    this.#state.tptJoinsApplied = true;

    let childMeta: EntityMetadata = meta;
    let childAlias = this.mainAlias.aliasName;

    while (childMeta.tptParent) {
      const parentMeta = childMeta.tptParent;
      const parentAlias = this.getNextAlias(parentMeta.className);
      this.createAlias(parentMeta.class, parentAlias);
      this.#state.tptAlias[parentMeta.className] = parentAlias;

      this.addPropertyJoin(
        childMeta.tptParentProp!,
        childAlias,
        parentAlias,
        JoinType.innerJoin,
        `[tpt]${childMeta.className}`,
      );

      childMeta = parentMeta;
      childAlias = parentAlias;
    }
  }

  /**
   * For TPT inheritance: adds field selections from parent tables.
   */
  private addTPTParentFields(): void {
    const meta = this.mainAlias.meta;

    if (
      meta?.inheritanceType !== 'tpt' ||
      !meta.tptParent ||
      ![QueryType.SELECT, QueryType.COUNT].includes(this.type)
    ) {
      return;
    }

    if (!this.#state.fields?.includes('*') && !this.#state.fields?.includes(`${this.mainAlias.aliasName}.*`)) {
      return;
    }

    let parentMeta: EntityMetadata<Entity> | undefined = meta.tptParent;
    while (parentMeta) {
      const parentAlias = this.#state.tptAlias[parentMeta.className];
      if (parentAlias) {
        const schema = parentMeta.schema === '*' ? '*' : this.driver.getSchemaName(parentMeta);
        parentMeta
          // inherited formulas are selected on the main alias in `finalize()`
          .ownProps!.filter(prop => !prop.formula && this.platform.shouldHaveColumn(prop, []))
          .forEach(prop =>
            this.#state.fields!.push(...this.driver.mapPropToFieldNames(this, prop, parentAlias, parentMeta!, schema)),
          );
      }
      parentMeta = parentMeta.tptParent;
    }
  }

  /**
   * For TPT polymorphic queries: LEFT JOINs all child tables when querying a TPT base class.
   * Adds discriminator and child fields to determine and load the concrete type.
   */
  private applyTPTPolymorphicJoins(): void {
    const meta = this.mainAlias.meta;

    const descendants = meta?.allTPTDescendants;

    if (!descendants?.length || ![QueryType.SELECT, QueryType.COUNT].includes(this.type)) {
      return;
    }

    if (!this.#state.fields?.includes('*') && !this.#state.fields?.includes(`${this.mainAlias.aliasName}.*`)) {
      return;
    }

    // LEFT JOIN each descendant table
    for (const childMeta of descendants) {
      const childAlias = this.getNextAlias(childMeta.className);
      this.createAlias(childMeta.class, childAlias);
      this.#state.tptAlias[childMeta.className] = childAlias;

      this.addPropertyJoin(
        childMeta.tptInverseProp!,
        this.mainAlias.aliasName,
        childAlias,
        JoinType.leftJoin,
        `[tpt]${meta.className}`,
      );
    }

    this.driver.registerTPTAncestorAliases(this, meta, this.mainAlias.aliasName, this.#state.tptAlias);

    for (const childMeta of descendants) {
      const childAlias = this.#state.tptAlias[childMeta.className];
      // Add child fields
      const schema = childMeta.schema === '*' ? '*' : this.driver.getSchemaName(childMeta);
      childMeta
        .ownProps!.filter(prop => !prop.primary && this.platform.shouldHaveColumn(prop, []))
        .forEach(prop =>
          this.#state.fields!.push(
            ...(this.driver.mapPropToFieldNames(this, prop, childAlias, childMeta, schema) as Field<Entity>[]),
          ),
        );
    }

    // Add computed discriminator (CASE WHEN to determine concrete type)
    // descendants is pre-sorted by depth (deepest first) during discovery
    if (meta.root.tptDiscriminatorColumn) {
      this.#state.fields.push(
        this.driver.buildTPTDiscriminatorExpression(meta, descendants, this.#state.tptAlias, this.mainAlias.aliasName),
      );
    }
  }

  private finalize(): void {
    if (this.#state.finalized) {
      return;
    }

    if (!this.#state.type) {
      this.select('*');
    }

    const meta = this.mainAlias.meta as EntityMetadata<Entity>;
    this.applyDiscriminatorCondition();
    this.applyTPTJoins();
    this.addTPTParentFields();
    this.applyTPTPolymorphicJoins();
    this.processPopulateHint();
    this.processNestedJoins();

    if (meta && (this.#state.fields?.includes('*') || this.#state.fields?.includes(`${this.mainAlias.aliasName}.*`))) {
      const schema = this.getSchema(this.mainAlias);

      // Per-column entries are unquoted (meant for `quote`), while `toString()` yields the quoted alias for plain template literals
      const quotedMainAlias = this.platform.quoteIdentifier(this.mainAlias.aliasName).toString();
      let columns: FormulaColumns<Entity> | undefined;

      meta.props
        .filter(prop => prop.formula && (!prop.lazy || this.#state.flags.has(QueryFlag.INCLUDE_LAZY_FORMULAS)))
        .map(prop => {
          // For TPT, use helper to resolve correct alias per property (inherited props use parent alias)
          columns ??= meta.createColumnMappingObject(
            p => this.helper.getTPTAliasForProperty(p.name, this.mainAlias.aliasName),
            quotedMainAlias,
          );
          const aliased = this.platform.quoteIdentifier(prop.fieldNames[0]);
          const table = this.helper.createFormulaTable(quotedMainAlias, meta, schema);
          return `${this.driver.evaluateFormula(prop.formula!, columns, table)} as ${aliased}`;
        })
        .filter(
          field =>
            !this.#state.fields!.some(f => {
              if (isRaw(f)) {
                return f.sql === field && f.params.length === 0;
              }

              return f === field;
            }),
        )
        .forEach(field => this.#state.fields!.push(raw(field)));
    }

    if (this.#state.data) {
      this.#state.data = QueryHelper.processObjectParams(this.#state.data);
    }

    this.#state.cond = QueryHelper.processObjectParams(this.#state.cond);
    this.#state.having = QueryHelper.processObjectParams(this.#state.having);

    // automatically enable paginate flag when we detect to-many joins, but only if there is no `group by` clause
    if (
      !this.#state.flags.has(QueryFlag.DISABLE_PAGINATE) &&
      this.#state.groupBy.length === 0 &&
      this.hasToManyJoins()
    ) {
      this.#state.flags.add(QueryFlag.PAGINATE);
    }

    if (
      meta &&
      !meta.virtual &&
      this.#state.flags.has(QueryFlag.PAGINATE) &&
      !this.#state.flags.has(QueryFlag.DISABLE_PAGINATE) &&
      (this.#state.limit! > 0 || this.#state.offset! > 0)
    ) {
      this.wrapPaginateSubQuery(meta);
    }

    if (this.#state.partitionLimit) {
      this.preparePartitionLimit();
    }

    if (
      meta &&
      (this.#state.flags.has(QueryFlag.UPDATE_SUB_QUERY) || this.#state.flags.has(QueryFlag.DELETE_SUB_QUERY))
    ) {
      this.wrapModifySubQuery(meta);
    }

    this.#state.finalized = true;
  }

  /** @internal */
  processPopulateHint(): void {
    if (this.#state.populateHintFinalized) {
      return;
    }

    const meta = this.mainAlias.meta as EntityMetadata<Entity>;

    if (meta && this.#state.flags.has(QueryFlag.AUTO_JOIN_ONE_TO_ONE_OWNER)) {
      const relationsToPopulate = this.#state.populate.map(({ field }) => field);
      meta.relations
        .filter(
          prop =>
            prop.kind === ReferenceKind.ONE_TO_ONE &&
            !prop.owner &&
            !relationsToPopulate.includes(prop.name) &&
            !relationsToPopulate.includes(`${prop.name}:ref` as any),
        )
        .map(prop => ({ field: `${prop.name}:ref` as any }))
        .forEach(item => this.#state.populate.push(item));
    }

    this.#state.populate.forEach(({ field }) => {
      const [fromAlias, fromField] = this.helper.splitField(field);
      const aliasedField = `${fromAlias}.${fromField}`;
      const join = Object.keys(this.#state.joins).find(k => `${aliasedField}#${this.#state.joins[k].alias}` === k);

      if (join && this.#state.joins[join] && this.helper.isOneToOneInverse(fromField)) {
        this.#state.populateMap[join] = this.#state.joins[join].alias;
        return;
      }

      if (meta && this.helper.isOneToOneInverse(fromField)) {
        const prop = meta.properties[fromField];
        const alias = this.getNextAlias(prop.pivotEntity ?? prop.targetMeta!.class);
        const aliasedName = `${fromAlias}.${prop.name}#${alias}`;
        this.#state.joins[aliasedName] = this.helper.joinOneToReference(
          prop,
          this.mainAlias.aliasName,
          alias,
          JoinType.leftJoin,
        );
        this.#state.joins[aliasedName].path =
          `${Object.values(this.#state.joins).find(j => j.alias === fromAlias)?.path ?? meta.className}.${prop.name}`;
        this.#state.populateMap[aliasedName] = this.#state.joins[aliasedName].alias;
        this.createAlias(prop.targetMeta!.class, alias);
      }
    });

    this.processPopulateWhere(false);
    this.processPopulateWhere(true);
    this.#state.populateHintFinalized = true;
  }

  private processPopulateWhere(filter: boolean) {
    const value = filter ? this.#state.populateFilter : this.#state.populateWhere;

    if (value == null || value === PopulateHint.ALL) {
      return;
    }

    let joins = Object.values(this.#state.joins);

    for (const join of joins) {
      join.cond_ ??= join.cond;
      join.cond = { ...join.cond };
    }

    if (typeof value === 'object') {
      const cond = CriteriaNodeFactory.createNode<Entity>(this.metadata, this.mainAlias.entityName, value).process(
        this as IQueryBuilder<Entity>,
        { matchPopulateJoins: true, ignoreBranching: true, preferNoBranch: true, filter },
      );
      // there might be new joins created by processing the `populateWhere` object
      joins = Object.values(this.#state.joins);
      this.mergeOnConditions(joins, cond, filter);
    }
  }

  private mergeOnConditions(joins: JoinOptions[], cond: Dictionary, filter: boolean, op?: string) {
    for (const k of Object.keys(cond)) {
      const notAlias = k === '$not' ? this.getNotConditionAlias(cond[k], joins) : undefined;

      if (k === '$not' && !notAlias) {
        // splitting a `$not` across joins would drop the negation, so it is kept intact on their common ancestor join
        this.mergeFilterOrCondition([{ $not: cond[k] }], joins);
        continue;
      }

      if (Utils.isOperator(k) && !notAlias) {
        if (Array.isArray(cond[k])) {
          if (k === '$or' && !this.canDistributeOrBranches(cond[k], joins)) {
            // entity filters have no other sink, so their `$or` is kept intact on the outermost targeted join instead
            if (filter) {
              this.mergeFilterOrCondition(cond[k], joins);
            }

            continue;
          }

          cond[k].forEach((c: Dictionary) => this.mergeOnConditions(joins, c, filter, k));
        }

        /* v8 ignore next */
        this.mergeOnConditions(joins, cond[k], filter, k);
      }

      const alias = notAlias ?? this.helper.splitField(k as EntityKey<Entity>)[0];
      const join = joins.find(j => j.alias === alias);

      if (join) {
        const parentJoin = joins.find(j => j.alias === join.ownerAlias);

        // https://stackoverflow.com/a/56815807/3665878
        if (parentJoin && !filter) {
          const nested = (parentJoin.nested ??= new Set());
          join.type =
            join.type === JoinType.innerJoin ||
            [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(parentJoin.prop.kind)
              ? JoinType.nestedInnerJoin
              : JoinType.nestedLeftJoin;
          nested.add(join);
        }

        if (join.cond[k]) {
          /* v8 ignore next */
          join.cond = { [op ?? '$and']: [join.cond, { [k]: cond[k] }] };
        } else if (op === '$or') {
          join.cond.$or ??= [];
          join.cond.$or.push({ [k]: cond[k] });
        } else {
          join.cond = { ...join.cond, [k]: cond[k] };
        }

        this.nestReferencedJoins(join);
      }
    }
  }

  /**
   * `$not` can be moved to a join's `on` clause as a whole only when all of its conditions target that join.
   */
  private getNotConditionAlias(cond: Dictionary, joins: JoinOptions[]): string | undefined {
    const aliases = this.getOrBranchAliases([cond]);
    const [alias] = aliases;

    return aliases.size === 1 && joins.some(j => j.alias === alias) ? alias : undefined;
  }

  /**
   * `$or` branches can be moved to a join's `on` clause only when they all target that same join
   * and stay flat — a partial `$or` in the `on` clause would drop rows matching a sibling branch,
   * and nested operators cannot be preserved inside a distributed disjunction, as `mergeOnConditions`
   * would flatten them into `and` conjuncts.
   */
  private canDistributeOrBranches(branches: Dictionary[], joins: JoinOptions[]): boolean {
    const aliases = this.getOrBranchAliases(branches);
    const targeted = joins.filter(j => aliases.has(j.alias));
    // raw fragments (symbol keys) can reference any alias
    const flat = branches.every(branch =>
      Utils.getObjectQueryKeys(branch).every(k => !RawQueryFragment.isKnownFragmentSymbol(k) && !Utils.isOperator(k)),
    );

    return aliases.size === 1 && targeted.length === 1 && flat;
  }

  private getOrBranchAliases(branches: Dictionary[]): Set<string> {
    const aliases = new Set<string>();
    const collectAliases = (cond: Dictionary) => {
      for (const k of Object.keys(cond)) {
        if (Utils.isOperator(k)) {
          Utils.asArray(cond[k]).forEach((c: Dictionary) => collectAliases(c));
        } else {
          aliases.add(this.helper.splitField(k as EntityKey<Entity>)[0]);
        }
      }
    };
    branches.forEach(collectAliases);

    return aliases;
  }

  /**
   * A condition that cannot be distributed (an entity filter's `$or`, or a `$not` spanning several joins)
   * is applied intact to the `on` clause of the outermost join common to all targeted joins, nesting
   * the targeted joins under it so the clause can reference their aliases.
   */
  private mergeFilterOrCondition(branches: Dictionary[], joins: JoinOptions[]): void {
    const aliases = this.getOrBranchAliases(branches);
    const chainOf = (join: JoinOptions): JoinOptions[] => {
      const parent = joins.find(j => j.alias === join.ownerAlias);
      return parent ? [join, ...chainOf(parent)] : [join];
    };
    // chains go from each targeted join up to its root, so the first join present in all of them is the outermost common one
    const chains = joins.filter(j => aliases.has(j.alias)).map(chainOf);
    const anchor = chains[0]?.find(a => chains.every(chain => chain.includes(a)));

    /* v8 ignore next 3 */
    if (!anchor) {
      return;
    }

    for (const chain of chains) {
      // nest the chain below the anchor, so the anchor's `on` clause can reference the nested aliases
      for (let i = 0; chain[i] !== anchor; i++) {
        const nested = (chain[i + 1].nested ??= new Set());

        if (!nested.has(chain[i])) {
          chain[i].type = chain[i].type === JoinType.innerJoin ? JoinType.nestedInnerJoin : JoinType.nestedLeftJoin;
          nested.add(chain[i]);
        }
      }
    }

    anchor.cond = anchor.cond.$or ? { $and: [anchor.cond, { $or: branches }] } : { ...anchor.cond, $or: branches };
  }

  /**
   * When adding an inner join on a left joined relation, we need to nest them,
   * otherwise the inner join could discard rows of the root table.
   */
  private processNestedJoins() {
    if (this.#state.flags.has(QueryFlag.DISABLE_NESTED_INNER_JOIN)) {
      return;
    }

    const joins = Object.values(this.#state.joins);
    const lookupParentGroup = (j: JoinOptions): Set<JoinOptions> | undefined => {
      return j.nested ?? (j.parent ? lookupParentGroup(j.parent) : undefined);
    };

    for (const join of joins) {
      if (join.type === JoinType.innerJoin) {
        join.parent = joins.find(j => j.alias === join.ownerAlias);

        // https://stackoverflow.com/a/56815807/3665878
        if (join.parent?.type === JoinType.leftJoin || join.parent?.type === JoinType.nestedLeftJoin) {
          const nested = (join.parent.nested ??= new Set());
          join.type = join.type === JoinType.innerJoin ? JoinType.nestedInnerJoin : JoinType.nestedLeftJoin;
          nested.add(join);
        } else if (join.parent?.type === JoinType.nestedInnerJoin) {
          const group = lookupParentGroup(join.parent);
          const nested = group ?? (join.parent.nested ??= new Set());
          join.type = join.type === JoinType.innerJoin ? JoinType.nestedInnerJoin : JoinType.nestedLeftJoin;
          nested.add(join);
        }
      }
    }
  }

  private hasToManyJoins(): boolean {
    return Object.values(this.#state.joins).some(join => {
      return [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(join.prop.kind);
    });
  }

  /**
   * Whether a join can match more than one row per root row. Only owning to-one joins target a unique key; inverse 1:1
   * relies on an unenforced unique FK, and sub-query or table reference joins match arbitrary rows.
   */
  private canRepeatRootRows(): boolean {
    return Object.values(this.#state.joins).some(join => {
      const { kind, owner, name } = join.prop;
      const uniqueTarget = kind === ReferenceKind.MANY_TO_ONE || (kind === ReferenceKind.ONE_TO_ONE && owner);
      return !uniqueTarget || join.subquery != null || name === '__subquery__';
    });
  }

  /**
   * Resolves a `persist: false` virtual field referenced in `orderBy` (e.g. `qb.as('reviewCount')` or a
   * `raw()` fragment aliased in the select) to the alias and SQL expression it was selected under. The
   * alias is used to order the outer query; the raw expression is inlined into `min(...)` inside the
   * pagination sub-query, where dialects like PostgreSQL cannot reference a select alias.
   */
  protected resolveVirtualField(propName: string, fieldName: string): { alias: string; expr: string } | undefined {
    const field = this.#state.fields?.find(f => {
      if (f instanceof NativeQueryBuilder) {
        const as = (f as any)[VirtualFieldAlias];
        return as === propName || as === fieldName;
      }

      // not perfect, but should work most of the time, ideally we should check only the alias (`... as alias`)
      return isRaw(f) && (f.sql.includes(propName) || f.sql.includes(fieldName));
    });

    if (field instanceof NativeQueryBuilder) {
      const alias = (field as any)[VirtualFieldAlias] as string;
      const rendered = this.platform.quoteIdentifier(field.toRaw());
      // strip the known trailing alias via the platform quoting, so it works on every dialect (mssql uses `[...]`)
      const suffix = ` as ${this.platform.quoteIdentifier(alias)}`;
      return { alias, expr: rendered.endsWith(suffix) ? rendered.slice(0, -suffix.length) : rendered };
    }

    if (isRaw(field)) {
      const compiled = this.platform.quoteIdentifier(field);
      const close = compiled[compiled.length - 1];
      const open = close === ']' ? '[' : close === '"' ? '"' : close === '`' ? '`' : undefined;
      // scan back for the trailing `as <quoted alias>` (linear, avoids regex backtracking on user SQL)
      const start = open ? compiled.lastIndexOf(open, compiled.length - 2) : -1;

      if (start >= 4 && compiled.slice(start - 4, start) === ' as ') {
        return { alias: compiled.slice(start + 1, -1).replaceAll('\\?', '?'), expr: compiled.slice(0, start - 4) };
      }

      return { alias: fieldName, expr: compiled };
    }

    return undefined;
  }

  /**
   * Rewrites `orderBy` keys that reference a `persist: false` virtual field selected via `qb.as(alias)` so
   * they point at the actual select alias. The mapper would otherwise resolve such a key to the property's
   * naming-strategy column name, which does not exist when the alias literal differs (e.g. `reviewCount`).
   */
  private rewriteVirtualFieldOrderBy(orderBy: FlatQueryOrderMap[]): FlatQueryOrderMap[] {
    // only aliased sub-queries (`qb.as(...)`) or `raw()` fragments can back a virtual field, skip otherwise
    if (!this.#state.fields?.some(f => f instanceof NativeQueryBuilder || isRaw(f))) {
      return orderBy;
    }

    return orderBy.map(orderMap => {
      const out: FlatQueryOrderMap = {};

      for (const key of Utils.getObjectQueryKeys(orderMap)) {
        const direction = (orderMap as Dictionary)[key as any];

        if (!RawQueryFragment.isKnownFragmentSymbol(key)) {
          const [a, f] = this.helper.splitField<Entity>(key as EntityKey<Entity>);
          const prop = this.helper.getProperty(f, a);

          if (prop?.persist === false && !prop.formula && !prop.embedded) {
            const fieldName = this.helper.mapper(key, this.type, undefined, null) as string;
            const virtual = this.resolveVirtualField(f, fieldName);

            if (virtual) {
              (out as Dictionary)[raw(this.platform.quoteIdentifier(virtual.alias)) as any] = direction;
              continue;
            }
          }
        }

        (out as Dictionary)[key as any] = direction;
      }

      return out;
    });
  }

  /** Each root entity takes the position of its first row, which is the highest value when sorting `desc`. */
  protected getPaginateOrderExpression(column: string, direction: unknown, prop?: EntityProperty): string {
    // cursor conditions compare the raw values, so the page has to be picked by them too
    const expr =
      prop?.customOrder && !this.#state.cursorPagination
        ? this.platform.generateCustomOrder(column, prop.customOrder)
        : `${column}${this.platform.castColumn(prop)}`;

    return `${/^(desc|-1)/i.test(`${direction}`) ? 'max' : 'min'}(${expr})`;
  }

  protected wrapPaginateSubQuery(meta: EntityMetadata): void {
    const schema = this.getSchema(this.mainAlias);
    const pks = this.prepareFields(meta.primaryKeys, 'sub-query', schema) as string[];
    const subQuery = this.clone(['orderBy', 'fields', 'lockMode', 'lockTables'])
      .select(pks as any)
      .groupBy(pks as any)
      .limit(this.#state.limit);

    // revert the on conditions added via populateWhere, we want to apply those only once
    for (const join of Object.values(subQuery.#state.joins)) {
      if (join.cond_) {
        join.cond = join.cond_;
      }
    }

    if (this.#state.offset) {
      subQuery.offset(this.#state.offset);
    }

    if (this.#state.orderBy.length > 0) {
      const orderBy = [];

      for (const orderMap of this.#state.orderBy) {
        // a composite FK key holds several columns, each needs its own `min()`
        const entries = Utils.getObjectQueryKeys(orderMap).flatMap(key => {
          const fields = RawQueryFragment.isKnownFragmentSymbol(key) ? [key] : Utils.splitPrimaryKeys(key);
          return fields.map(field => [field, orderMap[key as EntityKey<Entity>]] as const);
        });

        for (const [field, direction] of entries) {
          if (RawQueryFragment.isKnownFragmentSymbol(field)) {
            orderBy.push({ [field]: direction });
            continue;
          }

          const [a, f] = this.helper.splitField<Entity>(field);
          const prop = this.helper.getProperty(f, a);
          const fieldName = this.helper.mapper(field, this.type, prop?.nullable ? null : undefined, null);

          // virtual fields (e.g. `qb.as(...)`) have no column to reference inside `min()`; inline their
          // expression instead, as a select alias is not resolvable there on some dialects (e.g. PostgreSQL)
          const virtual =
            (!prop || prop.persist === false) &&
            !prop?.embedded &&
            !prop?.formula &&
            !prop?.hasConvertToJSValueSQL &&
            !pks.includes(fieldName)
              ? this.resolveVirtualField(f, fieldName)
              : undefined;
          const expr = virtual ? virtual.expr : this.platform.quoteIdentifier(fieldName);
          orderBy.push({ [raw(this.getPaginateOrderExpression(expr, direction, prop))]: direction });
        }
      }

      subQuery.orderBy(orderBy);
    }

    subQuery.#state.finalized = true;
    // the rows are already unique thanks to the `group by`, and some dialects can't order a distinct query by `min()`
    const innerQuery = subQuery
      .as(this.mainAlias.aliasName)
      .clear('select')
      .clear('distinct')
      .clear('distinctOn')
      .select(pks);

    // multiple sub-queries are needed to get around mysql limitations with order by + limit + where in + group by (o.O)
    // https://stackoverflow.com/questions/17892762/mysql-this-version-of-mysql-doesnt-yet-support-limit-in-all-any-some-subqu
    const subSubQuery = this.platform.createNativeQueryBuilder();
    subSubQuery.select(pks).from(innerQuery);
    this.#state.limit = undefined;
    this.#state.offset = undefined;

    // Save the original WHERE conditions before pruning joins
    const originalCond = this.#state.cond;
    const populatePaths = this.getPopulatePaths();

    if (!this.#state.fields!.some(field => isRaw(field))) {
      this.pruneJoinsForPagination();
    }

    // Transfer WHERE conditions to ORDER BY joins (GH #6160)
    this.transferConditionsForOrderByJoins(meta, originalCond, populatePaths);

    const { sql, params } = subSubQuery.compile();
    (this.select(this.#state.fields as any).where as any)({
      [Utils.getPrimaryKeyHash(meta.primaryKeys)]: { $in: raw(sql, params) },
    });
  }

  /**
   * Wraps the inner query (which has ROW_NUMBER in SELECT) with an outer query
   * that filters by the __rn column to apply per-parent limiting.
   */
  protected wrapPartitionLimitSubQuery(innerQb: NativeQueryBuilder): NativeQueryBuilder {
    const { limit, offset = 0 } = this.#state.partitionLimit!;
    const rnCol = this.platform.quoteIdentifier('__rn');

    innerQb.as(this.mainAlias.aliasName);

    const outerQb = this.platform.createNativeQueryBuilder();
    outerQb.select('*').from(innerQb);
    outerQb.where(`${rnCol} > ? and ${rnCol} <= ?`, [offset, offset + limit]);
    outerQb.orderBy(rnCol);

    return outerQb;
  }

  /**
   * Adds ROW_NUMBER() OVER (PARTITION BY ...) to the SELECT list and prepares
   * the query state for per-parent limiting. The actual wrapping into a subquery
   * with __rn filtering happens in getNativeQuery().
   */
  protected preparePartitionLimit(): void {
    const { partitionBy } = this.#state.partitionLimit!;

    // `partitionBy` is always a declared property name, so mapper returns a string here.
    const partitionCol = this.helper.mapper(partitionBy, this.type, undefined, null) as string;
    const quotedPartition = partitionCol
      .split('.')
      .map(e => this.platform.quoteIdentifier(e))
      .join('.');

    const queryOrder = this.helper.getQueryOrder(
      this.type,
      this.#state.orderBy as FlatQueryOrderMap[],
      this.#state.populateMap,
      this.#state.collation,
    );
    const orderBySql = queryOrder.length > 0 ? Utils.unique(queryOrder).join(', ') : quotedPartition;

    const rnAlias = this.platform.quoteIdentifier('__rn');
    this.#state.fields!.push(
      raw(`row_number() over (partition by ${quotedPartition} order by ${orderBySql}) as ${rnAlias}`),
    );

    // Moved into the OVER clause; outer query re-applies via wrapPartitionLimitSubQuery
    this.#state.orderBy = [];
  }

  /**
   * Computes the set of populate paths from the _populate hints.
   */
  protected getPopulatePaths(): Set<string> {
    const paths = new Set<string>();

    function addPath(hints: PopulateOptions<any>[], prefix = ''): void {
      for (const hint of hints) {
        const field = hint.field.split(':')[0];
        const fullPath = prefix ? prefix + '.' + field : field;
        paths.add(fullPath);

        if (hint.children) {
          addPath(hint.children, fullPath);
        }
      }
    }

    addPath(this.#state.populate);
    return paths;
  }

  protected normalizeJoinPath(join: JoinOptions, meta: EntityMetadata): string {
    return join.path?.replace(/\[populate]|\[pivot]|:ref/g, '').replace(`${meta.className}.`, '') ?? '';
  }

  /**
   * Transfers WHERE conditions to ORDER BY joins that are not used for population.
   * This ensures the outer query's ORDER BY uses the same filtered rows as the subquery.
   * GH #6160
   */
  protected transferConditionsForOrderByJoins(
    meta: EntityMetadata,
    cond: Dictionary | undefined,
    populatePaths: Set<string>,
  ): void {
    if (!cond || this.#state.orderBy.length === 0) {
      return;
    }

    const orderByAliases = new Set(
      this.#state.orderBy
        .flatMap(hint => Object.keys(hint))
        .filter(k => !RawQueryFragment.isKnownFragmentSymbol(k))
        .map(k => k.split('.')[0]),
    );

    for (const join of Object.values(this.#state.joins)) {
      const joinPath = this.normalizeJoinPath(join, meta);
      const isPopulateJoin = populatePaths.has(joinPath);

      // Only transfer conditions for joins used for ORDER BY but not for population
      if (orderByAliases.has(join.alias) && !isPopulateJoin) {
        this.transferConditionsToJoin(cond, join);
      }
    }
  }

  /**
   * Removes joins that are not used for population or ordering to improve performance.
   */
  protected pruneJoinsForPagination(): void {
    const joins = Object.entries(this.#state.joins);
    const rootAlias = this.alias;
    const keptAliases = new Set<string>();

    // Collect aliases needed for ORDER BY
    for (const hint of this.#state.orderBy) {
      for (const k of Object.keys(hint)) {
        if (!RawQueryFragment.isKnownFragmentSymbol(k)) {
          keptAliases.add(k.split('.')[0]);
        }
      }
    }

    // Collect aliases needed for population (joined strategy):
    // 1. Joins tracked in populateMap (OneToOne inverse from processPopulateHint)
    // 2. Joins tracked in joinedProps (manual joinAndSelect calls)
    // 3. Joins whose alias is referenced in SELECT fields (JOINED strategy populate fields)
    // TPT joins of the root entity are always kept, its fields and ordering can resolve to any table of the hierarchy
    for (const [key, join] of joins) {
      if (key in this.#state.populateMap || this.#state.joinedProps.has(join.alias) || join.path?.startsWith('[tpt]')) {
        keptAliases.add(join.alias);
      }
    }

    // Check SELECT fields for alias references - keeps joins needed for data loading
    if (this.#state.fields) {
      for (const field of this.#state.fields) {
        const fieldStr = typeof field === 'string' ? field : isRaw(field) ? field.sql : '';

        for (const [, join] of joins) {
          if (fieldStr.includes(`${join.alias}.`) || fieldStr.includes(`${join.alias}__`)) {
            keptAliases.add(join.alias);
          }
        }
      }
    }

    // Also keep parent joins of all kept aliases (e.g. pivot tables for M:N)
    function addParentAliases(alias: string): void {
      const join = joins.find(j => j[1].alias === alias);

      if (join && join[1].ownerAlias !== rootAlias && !keptAliases.has(join[1].ownerAlias)) {
        keptAliases.add(join[1].ownerAlias);
        addParentAliases(join[1].ownerAlias);
      }
    }

    for (const alias of [...keptAliases]) {
      addParentAliases(alias);
    }

    for (const [key, join] of joins) {
      if (!keptAliases.has(join.alias)) {
        delete this.#state.joins[key];
      }
    }
  }

  /**
   * Transfers WHERE conditions that reference a join alias to the join's ON clause.
   * This is needed when a join is kept for ORDER BY after pagination wrapping,
   * so the outer query orders by the same filtered rows as the subquery.
   * @internal
   */
  protected transferConditionsToJoin(cond: Dictionary, join: JoinOptions, path = ''): void {
    const aliasPrefix = join.alias + '.';

    for (const key of Object.keys(cond)) {
      const value = cond[key];

      // Handle $and operator - recurse into nested conditions
      if (key === '$and') {
        if (Array.isArray(value)) {
          for (const item of value) {
            this.transferConditionsToJoin(item, join, path);
          }
        }
        continue;
      }

      // `$or` is moved only as a whole, separate branches would drop rows matching a sibling branch
      if (key === '$or' && this.canDistributeOrBranches(value, [join])) {
        join.cond = { $and: [join.cond, { $or: value }] };
      }

      // Check if this condition references the join alias
      if (key.startsWith(aliasPrefix)) {
        // Add condition to the join's ON clause
        join.cond[key] = value;
      }
    }
  }

  private wrapModifySubQuery(meta: EntityMetadata): void {
    const subQuery = this.clone(['returning']);
    subQuery.#state.finalized = true;

    // wrap one more time to get around MySQL limitations
    // https://stackoverflow.com/questions/45494/mysql-error-1093-cant-specify-target-table-for-update-in-from-clause
    const subSubQuery = this.platform.createNativeQueryBuilder();
    const method = this.#state.flags.has(QueryFlag.UPDATE_SUB_QUERY) ? 'update' : 'delete';
    const schema = this.getSchema(this.mainAlias);
    const pks = this.prepareFields(meta.primaryKeys, 'sub-query', schema) as string[];
    this.#state.cond = {}; // otherwise we would trigger validation error
    this.#state.joins = {}; // included in the subquery
    subSubQuery.select(pks).from(subQuery.as(this.mainAlias.aliasName));

    const { sql, params } = subSubQuery.compile();
    ((this[method] as (data?: unknown) => RunQueryBuilder<Entity>)(this.#state.data).where as any)({
      [Utils.getPrimaryKeyHash(meta.primaryKeys)]: { $in: raw(sql, params) },
    });
  }

  private getSchema(alias: Alias<any>): string | undefined {
    const { meta } = alias;
    const metaSchema = meta.schema && meta.schema !== '*' ? meta.schema : undefined;
    const schema = this.#state.schema ?? metaSchema ?? this.em?.schema ?? this.em?.config.getSchema(true);

    if (schema === this.platform.getDefaultSchemaName()) {
      return undefined;
    }

    return schema;
  }

  /** @internal */
  createAlias<U = unknown>(
    entityName: EntityName<U>,
    aliasName: string,
    subQuery?: NativeQueryBuilder | RawQueryFragment,
  ): Alias<U> {
    const meta = this.metadata.find(entityName)!;
    const alias = { aliasName, entityName, meta, subQuery } satisfies Alias<U>;
    this.#state.aliases[aliasName] = alias;
    this.#compiledMetas?.add(meta as EntityMetadata);
    return alias;
  }

  private createMainAlias(
    entityName: EntityName<Entity>,
    aliasName: string,
    subQuery?: NativeQueryBuilder | RawQueryFragment,
  ): Alias<Entity> {
    this.#state.mainAlias = this.createAlias(entityName, aliasName, subQuery);
    this.#helper = this.createQueryBuilderHelper();
    return this.#state.mainAlias;
  }

  private fromSubQuery(target: QueryBuilder<Entity>, aliasName?: string): void {
    const { entityName } = target.mainAlias;
    aliasName ??= this.getNextAlias(entityName);
    const subQuery = target.#state.unionQuery ? target.toRaw() : target.getNativeQuery();

    this.createMainAlias(entityName, aliasName, subQuery);
  }

  private fromEntityName(entityName: EntityName<Entity>, aliasName?: string): void {
    aliasName ??= this.#state.mainAlias?.aliasName ?? this.getNextAlias(entityName);
    this.createMainAlias(entityName, aliasName);
  }

  private fromRawTable(tableName: string, aliasName?: string): void {
    aliasName ??= this.#state.mainAlias?.aliasName ?? this.getNextAlias(tableName);
    // If the raw table name matches a CTE registered via `.with()` from a typed QueryBuilder,
    // reuse the source entity meta so relation joins (`leftJoinAndSelect` etc.) keep working.
    const cteMeta = this.#state.ctes.find(c => c.name === tableName)?.meta;
    let meta: EntityMetadata<Entity>;

    if (cteMeta) {
      meta = cteMeta as EntityMetadata<Entity>;
    } else {
      meta = new EntityMetadata<Entity>({ className: tableName, collection: tableName });
      meta.root = meta;
    }

    this.#state.mainAlias = {
      aliasName,
      entityName: (cteMeta?.class ?? tableName) as unknown as EntityName<Entity>,
      meta,
      rawTableName: tableName,
    };
    this.#state.aliases[aliasName] = this.#state.mainAlias;
    this.#helper = this.createQueryBuilderHelper();
  }

  private createQueryBuilderHelper(): QueryBuilderHelper {
    return new QueryBuilderHelper(
      this.mainAlias.entityName,
      this.mainAlias.aliasName,
      this.#state.aliases,
      this.#state.subQueries,
      this.driver,
      this.#state.tptAlias,
    );
  }

  private ensureFromClause(): void {
    /* v8 ignore next */
    if (!this.#state.mainAlias) {
      throw new Error(`Cannot proceed to build a query because the main alias is not set.`);
    }
  }

  private ensureNotFinalized(): void {
    if (this.#state.finalized) {
      throw new Error('This QueryBuilder instance is already finalized, clone it first if you want to modify it.');
    }
  }

  /** @ignore */
  /* v8 ignore next */
  [Symbol.for('nodejs.util.inspect.custom')](depth = 2): string {
    const object = { ...this } as Dictionary;
    const hidden = ['metadata', 'driver', 'context', 'platform', 'type'];
    Object.keys(object)
      .filter(k => k.startsWith('_'))
      .forEach(k => delete object[k]);
    Object.keys(object)
      .filter(k => object[k] == null)
      .forEach(k => delete object[k]);
    hidden.forEach(k => delete object[k]);
    let prefix = this.type ? this.type.substring(0, 1) + this.type.toLowerCase().substring(1) : '';

    if (this.#state.data) {
      object.data = this.#state.data;
    }

    if (this.#state.schema) {
      object.schema = this.#state.schema;
    }

    if (!Utils.isEmpty(this.#state.cond)) {
      object.where = this.#state.cond;
    }

    if (this.#state.onConflict?.[0]) {
      prefix = 'Upsert';
      object.onConflict = this.#state.onConflict[0];
    }

    if (!Utils.isEmpty(this.#state.orderBy)) {
      object.orderBy = this.#state.orderBy;
    }

    const name = this.#state.mainAlias
      ? `${prefix}QueryBuilder<${Utils.className(this.#state.mainAlias?.entityName)}>`
      : 'QueryBuilder';
    const ret = inspect(object, { depth });

    return ret === '[Object]' ? `[${name}]` : name + ' ' + ret;
  }
}

// prototype-level brand recognized by `isSubquery()`, JSON payloads cannot forge it
Object.defineProperty(QueryBuilder.prototype, SUBQUERY_BRAND, { value: true, writable: false, configurable: false });

export interface RunQueryBuilder<
  in out Entity extends object,
  in RootAlias extends string = never,
  Context extends object = never,
  in RawAliases extends string = never,
> extends Omit<
  QueryBuilder<Entity, RootAlias, never, Context, RawAliases, '*'>,
  'getResult' | 'getSingleResult' | 'getResultList' | 'where'
> {
  where(
    cond: QBFilterQuery<Entity, RootAlias, Context, RawAliases> | string,
    params?: keyof typeof GroupOperator | any[],
    operator?: keyof typeof GroupOperator,
  ): this;
  execute<Result = QueryResult<Entity>>(method?: 'all' | 'get' | 'run', mapResults?: boolean): Promise<Result>;
}

/**
 * @internal Optimized DTO type for execute().
 * Bypasses the double mapped type of EntityDTO<Loaded<T, H, F>> by using DirectDTO
 * which only iterates selected keys instead of all entity keys.
 *
 * - Wildcard, no joins: EntityDTO<T>
 * - Selected fields, no joins: DirectDTO<T, F> (~132x faster than Pick<EntityDTO<T>, F>)
 * - Wildcard + single-level join: Omit<EntityDTO<T>> + override populated relations
 * - Selected fields + single-level join: DirectDTO for root + DirectDTO for joined (~60x faster)
 * - Wildcard + nested joins: uses SerializeDTO<T, H> (~40x faster than EntityDTO<Loaded<T, H>>)
 * - Fields + nested joins: falls back to EntityDTO<Loaded<T, H, F>>
 */
type DirectDTO<T, F extends keyof T> = {
  [K in F]: EntityDTOProp<T, NonNullable<T[K]>> | Extract<T[K], null | undefined>;
};

type PopulatedDTO<T, K extends keyof T> =
  NonNullable<T[K]> extends Collection<infer U> ? EntityDTOFlat<U & object>[] : EntityDTOFlat<ExpandProperty<T[K]>>;

type SubFields<F extends string, Rel extends string> = F extends `${Rel}.${infer Sub}` ? Sub : never;

type RootFields<F extends string, H extends string> = F extends `${string}.${string}`
  ? F extends `${H}.${string}`
    ? never
    : F
  : F;

type JoinDTO<T, K extends keyof T, F extends string> =
  NonNullable<T[K]> extends Collection<infer U>
    ? SubFields<F, K & string> extends never
      ? EntityDTOProp<T, Collection<U>>
      : DirectDTO<U, (SubFields<F, K & string> | PrimaryProperty<U>) & keyof U>[]
    : SubFields<F, K & string> extends never
      ? EntityDTOProp<T, T[K]>
      : | DirectDTO<
            NonNullable<T[K]>,
            (SubFields<F, K & string> | PrimaryProperty<NonNullable<T[K]>>) & keyof NonNullable<T[K]>
          >
        | Extract<T[K], null | undefined>;

/**
 * Raw aliases (`sql`...`.as('x')`, `'col as x'`, or aliased sub-queries) are not entity keys,
 * so they never appear in the selected-fields DTO. They are tracked in the `RawAliases` generic
 * (preserved across joins), so expose them on the result as `unknown` — their value type is not
 * known at the type level. Only intersected when raw aliases are present, to keep the plain DTO
 * untouched when there are none.
 */
type WithRawAliases<DTO, RawAliases extends string> = [RawAliases] extends [never]
  ? DTO
  : DTO & { [K in RawAliases]: unknown };

type ExecuteDTOInner<T, H extends string, F extends string> = [H] extends [never]
  ? [F] extends ['*']
    ? EntityDTOFlat<T>
    : DirectDTO<T, F & keyof T>
  : [F] extends ['*']
    ? true extends (H extends `${string}.${string}` ? true : false)
      ? SerializeDTO<T, H>
      : Omit<EntityDTOFlat<T>, H & keyof EntityDTOFlat<T>> & {
          [K in H & keyof T as K & keyof EntityDTOFlat<T>]: PopulatedDTO<T, K> | Extract<T[K], null | undefined>;
        }
    : true extends (H extends `${string}.${string}` ? true : false)
      ? EntityDTOFlat<Loaded<T, H, F>>
      : DirectDTO<T, (RootFields<F, H> | PrimaryProperty<T>) & keyof T> & { [K in H & keyof T]: JoinDTO<T, K, F> };

type ExecuteDTO<T, H extends string, F extends string, RawAliases extends string = never> = WithRawAliases<
  ExecuteDTOInner<T, H, F>,
  RawAliases
>;

/** Shorthand for `QueryBuilder` with all generic parameters set to `any`. */
export type AnyQueryBuilder<T extends object = AnyEntity> = QueryBuilder<T, any, any, any, any, any, any>;

export interface SelectQueryBuilder<
  in out Entity extends object = AnyEntity,
  in RootAlias extends string = never,
  in out Hint extends string = never,
  Context extends object = never,
  in RawAliases extends string = never,
  in out Fields extends string = '*',
  out CTEs extends Record<string, object> = {},
> extends QueryBuilder<Entity, RootAlias, Hint, Context, RawAliases, Fields, CTEs> {
  execute<Result = ExecuteDTO<Entity, Hint, Fields, RawAliases>[]>(
    method?: 'all' | 'get' | 'run',
    mapResults?: boolean,
  ): Promise<Result>;
  execute<Result = ExecuteDTO<Entity, Hint, Fields, RawAliases>[]>(
    method: 'all',
    mapResults?: boolean,
  ): Promise<Result>;
  execute<Result = ExecuteDTO<Entity, Hint, Fields, RawAliases>>(method: 'get', mapResults?: boolean): Promise<Result>;
  execute<Result = QueryResult<Entity>>(method: 'run', mapResults?: boolean): Promise<Result>;
}

export interface CountQueryBuilder<Entity extends object> extends QueryBuilder<Entity, any, any> {
  execute<Result = { count: number }[]>(method?: 'all' | 'get' | 'run', mapResults?: boolean): Promise<Result>;
  execute<Result = { count: number }[]>(method: 'all', mapResults?: boolean): Promise<Result>;
  execute<Result = { count: number }>(method: 'get', mapResults?: boolean): Promise<Result>;
  execute<Result = QueryResult<{ count: number }>>(method: 'run', mapResults?: boolean): Promise<Result>;
}

export type InsertQueryBuilder<
  T extends object,
  RootAlias extends string = never,
  Context extends object = never,
> = RunQueryBuilder<T, RootAlias, Context>;

export type UpdateQueryBuilder<
  T extends object,
  RootAlias extends string = never,
  Context extends object = never,
> = RunQueryBuilder<T, RootAlias, Context>;

export type DeleteQueryBuilder<
  T extends object,
  RootAlias extends string = never,
  Context extends object = never,
> = RunQueryBuilder<T, RootAlias, Context>;

export interface TruncateQueryBuilder<T extends object> extends RunQueryBuilder<T> {}
