import type { Transaction } from './connections/Connection.js';
import {
  type Cascade,
  type DeferMode,
  type EmbeddedPrefixMode,
  type EventType,
  type LoadStrategy,
  type PopulatePath,
  type QueryOrderMap,
  ReferenceKind,
} from './enums.js';
import { type AssignOptions } from './entity/EntityAssigner.js';
import { type EntityIdentifier } from './entity/EntityIdentifier.js';
import { type EntityLoaderOptions } from './entity/EntityLoader.js';
import { type Collection } from './entity/Collection.js';
import { type EntityFactory } from './entity/EntityFactory.js';
import { type EntityRepository } from './entity/EntityRepository.js';
import { Reference, type ScalarReference } from './entity/Reference.js';
import { EntityHelper } from './entity/EntityHelper.js';
import type { SerializationContext } from './serialization/SerializationContext.js';
import type { SerializeOptions } from './serialization/EntitySerializer.js';
import type { MetadataStorage } from './metadata/MetadataStorage.js';
import type { Routine } from './metadata/Routine.js';
import type { EntitySchema } from './metadata/EntitySchema.js';
import type { EncryptedOptions, EntityPartitionBy, IndexColumnOptions, SequenceOptions } from './metadata/types.js';
import type { Type, types } from './types/index.js';
import type { Platform } from './platforms/Platform.js';
import type { Configuration } from './utils/Configuration.js';
import type { Raw } from './utils/RawQueryFragment.js';
import { Utils } from './utils/Utils.js';
import type { KeyColumn } from './utils/CompositeKey.js';
import { EntityComparator } from './utils/EntityComparator.js';
import type { EntityManager } from './EntityManager.js';
import type { EventSubscriber } from './events/EventSubscriber.js';
import type { FilterOptions, FindOneOptions, FindOptions, LoadHint } from './drivers/IDatabaseDriver.js';

export type { Raw };

/** Generic constructor type. Matches any class that can be instantiated with `new`. */
export type Constructor<T = unknown> = new (...args: any[]) => T;

/** Simple string-keyed object type. Use instead of `Record<string, T>` for convenience. */
export type Dictionary<T = any> = { [k: string]: T };

/** Record of compiled functions, used internally for hydration and comparison. */
export type CompiledFunctions = Record<string, (...args: any[]) => any>;

/**
 * Extracts string property keys from an entity, excluding symbols, functions, and internal keys.
 * Pass `B = true` to also exclude scalar properties (useful for getting only relation keys).
 */
export type EntityKey<T = unknown, B extends boolean = false> = string &
  { [K in keyof T]-?: CleanKeys<T, K, B> extends never ? never : K }[keyof T];

/** Resolves to the value type of entity properties (keyed by `EntityKey<T>`). */
export type EntityValue<T> = T[EntityKey<T>];

/** Resolves to the value type within `EntityData<T>` (the data shape used for create/update). */
export type EntityDataValue<T> = EntityData<T>[EntityKey<T>];

/** Extracts valid keys for `FilterQuery<T>`. */
export type FilterKey<T> = keyof FilterQuery<T>;

/** A function type that accepts a dictionary argument and returns a Promise. */
export type AsyncFunction<R = any, T = Dictionary> = (args: T) => Promise<T>;

/** Identity mapped type that forces TypeScript to eagerly evaluate and flatten `T`. */
export type Compute<T> = { [K in keyof T]: T[K] } & {};
type InternalKeys =
  | 'EntityRepositoryType'
  | 'PrimaryKeyProp'
  | 'OptionalProps'
  | 'EagerProps'
  | 'HiddenProps'
  | 'IndexHints'
  | 'ExpressionParams'
  | '__selectedType'
  | '__loadedType';
/** Filters out function, symbol, and internal keys from an entity type. When `B = true`, also excludes scalar keys. */
export type CleanKeys<T, K extends keyof T, B extends boolean = false> = T[K] & {} extends Function
  ? never
  : K extends symbol | InternalKeys
    ? never
    : B extends true
      ? T[K] & {} extends Scalar
        ? never
        : K
      : K;

/** Extracts keys of `T` whose values are functions. */
export type FunctionKeys<T, K extends keyof T> = T[K] extends Function ? K : never;

/** Conditional cast: returns `T` if it extends `R`, otherwise returns `R`. */
export type Cast<T, R> = T extends R ? T : R;

/** Evaluates to `true` if `T` is the `unknown` type. */
export type IsUnknown<T> = T extends unknown ? (unknown extends T ? true : never) : never;

/** Evaluates to `true` if `T` is `any`. */
export type IsAny<T> = 0 extends 1 & T ? true : false;

/** Evaluates to `True` if `T` is `never`, otherwise `False`. */
export type IsNever<T, True = true, False = false> = [T] extends [never] ? True : False;

/** Represents a value that may be synchronous or wrapped in a Promise. */
export type MaybePromise<T> = T | Promise<T>;

/**
 * Structural type for matching Collection without triggering full interface evaluation.
 * Using `T extends CollectionShape` instead of `T extends Collection<any, any>` avoids
 * forcing TypeScript to evaluate Collection's 30+ methods, preventing instantiation explosion
 * (~133k → ~2k instantiations).
 *
 * Usage:
 * - Matching only: `T extends CollectionShape`
 * - With inference: `T extends CollectionShape<infer U>`
 */
export type CollectionShape<T = any> = { [k: number]: T; readonly [CollectionBrand]: true };

/**
 * Structural type for matching LoadedCollection (extends CollectionShape with `$` property).
 *
 * Usage:
 * - Matching only: `T extends LoadedCollectionShape`
 * - With inference: `T extends LoadedCollectionShape<infer U>`
 */
type LoadedCollectionShape<T = any> = CollectionShape<T> & { $: any };

/**
 * Structural type for matching Reference without triggering full class evaluation.
 * Using `T extends ReferenceShape` instead of `T extends Reference<any>` avoids
 * forcing TypeScript to evaluate Reference's methods, preventing instantiation overhead
 * (~800 → ~15 instantiations).
 *
 * Usage:
 * - Matching only: `T extends ReferenceShape`
 * - With inference: `T extends ReferenceShape<infer U>`
 */
type ReferenceShape<T = any> = { unwrap(): T };

/**
 * Structural type for matching LoadedReference (Reference with `$` property).
 * Note: We don't parameterize ReferenceShape here because for loaded relations,
 * the Reference unwrap() returns the base type while $ returns the Loaded type.
 * We infer T from $ to get the full Loaded type for EntityDTO.
 */
type LoadedReferenceShape<T = any> = ReferenceShape & { $: T };

/**
 * Structural type for matching any loadable relation (Collection, Reference, or array).
 * Using this instead of `Loadable<any>` in conditional type checks prevents
 * TypeScript from evaluating the full Collection/Reference interfaces.
 */
type LoadableShape = CollectionShape | ReferenceShape | LazyRef.Brand<any> | readonly any[];

/** Gets all keys from all members of a union type (distributes over the union). */
export type UnionKeys<T> = T extends any ? keyof T : never;

/** Gets the type of a property from all union members that have it (distributes over the union). */
export type UnionPropertyType<T, K extends PropertyKey> = T extends any ? (K extends keyof T ? T[K] : never) : never;

// Check if T is a union type (non-distributing check)
type IsUnion<T, U = T> = T extends any ? ([U] extends [T] ? false : true) : false;

/**
 * Merges all members of a union type into a single object with all their properties.
 * For non-union types, returns `T` directly to avoid expensive key iteration.
 */
export type MergeUnion<T> = [T] extends [object]
  ? T extends Scalar
    ? T
    : IsUnion<T> extends true
      ? { [K in UnionKeys<T>]: UnionPropertyType<T, K> }
      : T
  : T;

/** Recursively makes all properties of `T` optional, including nested objects and arrays. */
export type DeepPartial<T> = T & {
  [P in keyof T]?: T[P] extends (infer U)[]
    ? DeepPartial<U>[]
    : T[P] extends Readonly<infer U>[]
      ? Readonly<DeepPartial<U>>[]
      : DeepPartial<T[P]>;
};

/** Symbol used to declare a custom repository type on an entity class (e.g., `[EntityRepositoryType]?: BookRepository`). */
export const EntityRepositoryType = Symbol('EntityRepositoryType');

/** Symbol used to declare the primary key property name(s) on an entity (e.g., `[PrimaryKeyProp]?: 'id'`). */
export const PrimaryKeyProp = Symbol('PrimaryKeyProp');

/** Symbol used as a brand on `CollectionShape` to prevent false structural matches with entities that have properties like `owner`. */
export const CollectionBrand = Symbol('CollectionBrand');

/** Symbol used to declare which properties are optional in `em.create()` (e.g., `[OptionalProps]?: 'createdAt'`). */
export const OptionalProps = Symbol('OptionalProps');

/** Symbol used to declare which relation properties should be eagerly loaded (e.g., `[EagerProps]?: 'author'`). */
export const EagerProps = Symbol('EagerProps');

/** Symbol used to declare which properties are hidden from serialization (e.g., `[HiddenProps]?: 'password'`). */
export const HiddenProps = Symbol('HiddenProps');

/** Symbol used to declare type-level configuration on an entity (e.g., `[Config]?: DefineConfig<{ forceObject: true }>`). */
export const Config = Symbol('Config');

/** Symbol used to declare the entity name as a string literal type (used by `defineEntity`). */
// eslint-disable-next-line @typescript-eslint/no-redeclare
export const EntityName = Symbol('EntityName');

/** Extracts the entity name string literal from an entity type that declares `[EntityName]`. */
export type InferEntityName<T> = T extends { [EntityName]?: infer Name } ? (Name extends string ? Name : never) : never;

/**
 * Symbol used to declare index-to-column mappings on an entity type.
 * For decorator entities, declare as a phantom property:
 * ```typescript
 * [IndexHints]?: { idx_email: 'email'; idx_name_age: 'name' | 'age' };
 * ```
 * For `defineEntity` entities, index hints are inferred automatically from
 * named indexes (property-level `.index('name')` and entity-level `indexes`/`uniques`).
 */
export const IndexHints = Symbol('IndexHints');

/**
 * Symbol used to declare the input parameters of a virtual entity `expression` callback. Those are passed via
 * the `params` option (e.g. `em.find(Publisher, {}, { params: { genre: 'fiction' } })`).
 * For decorator entities, declare as a phantom property:
 * ```typescript
 * [ExpressionParams]?: { genre: string };
 * ```
 * For `defineEntity` entities, the parameters are inferred from the callback, see {@link ExpressionOptions}.
 */
export const ExpressionParams = Symbol('ExpressionParams');

/** Extracts the virtual entity parameters declared via `[ExpressionParams]`, or `never` when there are none. */
export type InferExpressionParams<T> = typeof ExpressionParams extends keyof T
  ? NonNullable<T[typeof ExpressionParams]>
  : never;

/**
 * Type of the `options` argument of a virtual entity `expression` callback, `Params` being its input parameters.
 * They are `undefined` when the caller does not provide the `params` option.
 */
export type ExpressionOptions<Params> = Omit<FindOptions<any, any, any, any>, 'params'> & { params?: Params };

/**
 * Extracts the index hints map from an entity type. Returns `never` when no hints are declared.
 * For decorator entities, `[IndexHints]` contains a pre-computed `{ idxName: 'prop' }` map.
 * For `defineEntity` entities, `[IndexHints]` contains `[Properties]` (a tuple wrapping the
 * raw property builders), which is lazily converted to the index map when first accessed.
 */
export type ExtractIndexHints<T> = T extends { [IndexHints]?: infer H }
  ? H extends [infer P extends Record<string, any>]
    ? InferPropertyIndexMap<P>
    : H
  : never;

/**
 * Extracts `{ indexName: propertyKey }` from property builder options.
 * Checks `.index('name')` and `.unique('name')` on each property in a single pass.
 */
export type InferPropertyIndexMap<Properties extends Record<string, any>> = {
  [
    K in keyof Properties as MaybeReturnType<Properties[K]> extends { '~options': { index: infer N extends string } }
      ? N
      : MaybeReturnType<Properties[K]> extends { '~options': { unique: infer N extends string } }
        ? N
        : never
  ]: K & string;
};

/**
 * Extracts the raw `defineEntity` property builders that `[IndexHints]` carries as a `[Properties]`
 * tuple. Used to recover a base entity's own builders so that columns inherited via `extends` can be
 * mapped (e.g. for the Kysely table type). Returns `never` for decorator entities (object-shaped hints).
 */
export type ExtractDefineEntityProperties<T> = T extends { [IndexHints]?: [infer P extends Record<string, any>] }
  ? P
  : never;

/** Union of declared index names on an entity. Falls back to `string` when no `[IndexHints]` are declared. */
export type IndexName<T> = [ExtractIndexHints<T>] extends [never]
  ? string
  : (keyof ExtractIndexHints<T> & string) | (string & {});

/** Properties covered by the named index on entity T. Falls back to all entity keys when the index is unknown. */
export type IndexColumns<T, Name extends string> =
  ExtractIndexHints<T> extends Record<Name, infer Cols> ? Cols & string : EntityKey<T>;

/**
 * Branded type that marks a property as optional in `em.create()`.
 * Use as a property type wrapper: `createdAt: Opt<Date>` instead of listing in `[OptionalProps]`.
 */
export type Opt<T = unknown> = T & Opt.Brand;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export declare namespace Opt {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  const __optional: unique symbol;
  export interface Brand {
    [__optional]?: 1;
  }
}

/**
 * Branded type that marks a nullable property as required in `em.create()`.
 * By default, nullable properties are treated as optional; this forces them to be explicitly provided.
 */
export type RequiredNullable<T = never> = (T & RequiredNullable.Brand) | null;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export declare namespace RequiredNullable {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  const __requiredNullable: unique symbol;
  export interface Brand {
    [__requiredNullable]?: 1;
  }
}

/**
 * Branded type that marks a property as hidden from serialization.
 * Use as a property type wrapper: `password: Hidden<string>` instead of listing in `[HiddenProps]`.
 */
export type Hidden<T = unknown> = T & Hidden.Brand;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export declare namespace Hidden {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  const __hidden: unique symbol;
  export interface Brand {
    [__hidden]?: 1;
  }
}

/**
 * Branded type for entity-level configuration (e.g., `[Config]?: DefineConfig<{ forceObject: true }>`).
 * Controls type-level behavior such as forcing object representation for primary keys in DTOs.
 */
export type DefineConfig<T extends TypeConfig> = T & DefineConfig.Brand;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export declare namespace DefineConfig {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  const __config: unique symbol;
  export interface Brand {
    [__config]?: 1;
  }
}

/** Extracts only the `TypeConfig` keys from a branded config type, stripping the brand. */
export type CleanTypeConfig<T> = Compute<Pick<T, Extract<keyof T, keyof TypeConfig>>>;

/** Configuration options that can be set on an entity via the `[Config]` symbol. */
export interface TypeConfig {
  forceObject?: boolean;
  /** Type-level marker of the `forceUndefined` entity option: `defineEntity` infers nullable properties as `T | undefined` instead of `T | null | undefined`. */
  forceUndefined?: boolean;
}

// eslint-disable-next-line @typescript-eslint/naming-convention
declare const __selectedType: unique symbol;

// eslint-disable-next-line @typescript-eslint/naming-convention
declare const __loadedType: unique symbol;

// eslint-disable-next-line @typescript-eslint/naming-convention
declare const __loadHint: unique symbol;

// eslint-disable-next-line @typescript-eslint/naming-convention
declare const __fieldsHint: unique symbol;

/**
 * Expands a populate hint into all its prefixes.
 * e.g., Prefixes<'a.b.c'> = 'a' | 'a.b' | 'a.b.c'
 * This reflects that loading 'a.b.c' means 'a' and 'a.b' are also loaded.
 * Special case: '*' returns string to ensure Loaded<T, '*'> is assignable to any Loaded<T, Hint>.
 */
export type Prefixes<S extends string> = S extends '*'
  ? string
  : S extends `${infer H}.${infer T}`
    ? H | `${H}.${Prefixes<T>}`
    : S;

/** Unwraps a value to its primary key type. Scalars pass through; References are unwrapped first. */
export type UnwrapPrimary<T> = T extends Scalar ? T : T extends ReferenceShape<infer U> ? Primary<U> : Primary<T>;

type PrimaryPropToType<T, Keys extends (keyof T)[]> = {
  [Index in keyof Keys]: UnwrapPrimary<T[Keys[Index]]>;
};

type ReadonlyPrimary<T> = T extends any[] ? Readonly<T> : T;

/**
 * Resolves the primary key type for an entity. Uses `[PrimaryKeyProp]` if declared,
 * otherwise falls back to `_id`, `id`, or `uuid` properties. For composite keys, returns a tuple.
 */
export type Primary<T> =
  IsAny<T> extends true
    ? any
    : T extends { [PrimaryKeyProp]?: infer PK }
      ? PK extends undefined
        ? Omit<T, typeof PrimaryKeyProp>
        : PK extends keyof T
          ? ReadonlyPrimary<UnwrapPrimary<T[PK]>>
          : PK extends (keyof T)[]
            ? ReadonlyPrimary<PrimaryPropToType<T, PK>>
            : PK
      : T extends { _id?: infer PK }
        ? ReadonlyPrimary<PK> | string
        : T extends { id?: infer PK }
          ? ReadonlyPrimary<PK>
          : T extends { uuid?: infer PK }
            ? ReadonlyPrimary<PK>
            : T;

/** @internal */
export type PrimaryProperty<T> = T extends { [PrimaryKeyProp]?: infer PK }
  ? PK extends keyof T
    ? PK
    : PK extends any[]
      ? PK[number]
      : never
  : T extends { _id?: any }
    ? T extends { id?: any }
      ? 'id' | '_id'
      : '_id'
    : T extends { id?: any }
      ? 'id'
      : T extends { uuid?: any }
        ? 'uuid'
        : never;

/** Union of all allowed primary key value types (number, string, bigint, Date, ObjectId-like). */
export type IPrimaryKeyValue = number | string | bigint | Date | { toHexString(): string };

/** Alias for a primary key value, constrained to `IPrimaryKeyValue`. */
export type IPrimaryKey<T extends IPrimaryKeyValue = IPrimaryKeyValue> = T;

/** Union of types considered "scalar" (non-entity) values. Used to distinguish entity relations from plain values. */
export type Scalar =
  | boolean
  | number
  | string
  | bigint
  | symbol
  | Date
  | RegExp
  | Uint8Array
  | { toHexString(): string };

// Primitive types that don't extend object - used for Hidden brand detection
type Primitive = boolean | number | string | bigint | symbol;

/** Expands a scalar type to include alternative representations accepted in queries (e.g., `Date | string`). */
export type ExpandScalar<T> =
  | null
  | (T extends string ? T | RegExp : T extends Date ? Date | string : T extends bigint ? bigint | string | number : T);

/** Marker interface for query builders that can be used as subqueries */
export interface Subquery {
  readonly __subquery: true;
}

/** Map of query operators (`$eq`, `$gt`, `$in`, etc.) available for filtering a value of type `T`, `Coll` is a collection its primary key can be compared with. */
export type OperatorMap<T, Coll = never> = {
  $and?: ExpandQuery<T>[];
  $or?: ExpandQuery<T>[];
  $eq?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery | CollectionShape<T> | Coll;
  $ne?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery | CollectionShape<T> | Coll;
  $in?: readonly ExpandScalar<T>[] | readonly Primary<T>[] | Raw | Subquery | CollectionShape<T> | Coll;
  $nin?: readonly ExpandScalar<T>[] | readonly Primary<T>[] | Raw | Subquery | CollectionShape<T> | Coll;
  $all?: readonly ExpandQuery<T>[];
  $not?: ExpandQuery<T>;
  $none?: ExpandQuery<T>;
  $some?: ExpandQuery<T>;
  $every?: ExpandQuery<T>;
  $size?: number | { $eq?: number; $ne?: number; $gt?: number; $gte?: number; $lt?: number; $lte?: number };
  $gt?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery;
  $gte?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery;
  $lt?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery;
  $lte?: ExpandScalar<T> | readonly ExpandScalar<T>[] | Subquery;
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

/** A single filter value: the raw value, its expanded scalar form, its primary key, or a raw SQL expression. */
export type FilterItemValue<T> = T | ExpandScalar<T> | Primary<T> | Raw;

/** A complete filter value: an operator map, a single value, an array of values, or null. */
export type FilterValue<T, Coll = never> =
  | OperatorMap<FilterItemValue<T>, Coll>
  | FilterItemValue<T>
  | FilterItemValue<T>[]
  | CollectionShape<T>
  | Coll
  | null;

// The primary key accepts a collection of the filtered entity. Keep it cheap, it is evaluated for every key of every `FilterQuery`.
type PrimaryKeyCollection<T, K> = K extends (
  typeof PrimaryKeyProp extends keyof T ? NonNullable<T[typeof PrimaryKeyProp]> : 'id' | '_id' | 'uuid'
)
  ? CollectionShape<T>
  : never;

// Both helpers are deferred until the property type is known. Keep the outer `FilterValue` union inlined in the maps below,
// so the operators stay visible for contextual typing and TS errors don't print an internal alias.
type FilterProp<Prop> = [Prop] extends [infer Value] ? ExpandProperty<Value> : never;

// Only object constituents can add nested filters.
type NestedFilter<Prop> = [Prop] extends [infer Value]
  ? [Extract<Value, object>] extends [never]
    ? never
    : ExpandQuery<ExpandProperty<Value>> | ExpandQueryMerged<ExpandProperty<Value>> | ArrayFilter<Value>
  : never;

// Non-distributing ExpandQuery that merges union types - used alongside regular ExpandQuery to accept both forms
type ExpandQueryMerged<T> = [T] extends [object]
  ? [T] extends [Scalar]
    ? never
    : FilterQuery<MergeUnion<T>>
  : FilterValue<T>;

type ElemMatchCondition<T extends Record<string, any>> = {
  [K in keyof T]?: T[K] | OperatorMap<T[K]>;
} & {
  $or?: ElemMatchCondition<T>[];
  $and?: ElemMatchCondition<T>[];
  $not?: ElemMatchCondition<T>;
};

// `$in`/`$nin` on scalar array columns take a list of candidate arrays
type ArrayFilter<T> = T extends readonly (infer E)[]
  ? [E] extends [Scalar]
    ? { $in?: readonly (readonly ExpandScalar<E>[])[]; $nin?: readonly (readonly ExpandScalar<E>[])[] }
    : E extends Record<string, any>
      ? { $elemMatch: ElemMatchCondition<E> }
      : never
  : never;

/** Object form of a filter query, mapping entity keys to their filter conditions. */
export type FilterObject<T> = {
  -readonly [K in EntityKey<T>]?: FilterValue<FilterProp<T[K]>, PrimaryKeyCollection<T, K>> | NestedFilter<T[K]>;
};

/** Recursively expands a type into its `FilterQuery` form for nested object filtering. */
export type ExpandQuery<T> = T extends object ? (T extends Scalar ? never : FilterQuery<T>) : FilterValue<T>;

/** Partial entity shape with all entity properties optional. */
export type EntityProps<T> = { -readonly [K in EntityKey<T>]?: T[K] };

/** Object-based query filter combining operator maps with property-level filters. */
export type ObjectQuery<T> = OperatorMap<T> & FilterObject<T>;

/**
 * The main query filter type used in `em.find()`, `em.findOne()`, etc.
 * Accepts an object query, a primary key value, entity props with operators, or an array of filters.
 */
export type FilterQuery<T> =
  | ObjectQuery<T>
  | NonNullable<ExpandScalar<Primary<T>>>
  | NonNullable<EntityProps<T> & OperatorMap<T>>
  | FilterQuery<T>[];

/**
 * `FilterQuery` restricted to only properties covered by the specified index(es).
 * Used when `using` option is set in `FindOptions` to enforce type-safe index usage.
 * Falls back to `FilterQuery` when `Using` is not a specific index name (e.g. inferred from the options type).
 */
export type IndexFilterQuery<T, Using extends string> = [Using] extends [never]
  ? FilterQuery<T>
  : string extends Using
    ? FilterQuery<T>
    : | (OperatorMap<T> & {
          -readonly [K in Extract<EntityKey<T>, IndexColumns<T, Using>>]?:
            | FilterValue<FilterProp<T[K]>, PrimaryKeyCollection<T, K>>
            | NestedFilter<T[K]>;
        })
      | NonNullable<ExpandScalar<Primary<T>>>
      | IndexFilterQuery<T, Using>[];

/** Replaces `where` and `using` on an options type with index-aware variants when `Using` is specified. */
export type WithUsingOptions<Opts, Entity, Using extends string> = Omit<Opts, 'where' | 'using'> & {
  using?: Using | Using[];
  where?: [Using] extends [never] ? FilterQuery<Entity> : IndexFilterQuery<Entity, Using>;
};

/** Public interface for the entity wrapper, accessible via `wrap(entity)`. Provides helper methods for entity state management. */
export interface IWrappedEntity<Entity extends object> {
  isInitialized(): boolean;
  isManaged(): boolean;
  populated(populated?: boolean): void;
  populate<Hint extends string = never, Fields extends string = never>(
    populate: readonly AutoPath<Entity, Hint, PopulatePath.ALL>[] | false,
    options?: EntityLoaderOptions<Entity, Fields>,
  ): Promise<Loaded<Entity, Hint>>;
  init<Hint extends string = never, Fields extends string = never, Exclude extends string = never>(
    options?: FindOneOptions<Entity, Hint, Fields, Exclude>,
  ): Promise<Loaded<Entity, Hint, Fields, Exclude> | null>;
  toReference(): Ref<Entity> & LoadedReference<Loaded<Entity, AddEager<Entity>>>;
  toObject(): EntityDTO<Entity>;
  toObject(ignoreFields: never[]): EntityDTO<Entity>;
  toObject<Ignored extends EntityKey<Entity>>(ignoreFields: Ignored[]): Omit<EntityDTO<Entity>, Ignored>;
  toJSON(...args: any[]): EntityDTO<Entity>;
  toPOJO(): EntityDTO<Entity>;
  serialize<
    Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
    Hint extends string = never,
    Exclude extends string = never,
    Fields extends string = never,
  >(
    options?: SerializeOptions<Naked, Hint, Exclude, Fields>,
  ): SerializeDTO<
    Naked,
    Hint,
    Exclude,
    never,
    ResolveSerializeFields<Fields, ExtractFieldsHint<Entity>>,
    SerializeFieldsKeepPK<Fields>
  >;
  setSerializationContext<Hint extends string = never, Fields extends string = never, Exclude extends string = never>(
    options: LoadHint<Entity, Hint, Fields, Exclude>,
  ): void;
  assign<
    Naked extends FromEntityType<Entity> = FromEntityType<Entity>,
    Convert extends boolean = false,
    Data extends EntityData<Naked, Convert> | Partial<EntityDTO<Naked>> =
      | EntityData<Naked, Convert>
      | Partial<EntityDTO<Naked>>,
  >(
    data: Data & IsSubset<EntityData<Naked, Convert>, Data>,
    options?: AssignOptions<Convert>,
  ): MergeSelected<Entity, Naked, keyof Data & string>;
  getSchema(): string | undefined;
  setSchema(schema?: string): void;
}

/** @internal Extended wrapper interface with internal state used by the ORM runtime. */
export interface IWrappedEntityInternal<Entity extends object> extends IWrappedEntity<Entity> {
  hasPrimaryKey(): boolean;
  getPrimaryKey(convertCustomTypes?: boolean): Primary<Entity> | null;
  getPrimaryKeys(convertCustomTypes?: boolean): Primary<Entity>[] | null;
  setPrimaryKey(val: Primary<Entity>): void;
  getSerializedPrimaryKey(): string & keyof Entity;
  getTargetKeyValue(targetKey?: string): Primary<Entity> | null;
  getSerializedTargetKey(targetKey?: string): string;
  __meta: EntityMetadata<Entity>;
  __data: Dictionary;
  __em?: EntityManager;
  __platform: Platform;
  __config: Configuration;
  __factory: EntityFactory; // internal factory instance that has its own global fork
  __initialized: boolean;
  __originalEntityData?: EntityData<Entity>;
  __loadedProperties: Set<string>;
  __identifier?: EntityIdentifier | EntityIdentifier[];
  __managed: boolean;
  __processing: boolean;
  __schema?: string;
  __populated: boolean;
  __onLoadFired: boolean;
  __reference?: Ref<Entity>;
  __pk?: Primary<Entity>;
  __primaryKeys: Primary<Entity>[];
  __serializationContext: {
    root?: SerializationContext<Entity>;
    populate?: PopulateOptions<Entity>[];
    fields?: Set<string>;
    exclude?: string[];
  };
}

/** Loose entity type used in generic contexts. Equivalent to `Partial<T>`. */
export type AnyEntity<T = any> = Partial<T>;

/** A class (function with prototype) whose instances are of type `T`. */
export type EntityClass<T = any> = Function & { prototype: T };

/** Any valid entity name reference: a class, abstract constructor, or EntitySchema. */
export type EntityName<T = any> = EntityClass<T> | EntityCtor<T> | EntitySchema<T, any>;

/** Resolves the custom repository type for an entity (from `[EntityRepositoryType]`), or falls back to `Fallback`. */
export type GetRepository<
  Entity extends { [k: PropertyKey]: any },
  Fallback,
> = Entity[typeof EntityRepositoryType] extends EntityRepository<any> | undefined
  ? NonNullable<Entity[typeof EntityRepositoryType]>
  : Fallback;

type PolymorphicPrimaryInner<T> = T extends object
  ? Primary<T> extends readonly [infer First, infer Second, ...infer Rest]
    ? readonly [string, First, Second, ...Rest] | [string, First, Second, ...Rest]
    : readonly [string, Primary<T>] | [string, Primary<T>]
  : never;
/**
 * Tuple format for polymorphic FK values: [discriminator, ...pkValues]
 * Distributes over unions, so `Post | Comment` becomes `['post', number] | ['comment', number]`
 * For composite keys like [tenantId, orgId], becomes ['discriminator', tenantId, orgId]
 */
export type PolymorphicPrimary<T> = true extends IsUnion<T> ? PolymorphicPrimaryInner<T> : never;

/** Allowed value types when assigning to an entity data property: the entity itself, its PK, or a polymorphic PK tuple. */
export type EntityDataPropValue<T> = T | Primary<T> | PolymorphicPrimary<T>;
type ExpandEntityProp<T, C extends boolean = false> =
  T extends Record<string, any>
    ? | {
          [K in keyof T as CleanKeys<T, K>]?:
            | EntityDataProp<ExpandProperty<T[K]>, C>
            | EntityDataPropValue<ExpandProperty<T[K]>>
            | null;
        }
      | EntityDataPropValue<ExpandProperty<T>>
    : T;
type ExpandRequiredEntityProp<T, I, C extends boolean> =
  T extends Record<string, any> ? ExpandRequiredEntityPropObject<T, I, C> | EntityDataPropValue<ExpandProperty<T>> : T;

type ExpandRequiredEntityPropObject<T, I = never, C extends boolean = false> = {
  [K in keyof T as RequiredKeys<T, K, I>]:
    | RequiredEntityDataProp<ExpandProperty<T[K]>, T, C>
    | EntityDataPropValue<ExpandProperty<T[K]>>;
} & {
  [K in keyof T as OptionalKeys<T, K, I>]?:
    | RequiredEntityDataProp<ExpandProperty<T[K]>, T, C>
    | EntityDataPropValue<ExpandProperty<T[K]>>
    | null
    | undefined;
};

type NonArrayObject = object & { [Symbol.iterator]?: never };

/** Resolves the allowed input type for a single entity property in `EntityData`. Handles scalars, references, collections, and nested entities. */
export type EntityDataProp<T, C extends boolean> = T extends Date
  ? string | Date
  : T extends Scalar
    ? T
    : T extends ScalarReference<infer U>
      ? EntityDataProp<U, C>
      : T extends { __runtime?: infer Runtime; __raw?: infer Raw }
        ? C extends true
          ? Raw
          : Runtime
        : T extends LazyRef.Brand<infer U>
          ? EntityDataNested<U, C>
          : T extends ReferenceShape<infer U>
            ? EntityDataNested<U, C>
            : T extends CollectionShape<infer U>
              ? U | U[] | EntityDataNested<U & object, C> | EntityDataNested<U & object, C>[]
              : T extends readonly (infer U)[]
                ? [U] extends [NonArrayObject]
                  ? U | U[] | EntityDataNested<U, C> | EntityDataNested<U, C>[]
                  : U[] | EntityDataNested<U, C>[]
                : EntityDataNested<T, C>;

/** Like `EntityDataProp` but used in `RequiredEntityData` context with required/optional key distinction. */
export type RequiredEntityDataProp<T, O, C extends boolean> = T extends Date
  ? string | Date
  : Exclude<T, null> extends RequiredNullable.Brand
    ? T | null
    : T extends Scalar
      ? T
      : T extends ScalarReference<infer U>
        ? RequiredEntityDataProp<U, O, C>
        : T extends { __runtime?: infer Runtime; __raw?: infer Raw }
          ? C extends true
            ? Raw
            : Runtime
          : T extends LazyRef.Brand<infer U>
            ? RequiredEntityDataNested<U, O, C>
            : T extends ReferenceShape<infer U>
              ? RequiredEntityDataNested<U, O, C>
              : T extends CollectionShape<infer U>
                ? U | U[] | RequiredEntityDataNested<U & object, O, C> | RequiredEntityDataNested<U & object, O, C>[]
                : T extends readonly (infer U)[]
                  ? [U] extends [NonArrayObject]
                    ? U | U[] | RequiredEntityDataNested<U, O, C> | RequiredEntityDataNested<U, O, C>[]
                    : U[] | RequiredEntityDataNested<U, O, C>[]
                  : RequiredEntityDataNested<T, O, C>;

/** Nested entity data shape for embedded or related entities within `EntityData`. */
export type EntityDataNested<T, C extends boolean = false> = T extends undefined
  ? never
  : T extends any[]
    ? Readonly<T>
    : EntityData<T, C> | ExpandEntityProp<T, C>;
type UnwrapScalarRef<T> = T extends ScalarReference<infer U> ? U : T;
type EntityDataItem<T, C extends boolean> = C extends false
  ? UnwrapScalarRef<T> | EntityDataProp<T, C>
  : EntityDataProp<T, C>;

/** Nested entity data shape used within `RequiredEntityData` for embedded or related entities. */
export type RequiredEntityDataNested<T, O, C extends boolean> = T extends any[]
  ? Readonly<T>
  : RequiredEntityData<T, O> | ExpandRequiredEntityProp<T, O, C>;

type ExplicitlyOptionalProps<T> =
  | (T extends { [OptionalProps]?: infer K } ? K : never)
  | ({ [K in keyof T]: T[K] extends Opt ? K : never }[keyof T] & {});
type NullableKeys<T, V = null> = { [K in keyof T]: unknown extends T[K] ? never : V extends T[K] ? K : never }[keyof T];
type RequiredNullableKeys<T> = {
  [K in keyof T]: Exclude<T[K], null> extends RequiredNullable.Brand ? K : never;
}[keyof T];
type ProbablyOptionalProps<T> =
  | PrimaryProperty<T>
  | ExplicitlyOptionalProps<T>
  | Exclude<NonNullable<NullableKeys<T, null | undefined>>, RequiredNullableKeys<T>>;

// `Opt<unknown>` collapses to `Opt.Brand` (since `unknown & T = T`), losing the `unknown`.
// Detect this case and restore `unknown` so that `unknown`-typed values are assignable.
// The brand is non-nullable, so first check it against T before stripping nullish values.
type RestoreOptUnknown<T> = Opt.Brand extends T
  ? [Exclude<T, null | undefined>] extends [Opt.Brand]
    ? unknown
    : T
  : T;

type IsOptional<T, K extends keyof T, I> = T[K] extends CollectionShape
  ? true
  : ExtractType<T[K]> extends I
    ? true
    : K extends ProbablyOptionalProps<T>
      ? true
      : false;
type RequiredKeys<T, K extends keyof T, I> = IsOptional<T, K, I> extends false ? CleanKeys<T, K> : never;
type OptionalKeys<T, K extends keyof T, I> = IsOptional<T, K, I> extends false ? never : CleanKeys<T, K>;

// Deferred until the property type is known. Keep the outer unions below inlined, TS errors would print their alias instead.
type WriteForms<Prop, Convert extends boolean> = [Prop] extends [infer Value]
  ? unknown extends Value
    ? never
    : RestoreOptUnknown<Value> | EntityDataItem<Value & {}, Convert>
  : never;

type CreateForms<Prop, Owner, Convert extends boolean> = [Prop] extends [infer Value]
  ? unknown extends Value
    ? never
    : | RestoreOptUnknown<Value>
      | RequiredEntityDataProp<Value, Owner, Convert>
      | Primary<Value>
      | PolymorphicPrimary<Value>
      | Raw
  : never;

/** Data shape for creating or updating entities. All properties are optional. Used in `em.create()` and `em.assign()`. */
export type EntityData<T, C extends boolean = false> = {
  // `null` and raw SQL stay visible for generic assignments
  [K in EntityKey<T>]?: T[K] | (C extends boolean ? Raw | null : never) | WriteForms<T[K], C>;
};

/**
 * Data shape for `em.create()` with required/optional distinction based on entity metadata.
 * Properties with defaults, nullable types, `Opt` brand, or `[OptionalProps]` declaration are optional.
 * `I` excludes additional types from being required (used for inverse side of relations).
 */
export type RequiredEntityData<T, I = never, C extends boolean = false> = {
  [K in keyof T as RequiredKeys<T, K, I>]: T[K] | CreateForms<T[K], T, C>;
} & {
  [K in keyof T as OptionalKeys<T, K, I>]?: T[K] | CreateForms<T[K], T, C> | null;
};
/** `EntityData<T>` extended with an index signature, allowing arbitrary additional properties. */
export type EntityDictionary<T> = EntityData<T> & Record<any, any>;

type ExtractEagerProps<T> = T extends { [EagerProps]?: infer PK } ? PK : never;

type Relation<T> = {
  [P in keyof T as T[P] extends unknown[] | Record<string | number | symbol, unknown> ? P : never]?: T[P];
};

/** Identity type that can be used to get around issues with cycles in bidirectional relations. It will disable reflect-metadata inference. */
export type Rel<T> = T;

/** Alias for `ScalarReference` (see {@apilink Ref}). */
export type ScalarRef<T> = ScalarReference<T>;

/**
 * Type-level marker for a to-one relation that is **direct at runtime** (no `Reference` wrapper) but
 * **restricted at compile time** until narrowed via `Loaded<>`.
 *
 * Use as the property type on a `@ManyToOne`/`@OneToOne` relation that does **not** have `ref: true`:
 *
 * ```ts
 * @ManyToOne(() => User)
 * author!: LazyRef<User>;
 * ```
 *
 * Semantics:
 * - **Runtime**: identical to a plain direct relation — `article.author` is a `User` instance (stub or hydrated),
 *   `article.author instanceof User` is `true`, no `Reference` object is created.
 * - **Type (unloaded view)**: only the primary key is accessible. Accessing other properties is a compile error.
 * - **Type (loaded view)**: once the relation is in the populate hint of a `Loaded<Entity, 'author'>`, it narrows
 *   back to the full entity — no `.$` or `.get()` indirection needed.
 *
 * Note: the safety is purely compile-time. JS code or `as any` casts bypass it.
 */
export type LazyRef<T extends object> =
  IsAny<T> extends true ? LazyRef.Brand<T> : { [K in PrimaryProperty<T> & keyof T]: T[K] } & LazyRef.Brand<T>;
// eslint-disable-next-line @typescript-eslint/no-redeclare
export declare namespace LazyRef {
  // eslint-disable-next-line @typescript-eslint/naming-convention
  const __lazyRef: unique symbol;
  export interface Brand<T> {
    [__lazyRef]?: (arg: T) => T;
  }
}

/**
 * The brand's only key is optional, so an object type without named properties (like `Record<string, number>`)
 * extends `LazyRef.Brand<infer U>` too, with `U` inferred as `unknown`. `LazyRef<T>` needs `T extends object`,
 * so an `unknown` target means the type is not a `LazyRef` and resolves to `Fallback`. `any` stays `any`.
 * Only checked once `unknown extends U` holds, so a real `LazyRef` skips it.
 */
type NotLazyRef<U, Fallback> = IsAny<U> extends true ? U : Fallback;

/** Alias for `Reference<T> & { id: number }` (see {@apilink Ref}). */
export type EntityRef<T extends object> =
  true extends IsUnknown<PrimaryProperty<T>>
    ? Reference<T>
    : IsAny<T> extends true
      ? Reference<T>
      : { [K in PrimaryProperty<T> & keyof T]: T[K] } & Reference<T>;

/**
 * Ref type represents a `Reference` instance, and adds the primary keys to its prototype automatically, so you can do
 * `ref.id` instead of `ref.unwrap().id`. It resolves to either `ScalarRef` or `EntityRef`, based on the type argument.
 */
export type Ref<T> = T extends any // we need this to get around `Ref<boolean>` expansion to `Ref<true> | Ref<false>`
  ? IsAny<T> extends true
    ? Reference<T & object>
    : T extends Scalar
      ? ScalarReference<T>
      : EntityRef<T & object>
  : never;

type ExtractHiddenProps<T> =
  | (T extends { [HiddenProps]?: infer K } ? K : never)
  | ({ [K in keyof T]: T[K] extends Primitive ? (T[K] extends Hidden ? K : never) : never }[keyof T] & {});
type ExcludeHidden<T, K extends keyof T> = K extends ExtractHiddenProps<T> ? never : K;
type ExtractConfig<T> = T extends { [Config]?: infer K } ? K & TypeConfig : TypeConfig;
type PreferExplicitConfig<E, I> = IsNever<E, I, E>;
type PrimaryOrObject<T, U, C extends TypeConfig> = PreferExplicitConfig<C, ExtractConfig<T>>['forceObject'] extends true
  ? { [K in PrimaryProperty<U> & keyof U]: U[K] }
  : Primary<U>;

type DTOWrapper<T, C extends TypeConfig, Flat extends boolean> = Flat extends true
  ? EntityDTOFlat<T, C>
  : EntityDTO<T, C>;

/** Resolves the serialized (DTO) type for a single entity property. Unwraps references, collections, and custom serialized types. */
export type EntityDTOProp<E, T, C extends TypeConfig = never, Flat extends boolean = false> = T extends Scalar
  ? T extends { __serialized?: infer U }
    ? IsUnknown<U> extends false
      ? U
      : T
    : T
  : T extends ScalarReference<infer U>
    ? U
    : T extends { __serialized?: infer U }
      ? IsUnknown<U> extends false
        ? U
        : T
      : T extends LoadedReferenceShape<infer U>
        ? DTOWrapper<U, C, Flat>
        : T extends ReferenceShape<infer U>
          ? PrimaryOrObject<E, U, C>
          : T extends LoadedCollectionShape<infer U>
            ? DTOWrapper<U & object, C, Flat>[]
            : T extends CollectionShape<infer U>
              ? PrimaryOrObject<E, U & object, C>[]
              : T extends readonly (infer U)[]
                ? U extends Scalar
                  ? T
                  : EntityDTOProp<E, U, C, Flat>[]
                : T extends Relation<T>
                  ? DTOWrapper<T, C, Flat>
                  : T;

// ideally this should also mark not populated collections as optional, but that would be breaking
// Extract base entity type from Loaded<T> to avoid expensive type checks on complex Loaded types
type UnwrapLoadedEntity<T> = T extends { [__loadedType]?: infer U } ? NonNullable<U> : T;
type DTOProbablyOptionalProps<T> = NonNullable<NullableKeys<UnwrapLoadedEntity<T>, undefined>>;
type DTOIsOptional<T, K extends keyof T> = T[K] extends LoadedCollectionShape
  ? false
  : K extends PrimaryProperty<UnwrapLoadedEntity<T>>
    ? false
    : K extends DTOProbablyOptionalProps<T>
      ? true
      : false;
type DTORequiredKeys<T, K extends keyof T> =
  DTOIsOptional<T, K> extends false ? ExcludeHidden<T, K> & CleanKeys<T, K> : never;
type DTOOptionalKeys<T, K extends keyof T> =
  DTOIsOptional<T, K> extends false ? never : ExcludeHidden<T, K> & CleanKeys<T, K>;

/**
 * Plain object (DTO) representation of an entity as returned by `toObject()` / `toPOJO()`.
 * Unwraps references to PKs, collections to arrays, and respects hidden properties.
 */
export type EntityDTO<T, C extends TypeConfig = never> = {
  [K in keyof T as DTORequiredKeys<T, K>]: EntityDTOProp<T, T[K], C> | AddOptional<T[K]>;
} & {
  [K in keyof T as DTOOptionalKeys<T, K>]?: EntityDTOProp<T, T[K], C> | AddOptional<T[K]>;
};

/**
 * @internal
 * 1-pass variant of EntityDTO — ~2x cheaper to resolve but all keys are required
 * (optional keys use `| undefined` in value type instead of `?` modifier).
 * Use only for internal type computations (output types), never as a user-facing
 * function parameter type where generic assignability checks are needed.
 */
export type EntityDTOFlat<T, C extends TypeConfig = never> = {
  [K in keyof T as ExcludeHidden<T, K> & CleanKeys<T, K>]: EntityDTOProp<T, T[K], C, true> | AddOptional<T[K]>;
};

/**
 * @internal
 * Single-pass fused type that combines Loaded + EntityDTO into one mapped type.
 * ~40x faster than `EntityDTO<Loaded<T, H>>` for populated entities.
 */
type SerializeTopHints<H extends string> = H extends `${infer Top}.${string}` ? Top : H;
type SerializeSubHints<K extends string, H extends string> = H extends `${K}.${infer Rest}` ? Rest : never;
type SerializeSubFields<K extends string, F extends string> = K extends F
  ? '*'
  : [F extends `${K & string}.${infer Rest}` ? Rest : never] extends [never]
    ? '*'
    : F extends `${K & string}.${infer Rest}`
      ? Rest
      : never;
type SerializeFieldsFilter<T, K extends keyof T, F extends string, KeepPK extends boolean = true> = K extends
  | Prefix<T, F>
  | (KeepPK extends true ? PrimaryProperty<T> : never)
  ? K
  : never;
type SerializePropValue<T, K extends keyof T, H extends string, C extends TypeConfig = never> =
  K & string extends SerializeTopHints<H>
    ? NonNullable<T[K]> extends CollectionShape<infer U>
      ? SerializeDTO<U & object, SerializeSubHints<K & string, H>, never, C>[]
      : SerializeDTO<ExpandProperty<T[K]>, SerializeSubHints<K & string, H>, never, C> | Extract<T[K], null | undefined>
    : EntityDTOProp<T, T[K], C>;
type SerializePropValueWithFields<
  T,
  K extends keyof T,
  H extends string,
  C extends TypeConfig,
  F extends string,
  KeepPK extends boolean = true,
> =
  K & string extends SerializeTopHints<H>
    ? NonNullable<T[K]> extends CollectionShape<infer U>
      ? SerializeDTO<
          U & object,
          SerializeSubHints<K & string, H>,
          never,
          C,
          SerializeSubFields<K & string, F>,
          KeepPK
        >[]
      : | SerializeDTO<
            ExpandProperty<T[K]>,
            SerializeSubHints<K & string, H>,
            never,
            C,
            SerializeSubFields<K & string, F>,
            KeepPK
          >
        | Extract<T[K], null | undefined>
    : EntityDTOProp<T, T[K], C>;

/**
 * Resolves a user-provided `Fields` generic to the value passed to `SerializeDTO`'s `F` parameter:
 * `never` (no `fields` option) falls back to `Default` (typically `'*'` or the entity's `ExtractFieldsHint`).
 */
export type ResolveSerializeFields<Fields extends string, Default extends string = '*'> = [Fields] extends [never]
  ? Default
  : Fields;

/**
 * Whether the explicit `serialize()` path should keep primary keys in the output. When the user does not provide
 * a `fields` option (`Fields = never`), behave like `toObject()` and keep PKs; when they do, treat it as a strict
 * whitelist so PKs are dropped unless listed.
 */
export type SerializeFieldsKeepPK<Fields extends string> = [Fields] extends [never] ? true : false;

/**
 * Return type of `serialize()`. Combines Loaded + EntityDTO in a single pass for better performance.
 * Respects populate hints (`H`), exclude hints (`E`), and fields hints (`F`).
 *
 * `KeepPK` controls whether primary keys are auto-included when narrowing by `F`. The `toObject()` path keeps the
 * default `true` (PKs always present); the explicit `serialize()` path passes `false` so the user-provided `fields`
 * option is a strict whitelist that can drop PKs from the output.
 */
export type SerializeDTO<
  T,
  H extends string = never,
  E extends string = never,
  C extends TypeConfig = never,
  F extends string = '*',
  KeepPK extends boolean = true,
> = string extends H
  ? EntityDTOFlat<T, C>
  : [F] extends ['*']
    ? {
        [K in keyof T as ExcludeHidden<T, K> & CleanKeys<T, K> & (IsNever<E> extends true ? K : Exclude<K, E>)]:
          | SerializePropValue<T, K, H, C>
          | Extract<T[K], null | undefined>;
      }
    : {
        [
          K in keyof T as ExcludeHidden<T, K> &
            CleanKeys<T, K> &
            (IsNever<E> extends true ? K : Exclude<K, E>) &
            SerializeFieldsFilter<T, K, F, KeepPK>
        ]: SerializePropValueWithFields<T, K, H, C, F, KeepPK> | Extract<T[K], null | undefined>;
      };

type TargetKeys<T> = T extends EntityClass<infer P> ? keyof P : keyof T;
type PropertyName<T> = IsUnknown<T> extends false ? TargetKeys<T> : string;
/** Resolved `through` option of a virtual to-one relation, populated during discovery. */
export interface ThroughRelation {
  entity: EntityClass;
  where?: FilterQuery<any>;
  orderBy?: QueryOrderMap<any>[];
  /** M:1 property on the `through` entity pointing back to the owner. */
  ownerProperty: string;
  /** M:1 property on the `through` entity pointing to the target, undefined when the target is selected directly. */
  targetProperty?: string;
}

/** Table reference object passed to formula callbacks, including alias and schema information. */
export type FormulaTable = {
  alias: string;
  name: string;
  schema?: string;
  qualifiedName: string;
  toString: () => string;
};

/**
 * Table reference for schema callbacks (indexes, checks, generated columns).
 * Unlike FormulaTable, this has no alias since schema generation doesn't use query aliases.
 */
export type SchemaTable = { name: string; schema?: string; qualifiedName: string; toString: () => string };

/**
 * Column mapping for formula callbacks. Maps property names to fully-qualified alias.fieldName.
 * Has toString() returning the main alias for backwards compatibility with old formula syntax.
 * @example
 * // New recommended syntax - use cols.propName for fully-qualified references
 * formula: cols => `${cols.firstName} || ' ' || ${cols.lastName}`
 *
 * // Old syntax still works - cols.toString() returns the alias
 * formula: cols => `${cols}.first_name || ' ' || ${cols}.last_name`
 */
export type FormulaColumns<T> = Record<PropertyName<T>, string> & { toString(): string };

/**
 * Column reference for schema callbacks. Behaves like a string (coercible via `toString()`),
 * with arbitrary nested property access for embedded sub-columns (e.g. `cols.address.city`).
 */
export type SchemaColumnRef = string & { readonly [key: string]: SchemaColumnRef };

/**
 * Column mapping for schema callbacks (indexes, checks, generated columns).
 * Maps property names to field names. For TPT entities, only includes properties
 * that belong to the current table (not inherited properties from parent tables).
 * Embedded properties expose their sub-columns via nested access (e.g. `cols.address.city`),
 * while coercing to the embedded property's own column name via `toString()` (matches the
 * pre-7712 behaviour, regardless of any custom `prefix`).
 */
export type SchemaColumns<T> = Record<PropertyName<T>, SchemaColumnRef>;

/**
 * Callback for custom index expressions. Receives column mappings, table info, and the index name.
 * The runtime `columns` object includes nested entries for embedded properties (see `SchemaColumnRef`);
 * cast to `SchemaColumns<T>` if you need typed nested access.
 */
export type IndexCallback<T> = (
  columns: Record<PropertyName<T>, string>,
  table: SchemaTable,
  indexName: string,
) => string | Raw;
/** Callback for computed (formula) properties. Receives column mappings and table info, returns a SQL expression. */
export type FormulaCallback<T> = (columns: FormulaColumns<T>, table: FormulaTable) => string | Raw;

/** Callback for CHECK constraint expressions. Receives column mappings and table info. */
export type CheckCallback<T> = (columns: SchemaColumns<T>, table: SchemaTable) => string | Raw;

/** Callback for row level security policy expressions. Receives column mappings and table info. */
export type PolicyCallback<T> = (columns: SchemaColumns<T>, table: SchemaTable) => string | Raw;

/** Callback for trigger body expressions. Receives column mappings and table info. */
export type TriggerCallback<T> = (columns: Record<PropertyName<T>, string>, table: SchemaTable) => string | Raw;

/**
 * Callback for generated (computed) column expressions. Receives column mappings and table info.
 * The runtime `columns` object includes nested entries for embedded properties (see `SchemaColumnRef`);
 * cast to `SchemaColumns<T>` if you need typed nested access.
 */
export type GeneratedColumnCallback<T> = (columns: Record<PropertyName<T>, string>, table: SchemaTable) => string | Raw;

/** Definition of a CHECK constraint on a table or property. */
export interface CheckConstraint<T = any> {
  name?: string;
  property?: string;
  expression: string | Raw | CheckCallback<T>;
}

/** Definition of a PostgreSQL row level security policy on a table. */
export interface PolicyDef<T = any> {
  /** Policy name. Auto-generated if omitted. */
  name?: string;
  /** DML command the policy applies to. Defaults to `'all'`. */
  command?: 'select' | 'insert' | 'update' | 'delete' | 'all';
  /** Whether the policy is permissive (OR-combined) or restrictive (AND-combined). Defaults to `'permissive'`. */
  type?: 'permissive' | 'restrictive';
  /** Database roles the policy applies to. Defaults to `PUBLIC`. */
  roles?: string[];
  /** `USING` expression filtering visible rows. Can be a string, Raw query, or callback receiving column name mappings. */
  using?: string | Raw | PolicyCallback<T>;
  /** `WITH CHECK` expression validating written rows. Can be a string, Raw query, or callback receiving column name mappings. */
  check?: string | Raw | PolicyCallback<T>;
}

/** Per-context database session state applied for row level security (session variables and role). */
export interface SessionContext {
  /** Session variables set via `set_config`, typically referenced by RLS policies through `current_setting()`. `Date` values are serialized to ISO 8601. */
  variables?: Dictionary<string | number | boolean | Date>;
  /** Database role to switch to for the duration of the context (`set local role` / `set role`). */
  role?: string;
}

/** Definition of a database trigger on a table. */
export interface TriggerDef<T = any> {
  /** Trigger name. Auto-generated if omitted. */
  name?: string;
  /** When the trigger fires relative to the event. */
  timing: 'before' | 'after' | 'instead of';
  /** Which DML events activate the trigger. */
  events: ('insert' | 'update' | 'delete' | 'truncate')[];
  /** Whether the trigger fires once per row or per statement. Defaults to `'row'`. */
  forEach?: 'row' | 'statement';
  /** SQL body of the trigger. Can be a string, Raw query, or callback receiving column name mappings. */
  body?: string | Raw | TriggerCallback<T>;
  /** Optional SQL WHEN condition for the trigger. */
  when?: string;
  /** Raw DDL escape hatch — full CREATE TRIGGER statement. Mutually exclusive with `body`. */
  expression?: string;
  /** Creates a deferrable constraint trigger with the given initial mode (PostgreSQL only). Requires `timing: 'after'` and `forEach: 'row'`. */
  deferMode?: DeferMode | `${DeferMode}`;
}

export type RoutineParamDirection = 'in' | 'out' | 'inout';

/** Mirrors MySQL/MariaDB's `SQL DATA ACCESS` clause; ignored by other dialects. */
export type RoutineDataAccess = 'contains-sql' | 'no-sql' | 'reads-sql-data' | 'modifies-sql-data';

export type RoutineSecurity = 'invoker' | 'definer';

export type RoutineKind = 'procedure' | 'function';

export type RoutineIgnoreField = 'body' | 'comment' | 'security' | 'deterministic' | 'definer';

export type RoutineParamMap<T> = Record<PropertyName<T>, string>;

export type RoutineBodyCallback<T> = (params: RoutineParamMap<T>, em: any) => string | Raw;

/**
 * Routine return shape:
 *  - omitted/`void`: procedures with no result set
 *  - `() => Entity` (single or tuple): hydrated row arrays, one per result set
 *  - `{ type: Type<...> }`: scalar function return — runtime/column types both inferred
 *    from the {@link Type} generics
 *  - `{ runtimeType, columnType }`: scalar function return with explicit SQL+TS types
 *  - `{ hydrate }`: fully custom row mapping
 */
export type RoutineReturns<T = unknown> =
  | (() => EntityName<any>)
  | (() => EntityName<any>)[]
  | { type: Type<unknown> | Constructor<Type<unknown>>; nullable?: boolean }
  | {
      runtimeType: RoutineRuntimeType;
      columnType?: string;
      nullable?: boolean;
      customType?: Type<unknown> | Constructor<Type<unknown>>;
    }
  | { hydrate: (rows: Dictionary[][], args: T, em: any) => unknown };

/** JS fallback registered as a UDF on SQLite (better-sqlite3). Functions only. */
export type RoutineJsBody<T> = (params: T) => unknown;

export interface RoutineDef<T = any> {
  type: RoutineKind;
  name?: string;
  schema?: string;
  comment?: string;
  security?: RoutineSecurity;
  /** User the routine runs as when `security: 'definer'`. */
  definer?: string;
  deterministic?: boolean;
  /** MySQL/MariaDB only. */
  dataAccess?: RoutineDataAccess;
  language?: 'sql' | 'plpgsql' | 'tsql' | 'plsql' | AnyString;
  /** Mutually exclusive with `expression`. */
  body?: string | Raw | RoutineBodyCallback<T>;
  /** Raw `CREATE PROCEDURE`/`FUNCTION` escape hatch — schema diff can't detect changes. Prefer `body`. */
  expression?: string;
  /** JS fallback registered as a UDF on SQLite (better-sqlite3). Functions only. */
  bodyJs?: RoutineJsBody<T>;
  returns?: RoutineReturns<T>;
  /** Skip selected fields in schema diff; useful when the engine normalises the body differently. */
  ignoreSchemaChanges?: RoutineIgnoreField[];
}

export interface RoutineProperty<Owner = any> {
  name: EntityKey<Owner>;
  /** SQL string, or a `Type` instance (resolved to the dialect column type at schema-gen time via `getColumnType`). */
  type: keyof typeof types | AnyString | Type<unknown>;
  runtimeType: EntityProperty['runtimeType'];
  /** Singleton array to align with EntityProperty's `columnTypes`/Type API surface. */
  columnTypes: string[];
  customType?: Type<unknown>;
  direction: RoutineParamDirection;
  /** Required for OUT/INOUT params — wraps the JS-side value in `ScalarReference`. */
  ref?: boolean;
  length?: number;
  precision?: number;
  scale?: number;
  nullable?: boolean;
  /** Default expression used when the caller omits the parameter, where the dialect supports it. */
  defaultRaw?: string;
  /** Original declaration order, used to rebuild positional argument lists. */
  index: number;
}

export interface RoutineParamConfig {
  runtimeType?: RoutineRuntimeType;
  type?: keyof typeof types | AnyString | Type<any> | Constructor<Type<any>>;
  direction?: RoutineParamDirection;
  ref?: boolean;
  length?: number;
  precision?: number;
  scale?: number;
  nullable?: boolean;
  defaultRaw?: string;
  /** Marshals the param via `Type.convertToDatabaseValue` inbound and `convertToJSValue` outbound. */
  customType?: Type<unknown> | Constructor<Type<unknown>>;
}

/** Routine declaration shape accepted by the {@link Routine} class. */
export interface RoutineConfig<T = any> extends Omit<RoutineDef<T>, 'name'> {
  name: string;
  /** Order is preserved from `Object.keys`. */
  params?: Record<string, RoutineParamConfig>;
}

export type RoutineRuntimeTypeMap = {
  string: string;
  number: number;
  boolean: boolean;
  bigint: bigint;
  Buffer: Buffer;
  Date: Date;
  object: Dictionary;
  any: any;
};

/** Narrow union (vs `EntityProperty['runtimeType']`) so literals survive `const` inference and feed args/return inference. */
export type RoutineRuntimeType = keyof RoutineRuntimeTypeMap;

type RoutineRuntimeOf<R> = R extends keyof RoutineRuntimeTypeMap ? RoutineRuntimeTypeMap[R] : unknown;

type Nullify<P, V> = P extends { nullable: true } ? V | null : V;

type StripSqlTypeArgs<S extends string> = S extends `${infer Base}(${string}` ? Base : S;

type SqlStringTypes =
  | 'varchar'
  | 'char'
  | 'character'
  | 'nvarchar'
  | 'nchar'
  | 'text'
  | 'mediumtext'
  | 'longtext'
  | 'tinytext'
  | 'ntext'
  | 'clob'
  | 'nclob'
  | 'citext'
  | 'xml'
  | 'uuid'
  | 'string'
  | 'decimal'
  | 'numeric'
  | 'money'
  | 'bigint'
  | 'int8'
  | 'bigserial';

type SqlNumberTypes =
  | 'int'
  | 'integer'
  | 'smallint'
  | 'tinyint'
  | 'mediumint'
  | 'int2'
  | 'int4'
  | 'serial'
  | 'smallserial'
  | 'real'
  | 'float'
  | 'float4'
  | 'float8'
  | 'double';

type SqlBooleanTypes = 'boolean' | 'bool' | 'bit';

type SqlDateTypes =
  | 'date'
  | 'datetime'
  | 'datetime2'
  | 'smalldatetime'
  | 'timestamp'
  | 'timestamptz'
  | 'time'
  | 'timetz';

type SqlJsonTypes = 'json' | 'jsonb';

type SqlBufferTypes =
  | 'blob'
  | 'tinyblob'
  | 'mediumblob'
  | 'longblob'
  | 'binary'
  | 'varbinary'
  | 'bytea'
  | 'bytes'
  | 'image'
  | 'raw';

type SqlTypeMap = { [K in SqlStringTypes]: string } & { [K in SqlNumberTypes]: number } & {
  [K in SqlBooleanTypes]: boolean;
} & { [K in SqlDateTypes]: Date } & { [K in SqlJsonTypes]: Dictionary } & { [K in SqlBufferTypes]: Buffer } & {
  'character varying': string;
  'double precision': number;
  'time with time zone': Date;
  'timestamp with time zone': Date;
  'long raw': Buffer;
};

type LookupSqlType<K> = K extends keyof SqlTypeMap ? SqlTypeMap[K] : any;

/**
 * Maps a SQL-flavoured `type` string (e.g. `'varchar(255)'`, `'int'`, `'timestamp'`) to a TS
 * runtime type, used as a fallback when {@link RoutineParamConfig} does not declare an explicit
 * `runtimeType`. Length/precision arguments are stripped, the lowercase token is matched
 * against {@link SqlTypeMap}. `decimal`/`numeric`/`money`/`bigint` default to `string` since
 * drivers typically return them as strings to preserve precision; opt in to `number` or
 * `bigint` via `runtimeType` when the value range is safe. Unrecognised or genuinely
 * ambiguous types (`refcursor`, `sys_refcursor`, …) fall through to `any`.
 */
export type SqlTypeToTs<S> = S extends string
  ? Lowercase<S> extends `tinyint(1)${string}`
    ? boolean
    : LookupSqlType<StripSqlTypeArgs<Lowercase<S>>>
  : any;

/** Strips `null | undefined` from a `Type<JSType, _>` JSType, so e.g. `StringType extends Type<string | null | undefined>` resolves to `string`. */
type TypeJsType<T> =
  T extends Type<infer J, any>
    ? Exclude<J, null | undefined>
    : T extends new (...args: any[]) => Type<infer J, any>
      ? Exclude<J, null | undefined>
      : never;

/**
 * TS value type for a single routine parameter. Resolution order:
 *
 * 1. explicit `runtimeType`
 * 2. `type` set to a {@link Type} class or instance — JSType is extracted from the Type generic
 * 3. `type` set to a SQL string — mapped via {@link SqlTypeToTs}
 * 4. fallback `any`
 *
 * `ref: true` wraps the result in `ScalarReference`; `nullable: true` adds `| null`.
 */
export type RoutineParamValue<P> = P extends { runtimeType: infer R }
  ? P extends { ref: true }
    ? ScalarReference<Nullify<P, RoutineRuntimeOf<R>>>
    : Nullify<P, RoutineRuntimeOf<R>>
  : P extends { type: infer T }
    ? [TypeJsType<T>] extends [never]
      ? T extends string
        ? P extends { ref: true }
          ? ScalarReference<Nullify<P, SqlTypeToTs<T>>>
          : Nullify<P, SqlTypeToTs<T>>
        : P extends { ref: true }
          ? ScalarReference<any>
          : any
      : P extends { ref: true }
        ? ScalarReference<Nullify<P, TypeJsType<T>>>
        : Nullify<P, TypeJsType<T>>
    : P extends { ref: true }
      ? ScalarReference<any>
      : any;

/** Default `TArgs` for {@link Routine}; consumers use {@link RoutineArgs}, which honours overrides from {@link Routine.create}. */
export type RoutineArgsOf<Config> = Config extends { params: infer P }
  ? P extends Record<string, RoutineParamConfig>
    ? { [K in keyof P]: RoutineParamValue<P[K]> }
    : Record<string, unknown>
  : Record<string, unknown>;

/** Default `TReturn` for {@link Routine}; consumers use {@link RoutineReturn}, which honours overrides from {@link Routine.create}. */
export type RoutineReturnOf<Config> = Config extends { returns: infer R }
  ? R extends { runtimeType: infer RT }
    ? Nullify<R, RoutineRuntimeOf<RT>>
    : R extends { type: infer T }
      ? [TypeJsType<T>] extends [never]
        ? unknown
        : Nullify<R, TypeJsType<T>>
      : R extends readonly (() => EntityName<any>)[]
        ? { [K in keyof R]: R[K] extends () => EntityName<infer E> ? E[] : never }
        : R extends () => EntityName<infer E>
          ? E[]
          : R extends { hydrate: (...args: any[]) => infer H }
            ? Awaited<H>
            : void
  : void;

export type RoutineArgs<R> = R extends Routine<any, infer A, any> ? A : Record<string, unknown>;

export type RoutineReturn<R> = R extends Routine<any, any, infer Re> ? Re : unknown;

/** Branded string that accepts any string value while preserving autocompletion for known literals. */
export type AnyString = string & {};

/** Describes a single property (column, relation, or embedded) within an entity's metadata. */
export interface EntityProperty<Owner = any, Target = any> {
  name: EntityKey<Owner>;
  entity: () => EntityName<Owner>;
  target: EntityClass<Target>;
  type: keyof typeof types | AnyString;
  runtimeType: 'number' | 'string' | 'boolean' | 'bigint' | 'Buffer' | 'Date' | 'object' | 'any' | AnyString;
  targetMeta?: EntityMetadata<Target>;
  columnTypes: string[];
  generated?: string | Raw | GeneratedColumnCallback<Owner>;
  customType?: Type<any>;
  customTypes: (Type<any> | undefined)[];
  /** @internal Columns of the composite key a condition on this relation is compared to. */
  keyColumns?: KeyColumn[];
  hasConvertToJSValueSQL: boolean;
  hasConvertToDatabaseValueSQL: boolean;
  autoincrement?: boolean;
  sequence?: SequenceOptions;
  returning?: boolean;
  primary?: boolean;
  serializedPrimaryKey: boolean;
  groups?: string[];
  lazy?: boolean;
  array?: boolean;
  length?: number;
  precision?: number;
  scale?: number;
  kind: ReferenceKind;
  ref?: boolean;
  fieldNames: string[];
  fieldNameRaw?: string;
  default?: string | number | boolean | null;
  defaultRaw?: string;
  formula?: FormulaCallback<Owner>;
  filters?: FilterOptions;
  prefix?: string | boolean;
  prefixMode?: EmbeddedPrefixMode;
  embedded?: [EntityKey<Owner>, EntityKey<Owner>];
  embeddedPath?: string[];
  embeddable: EntityClass<Owner>;
  embeddedProps: Dictionary<EntityProperty>;
  discriminatorColumn?: string; // for poly embeddables only
  discriminator?: string; // property name for polymorphic relations discriminator
  polymorphic?: boolean; // marks this relation as polymorphic (pointing to multiple entity types)
  polymorphTargets?: EntityMetadata[]; // array of target entity metadata for polymorphic relations
  discriminatorMap?: Dictionary<EntityClass<Target>>; // maps discriminator values to entity classes
  discriminatorValue?: string; // the value to use in the discriminator column for this entity (M:N polymorphic)
  object?: boolean;
  index?: boolean | string;
  unique?: boolean | string;
  nullable?: boolean;
  inherited?: boolean;
  renamedFrom?: string; // Original property name for STI conflict resolution
  stiMerged?: boolean; // Property type was merged from multiple polymorphic variants
  stiFieldNames?: string[]; // All field names for STI with conflicting columns (flattened)
  stiFieldNameMap?: Dictionary<string>; // Maps discriminator value to field name
  unsigned?: boolean;
  mapToPk?: boolean;
  persist?: boolean;
  hydrate?: boolean;
  hidden?: boolean;
  encrypted?: boolean | EncryptedOptions;
  blindIndex?: EntityKey<Owner>; // name of the property holding the blind index of this encrypted property
  blindIndexOf?: EntityKey<Owner>; // name of the encrypted property this property holds the blind index of
  enum?: boolean;
  items?: (number | string)[];
  nativeEnumName?: string; // for postgres, by default it uses text column with check constraint
  version?: boolean;
  concurrencyCheck?: boolean;
  eager?: boolean;
  setter?: boolean;
  getter?: boolean;
  getterName?: keyof Owner;
  accessor?: EntityKey<Owner>;
  cascade: Cascade[];
  orphanRemoval?: boolean;
  onCreate?: (entity: Owner, em: EntityManager) => any;
  onUpdate?: (entity: Owner, em: EntityManager) => any;
  deleteRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;
  updateRule?: 'cascade' | 'no action' | 'set null' | 'set default' | AnyString;
  strategy?: LoadStrategy;
  owner: boolean;
  inversedBy: EntityKey<Target>;
  mappedBy: EntityKey<Target>;
  where?: FilterQuery<Target>; // only for 1:M and M:N
  orderBy?: QueryOrderMap<Owner> | QueryOrderMap<Owner>[];
  customOrder?: string[] | number[] | boolean[];
  fixedOrder?: boolean;
  fixedOrderColumn?: string;
  pivotTable: string;
  pivotEntity: EntityClass<Target>;
  through?: ThroughRelation;
  joinColumns: string[];
  ownColumns: string[];
  inverseJoinColumns: string[];
  referencedColumnNames: string[];
  referencedTableName: string;
  referencedPKs: EntityKey<Owner>[];
  /** @internal target properties behind a composite FK that references more than the target PK and owns all its columns */
  referencedProps?: EntityProperty[];
  targetKey?: string;
  serializer?: (value: any, options?: SerializeOptions<any>) => any;
  serializedName?: string;
  comment?: string;
  collation?: string;
  /** mysql only */
  extra?: string;
  userDefined?: boolean;
  optional?: boolean; // for ts-morph
  ignoreSchemaChanges?: ('type' | 'extra' | 'default' | 'collation')[];
  deferMode?: DeferMode;
  createForeignKeyConstraint: boolean; // To enable/disable foreign-key constraint creation, per relation
  foreignKeyName?: string;
}

/**
 * Runtime metadata for an entity, holding its properties, relations, indexes, hooks, and more.
 * Created during metadata discovery and used throughout the ORM lifecycle.
 */
export class EntityMetadata<Entity = any, Class extends EntityCtor<Entity> = EntityCtor<Entity>> {
  private static counter = 0;
  readonly _id: number = 1000 * EntityMetadata.counter++; // keep the id >= 1000 to allow computing cache keys by simple addition
  readonly propertyOrder: Map<string, number> = new Map();

  constructor(meta: Partial<EntityMetadata> = {}) {
    this.properties = {} as any;
    this.props = [];
    this.primaryKeys = [];
    this.filters = {};
    this.hooks = {};
    this.indexes = [];
    this.uniques = [];
    this.checks = [];
    this.triggers = [];
    this.policies = [];
    this.referencingProperties = [];
    this.concurrencyCheckKeys = new Set();
    Object.assign(this, meta);
    const name = meta.className ?? meta.name;

    if (!this.class && name) {
      let Parent: any;

      if (typeof this.extends === 'function') {
        Parent = this.extends;
      } else if (this.extends != null && typeof (this.extends as any).class === 'function') {
        Parent = (this.extends as any).class;
      }

      const Class = Parent ? { [name]: class extends Parent {} }[name] : { [name]: class {} }[name];
      this.class = Class as any;
    }
  }

  addProperty(prop: Partial<EntityProperty<Entity>>) {
    this.properties[prop.name!] = prop as EntityProperty<Entity>;
    this.propertyOrder.set(prop.name!, this.props.length);
    this.sync();
  }

  removeProperty(name: string, sync = true) {
    delete this.properties[name as EntityKey<Entity>];
    this.propertyOrder.delete(name);

    if (sync) {
      this.sync();
    }
  }

  /** For TPT entities, the version column exists only on the table of the entity that declares it. */
  ownsVersionProperty(): boolean {
    if (!this.versionProperty) {
      return false;
    }

    return this.inheritanceType !== 'tpt' || !this.ownProps || this.ownProps.some(p => p.name === this.versionProperty);
  }

  /** For TPT entities, concurrency check columns exist only on the table of the entity that declares them. */
  getOwnConcurrencyCheckKeys(): EntityKey<Entity>[] {
    const keys = [...this.concurrencyCheckKeys];

    if (this.inheritanceType !== 'tpt' || !this.ownProps) {
      return keys;
    }

    return keys.filter(key => this.ownProps!.some(p => p.name === key));
  }

  /** Whether updates of this table are guarded by a version property or concurrency check columns it owns. */
  hasOptimisticLock(): boolean {
    return this.ownsVersionProperty() || this.getOwnConcurrencyCheckKeys().length > 0;
  }

  getPrimaryProps(flatten = false): EntityProperty<Entity>[] {
    const pks = this.primaryKeys.map(pk => this.properties[pk]);

    if (flatten) {
      return pks.flatMap(pk => {
        if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(pk.kind)) {
          return pk.targetMeta!.getPrimaryProps(true);
        }

        return [pk];
      });
    }

    return pks;
  }

  getPrimaryProp(): EntityProperty<Entity> {
    return this.properties[this.primaryKeys[0]];
  }

  /**
   * Creates a mapping from property names to field names.
   * @param alias - Optional alias to prefix field names. Can be a string (same for all) or a function (per-property).
   *                When provided, also adds toString() returning the alias for backwards compatibility with formulas.
   * @param toStringAlias - Optional alias to return from toString(). Defaults to `alias` when it's a string.
   */
  createColumnMappingObject(
    alias?: string | ((prop: EntityProperty<Entity>) => string),
    toStringAlias?: string,
  ): FormulaColumns<Entity> {
    const resolveAlias = typeof alias === 'function' ? alias : () => alias;
    const defaultAlias = toStringAlias ?? (typeof alias === 'string' ? alias : undefined);

    const result = Object.values<EntityProperty>(this.properties).reduce(
      (o, prop) => {
        if (prop.fieldNames) {
          const propAlias = resolveAlias(prop);
          o[prop.name as PropertyName<Entity>] = propAlias ? `${propAlias}.${prop.fieldNames[0]}` : prop.fieldNames[0];
        }

        return o;
      },
      {} as Record<PropertyName<Entity>, string>,
    );

    // Add toString() for backwards compatibility when alias is provided
    Object.defineProperty(result, 'toString', {
      value: () => defaultAlias ?? '',
      enumerable: false,
    });

    // Wrap in Proxy to detect old formula signature usage where the first param was FormulaTable.
    // If user accesses `.alias` or `.qualifiedName` (FormulaTable-only properties), warn them.
    const warnedProps = new Set(['alias', 'qualifiedName']);
    return new Proxy(result, {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && warnedProps.has(prop) && !(prop in target)) {
          // eslint-disable-next-line no-console
          console.warn(
            `[MikroORM] Detected old formula callback signature. The first parameter is now 'columns', not 'table'. ` +
              `Accessing '.${prop}' on the columns object will return undefined. ` +
              `Update your formula: formula(cols => quote\`\${cols.propName} ...\`). See the v7 upgrade guide.`,
          );
        }
        return Reflect.get(target, prop, receiver);
      },
    }) as FormulaColumns<Entity>;
  }

  /**
   * Creates a column mapping for schema callbacks (indexes, checks, generated columns).
   * For TPT entities, only includes properties that belong to the current table (ownProps).
   * Embedded properties expose their sub-columns via nested access (e.g. `cols.address.city`),
   * while still coercing to the embedded column prefix when used as a string (GH #7712).
   */
  createSchemaColumnMappingObject(): SchemaColumns<Entity> {
    // For TPT entities, only include properties that belong to this entity's table
    const props =
      this.inheritanceType === 'tpt' && this.ownProps ? this.ownProps : Object.values<EntityProperty>(this.properties);
    const result: Dictionary = {};

    for (const prop of props) {
      if (!prop.fieldNames) {
        continue;
      }

      if (prop.kind === ReferenceKind.EMBEDDED && prop.embeddedProps) {
        result[prop.name] = EntityMetadata.buildEmbeddedColumnMapping(prop);
        continue;
      }

      result[prop.name] = prop.fieldNames[0];
    }

    return result as SchemaColumns<Entity>;
  }

  /** @internal Recursively builds a column mapping for an embedded property's sub-columns. */
  static buildEmbeddedColumnMapping(embeddedProp: EntityProperty): Dictionary {
    const result: Dictionary = {};

    for (const [name, sub] of Object.entries(embeddedProp.embeddedProps)) {
      result[name] =
        sub.kind === ReferenceKind.EMBEDDED && sub.embeddedProps
          ? EntityMetadata.buildEmbeddedColumnMapping(sub)
          : sub.fieldNames[0];
    }

    const prefix = embeddedProp.fieldNames[0];
    Object.defineProperty(result, 'toString', { value: () => prefix, enumerable: false });

    return result;
  }

  get tableName(): string {
    return this.collection;
  }

  set tableName(name: string) {
    this.collection = name;
  }

  get uniqueName(): string {
    return this.tableName + '_' + this._id;
  }

  sync(initIndexes = false, config?: Configuration) {
    this.root ??= this;
    const props = Object.values<EntityProperty<Entity>>(this.properties).sort(
      (a, b) => this.propertyOrder.get(a.name)! - this.propertyOrder.get(b.name)!,
    );
    this.props = [...props.filter(p => p.primary), ...props.filter(p => !p.primary)];
    this.relations = this.props.filter(
      prop =>
        typeof prop.kind !== 'undefined' && prop.kind !== ReferenceKind.SCALAR && prop.kind !== ReferenceKind.EMBEDDED,
    );
    this.bidirectionalRelations = this.relations.filter(prop => prop.mappedBy || prop.inversedBy);
    this.uniqueProps = this.props.filter(prop => prop.unique);
    this.getterProps = this.props.filter(prop => prop.getter);
    this.comparableProps = this.props.filter(prop => EntityComparator.isComparable(prop, this));
    this.validateProps = this.props.filter(prop => {
      if (prop.inherited || (prop.persist === false && prop.userDefined !== false)) {
        return false;
      }

      return (
        prop.kind === ReferenceKind.SCALAR && !prop.array && ['string', 'number', 'boolean', 'Date'].includes(prop.type)
      );
    });
    this.hydrateProps = this.props.filter(prop => {
      // `prop.userDefined` is either `undefined` or `false`
      const discriminator = this.root.discriminatorColumn === prop.name && prop.userDefined === false;
      // even if we don't have a setter, do not ignore value from database!
      const onlyGetter = prop.getter && !prop.setter && prop.persist === false;
      return !prop.inherited && prop.hydrate !== false && !discriminator && !prop.embedded && !onlyGetter;
    });
    this.updateHookProps = this.hydrateProps.filter(prop => prop.onUpdate || prop.kind === ReferenceKind.EMBEDDED);
    this.trackingProps = this.hydrateProps.filter(prop => {
      return (
        !prop.getter &&
        !prop.setter &&
        [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
        (prop.inversedBy || prop.mappedBy) &&
        !prop.mapToPk
      );
    });
    this.selfReferencing = this.relations.some(prop => {
      return this.root.uniqueName === prop.targetMeta?.root.uniqueName;
    });
    this.hasUniqueProps = this.uniques.length + this.uniqueProps.length > 0;

    // Normalize object-form `view` option: `view: { materialized: true, withData: false }`
    // into flat metadata fields (`view: true`, `materialized: true`, `withData: false`).
    if (typeof this.view === 'object') {
      this.materialized = this.view.materialized;
      this.withData = this.view.withData;
      this.view = true;
    }

    // If `view` is set, this is a database view entity (not a virtual entity).
    // Virtual entities evaluate expressions at query time, view entities create actual database views.
    this.virtual = !!this.expression && !this.view;

    if (config) {
      const platform = config.getPlatform();

      for (const prop of this.props) {
        if (
          prop.enum &&
          !prop.nativeEnumName &&
          prop.items?.every(item => typeof item === 'string') &&
          !['json', 'jsonb'].includes(prop.columnTypes?.[0])
        ) {
          const name = platform.getIndexName(this.tableName, prop.fieldNames, 'check');
          const exists = this.checks.findIndex(check => check.name === name);

          if (exists !== -1) {
            this.checks.splice(exists, 1);
          }

          this.checks.push({
            name,
            property: prop.name,
            expression: platform.getEnumCheckConstraintExpression(prop.fieldNames[0], prop.items as string[]),
          });
        }
      }
    }

    this.checks = Utils.removeDuplicates(this.checks);
    this.indexes = Utils.removeDuplicates(this.indexes);
    this.uniques = Utils.removeDuplicates(this.uniques);

    for (const hook of Utils.keys(this.hooks)) {
      this.hooks[hook] = Utils.removeDuplicates(this.hooks[hook] as any);
    }

    if (this.virtual || this.view) {
      this.readonly = true;
    }

    if (initIndexes && this.name) {
      this.props.forEach(prop => this.initIndexes(prop));
    }

    this.definedProperties = this.trackingProps.reduce(
      (o, prop) => {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        const meta = this;
        o[prop.name] = {
          get() {
            return this.__helper.__data[prop.name];
          },
          set(val: AnyEntity) {
            const wrapped = this.__helper;
            const entity = Reference.unwrapReference(val ?? wrapped.__data[prop.name]);
            const old = Reference.unwrapReference(wrapped.__data[prop.name]);

            if (
              old &&
              old !== entity &&
              prop.kind === ReferenceKind.MANY_TO_ONE &&
              prop.inversedBy &&
              old[prop.inversedBy]
            ) {
              old[prop.inversedBy].removeWithoutPropagation(this);
            }

            wrapped.__data[prop.name] = Reference.wrapReference(val, prop as EntityProperty);
            EntityHelper.propagate(meta, entity, this, prop, Reference.unwrapReference(val), old);
          },
          enumerable: true,
          configurable: true,
        };

        return o;
      },
      { __gettersDefined: { value: true, enumerable: false } } as Dictionary,
    );
  }

  private initIndexes(prop: EntityProperty<Entity>): void {
    // `prop.index`/`prop.unique` keep only the name, so an index with any other option must stay in `meta.indexes`
    const isSimple = (index: { properties?: unknown }) =>
      index.properties === prop.name &&
      Object.entries(index).every(([key, value]) => key === 'name' || key === 'properties' || value == null);
    const simpleIndex = this.indexes.find(isSimple);
    const simpleUnique = this.uniques.find(isSimple);
    const owner = prop.kind === ReferenceKind.MANY_TO_ONE;

    if (!prop.index && simpleIndex) {
      Utils.defaultValue(simpleIndex, 'name', true);
      prop.index = simpleIndex.name;
      this.indexes.splice(this.indexes.indexOf(simpleIndex), 1);
    }

    if (!prop.unique && simpleUnique) {
      Utils.defaultValue(simpleUnique, 'name', true);
      prop.unique = simpleUnique.name;
      this.uniques.splice(this.uniques.indexOf(simpleUnique), 1);
    }

    if (prop.index && owner && prop.fieldNames.length > 1) {
      this.indexes.push({ properties: prop.name });
      prop.index = false;
    }

    /* v8 ignore next */
    if (owner && prop.fieldNames.length > 1 && prop.unique) {
      this.uniques.push({ properties: prop.name });
      prop.unique = false;
    }
  }

  /** @internal */
  clone(): this {
    return this;
  }

  /** @ignore */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return `[${this.constructor.name}<${this.className}>]`;
  }
}

/** Minimal column metadata with just a name and database type. */
export interface SimpleColumnMeta {
  name: string;
  type: string;
}

/** Abstract constructor type that matches both abstract and concrete entity classes. */
export type EntityCtor<T = any> = abstract new (...args: any[]) => T;

export interface EntityMetadata<Entity = any, Class extends EntityCtor<Entity> = EntityCtor<Entity>> {
  name?: string; // abstract classes do not have a name, but once discovery ends, we have only non-abstract classes stored
  className: string;
  schema?: string;
  pivotTable?: boolean;
  virtual?: boolean;
  /** True if this entity represents a database view (not a virtual entity). Accepts `{ materialized: true }` as input, normalized to `true` during sync. */
  view?: boolean | { materialized?: boolean; withData?: boolean };
  /** True if this is a materialized view (PostgreSQL only). Requires `view: true`. */
  materialized?: boolean;
  /** For materialized views, whether data is populated on creation. Defaults to true. */
  withData?: boolean;
  /** PostgreSQL partitioning definition for this table. */
  partitionBy?: EntityPartitionBy<Entity>;
  // we need to use `em: any` here otherwise an expression would not be assignable with more narrow type like `SqlEntityManager`
  // also return type is unknown as it can be either QB instance (which we cannot type here) or array of POJOs (e.g. for mongodb)
  expression?:
    | string
    | ((
        em: any,
        where: ObjectQuery<Entity>,
        options: FindOptions<Entity, any, any, any>,
        stream?: boolean,
      ) => MaybePromise<Raw | object | string>);
  /** Property name on the entity that stores the discriminator value. */
  discriminator?: EntityKey<Entity> | AnyString;
  /** Internally holds the discriminator property name (legacy) or a column-name override (when different from `discriminator`); normalized in `EntitySchema.init()`. */
  discriminatorColumn?: EntityKey<Entity> | AnyString;
  /** Explicit column-name override for the auto-managed discriminator property. Set when both `discriminator` and `discriminatorColumn` are provided and differ. */
  discriminatorFieldName?: string;
  discriminatorValue?: number | string;
  discriminatorMap?: Dictionary<EntityClass>;
  embeddable: boolean;
  constructorParams?: (keyof Entity)[];
  forceConstructor: boolean;
  extends?: EntityName<Entity>;
  collection: string;
  path: string;
  primaryKeys: EntityKey<Entity>[];
  simplePK: boolean; // whether the PK can be compared via `===`, e.g. simple scalar without a custom mapped type
  compositePK: boolean;
  /** @internal Columns of the primary key, set only when there are more of them. */
  keyColumns?: KeyColumn[];
  versionProperty: EntityKey<Entity>;
  concurrencyCheckKeys: Set<EntityKey<Entity>>;
  serializedPrimaryKey?: EntityKey<Entity>;
  properties: { [K in EntityKey<Entity>]: EntityProperty<Entity> };
  props: EntityProperty<Entity>[];
  relations: EntityProperty<Entity>[];
  bidirectionalRelations: EntityProperty<Entity>[];
  referencingProperties: { meta: EntityMetadata<Entity>; prop: EntityProperty<Entity> }[];
  targetKeys?: EntityKey<Entity>[]; // properties other relations reference via `targetKey`, indexed in the identity map
  comparableProps: EntityProperty<Entity>[]; // for EntityComparator
  trackingProps: EntityProperty<Entity>[]; // bidirectional to-one props that need propagation accessors
  hydrateProps: EntityProperty<Entity>[]; // for Hydrator
  updateHookProps: EntityProperty<Entity>[]; // hydrate props with `onUpdate` or embeddables that may contain one
  validateProps: EntityProperty<Entity>[]; // for entity validation
  uniqueProps: EntityProperty<Entity>[];
  getterProps: EntityProperty<Entity>[];
  indexes: {
    properties?: EntityKey<Entity> | EntityKey<Entity>[];
    name?: string;
    type?: string;
    options?: Dictionary;
    expression?: string | IndexCallback<Entity>;
    where?: string | FilterQuery<Entity>;
    columns?: IndexColumnOptions[];
    include?: EntityKey<Entity> | EntityKey<Entity>[];
    fillFactor?: number;
    invisible?: boolean;
    disabled?: boolean;
    clustered?: boolean;
  }[];
  uniques: {
    properties?: EntityKey<Entity> | EntityKey<Entity>[];
    name?: string;
    options?: Dictionary;
    expression?: string | IndexCallback<Entity>;
    where?: string | FilterQuery<Entity>;
    deferMode?: DeferMode | `${DeferMode}`;
    columns?: IndexColumnOptions[];
    include?: EntityKey<Entity> | EntityKey<Entity>[];
    fillFactor?: number;
    disabled?: boolean;
  }[];
  checks: CheckConstraint<Entity>[];
  triggers: TriggerDef<Entity>[];
  policies: PolicyDef<Entity>[];
  /** Enables row level security on the table. `'force'` also enables it for the table owner. Implied by non-empty `policies`, unless set to `false`, which keeps the policies staged but RLS disabled. */
  rowLevelSecurity?: boolean | 'force';
  repositoryClass?: string; // for EntityGenerator
  repository: () => EntityClass<EntityRepository<any>>;
  hooks: { [K in EventType]?: (keyof Entity | EventSubscriber<Entity>[EventType])[] };
  prototype: Entity;
  class: Class;
  abstract: boolean;
  filters: Dictionary<FilterDef>;
  comment?: string;
  selfReferencing?: boolean;
  hasUniqueProps?: boolean;
  readonly?: boolean;
  /** Per-entity override of the global `forceUndefined` option. */
  forceUndefined?: boolean;
  polymorphs?: EntityMetadata[];
  root: EntityMetadata<Entity>;
  definedProperties: Dictionary;
  /** For polymorphic M:N pivot tables, maps discriminator values to entity classes */
  polymorphicDiscriminatorMap?: Dictionary<EntityClass>;
  /** Inheritance type: 'sti' (Single Table Inheritance) or 'tpt' (Table-Per-Type). Only set on root entities. */
  inheritanceType?: 'sti' | 'tpt';
  /** Legacy alias populated from `EntityOptions.inheritance`; mirrored to `inheritanceType` during discovery. */
  inheritance?: 'tpt';
  /** For TPT: direct parent entity metadata (the entity this one extends). */
  tptParent?: EntityMetadata;
  /** For TPT: direct child entities (entities that extend this one). */
  tptChildren?: EntityMetadata[];
  /** For TPT: all non-abstract descendants, sorted by depth (deepest first). Precomputed during discovery. */
  allTPTDescendants?: EntityMetadata[];
  /** For TPT: synthetic property representing the join to the parent table (child PK → parent PK). */
  tptParentProp?: EntityProperty;
  /** For TPT: inverse of tptParentProp, used for joining from parent to child (parent PK → child PK). */
  tptInverseProp?: EntityProperty;
  /** For TPT: virtual discriminator property name (computed at query time, not persisted). */
  tptDiscriminatorColumn?: string;
  /** For TPT: properties defined only in THIS entity (not inherited from parent). */
  ownProps?: EntityProperty<Entity>[];
  // used to make ORM aware of externally defined triggers, can change resulting SQL in some condition like when inserting in mssql
  hasTriggers?: boolean;
  /**
   * Default ordering for this entity. Applied when querying this entity directly
   * or when it's populated as a relation. Combined with other orderings based on precedence.
   */
  orderBy?: QueryOrderMap<Entity> | QueryOrderMap<Entity>[];
  /** @internal can be used for computed numeric cache keys */
  readonly _id: number;
  /** @internal name that does not depend on module evaluation order (unlike `_id`), used to key `compiledFunctions` */
  compiledName?: string;
}

/** Options for `ISchemaGenerator.create()`. */
export interface CreateSchemaOptions {
  wrap?: boolean;
  schema?: string;
  /**
   * When true, entities with a wildcard schema (`schema: '*'`) are included in the generated DDL.
   * Without this, wildcard tables are skipped.
   */
  includeWildcardSchema?: boolean;
}

/** Options for `ISchemaGenerator.clear()` to truncate/clear database tables. */
export interface ClearDatabaseOptions {
  schema?: string;
  truncate?: boolean;
  clearIdentityMap?: boolean;
}

/** Options for `ISchemaGenerator.ensureDatabase()` which creates and optionally clears the database. */
export interface EnsureDatabaseOptions extends CreateSchemaOptions, ClearDatabaseOptions {
  clear?: boolean;
  create?: boolean;
  forceCheck?: boolean;
}

/** Options for `ISchemaGenerator.drop()`. */
export interface DropSchemaOptions {
  wrap?: boolean;
  dropMigrationsTable?: boolean;
  dropForeignKeys?: boolean;
  dropDb?: boolean;
  schema?: string;
}

/** Options for `ISchemaGenerator.update()` to apply incremental schema changes. */
export interface UpdateSchemaOptions<DatabaseSchema = unknown> {
  wrap?: boolean;
  safe?: boolean;
  dropDb?: boolean;
  dropTables?: boolean;
  schema?: string;
  fromSchema?: DatabaseSchema;
  /**
   * When true, entities with a wildcard schema (`schema: '*'`) are included in the diff so migrations
   * can be generated for them. The emitted SQL is unqualified — and therefore safe to apply against
   * any schema at runtime — only when neither `options.schema` nor `config.schema` is set; otherwise
   * wildcard tables inherit that schema qualifier.
   */
  includeWildcardSchema?: boolean;
}

/** Options for `ISchemaGenerator.refresh()` which drops and recreates the schema. */
export interface RefreshDatabaseOptions extends CreateSchemaOptions {
  ensureIndexes?: boolean;
  dropDb?: boolean;
  createSchema?: boolean;
}

/** Interface for the schema generator, responsible for creating, updating, and dropping database schemas. */
export interface ISchemaGenerator {
  create(options?: CreateSchemaOptions): Promise<void>;
  update(options?: UpdateSchemaOptions): Promise<void>;
  drop(options?: DropSchemaOptions): Promise<void>;
  refresh(options?: RefreshDatabaseOptions): Promise<void>;
  clear(options?: ClearDatabaseOptions): Promise<void>;
  execute(sql: string, options?: { wrap?: boolean }): Promise<void>;
  getCreateSchemaSQL(options?: CreateSchemaOptions): Promise<string>;
  getDropSchemaSQL(options?: Omit<DropSchemaOptions, 'dropDb'>): Promise<string>;
  getUpdateSchemaSQL(options?: UpdateSchemaOptions): Promise<string>;
  getUpdateSchemaMigrationSQL(options?: UpdateSchemaOptions): Promise<{ up: string; down: string }>;
  ensureDatabase(options?: EnsureDatabaseOptions): Promise<boolean>;
  createDatabase(name?: string): Promise<void>;
  dropDatabase(name?: string): Promise<void>;
  ensureIndexes(): Promise<void>;
}

/** Custom resolver for import paths in the entity generator. Returns a path/name pair or undefined to use the default. */
export type ImportsResolver = (
  alias: string,
  basePath: string,
  extension: '.js' | '',
  originFileName: string,
) => { path: string; name: string } | undefined;

/** Options for the entity generator (`IEntityGenerator.generate()`). Controls output format, filtering, and style. */
export interface GenerateOptions {
  path?: string;
  save?: boolean;
  schema?: string;
  takeTables?: (RegExp | string)[];
  skipTables?: (RegExp | string)[];
  skipColumns?: Dictionary<(RegExp | string)[]>;
  forceUndefined?: boolean;
  undefinedDefaults?: boolean;
  bidirectionalRelations?: boolean;
  identifiedReferences?: boolean;
  entityDefinition?: 'decorators' | 'defineEntity' | 'entitySchema';
  decorators?: 'es' | 'legacy';
  inferEntityType?: boolean;
  enumMode?: 'ts-enum' | 'union-type' | 'dictionary';
  esmImport?: boolean;
  scalarTypeInDecorator?: boolean;
  scalarPropertiesForRelations?: 'always' | 'never' | 'smart';
  fileName?: (className: string) => string;
  onImport?: ImportsResolver;
  extraImports?: (basePath: string, originFileName: string) => string[] | undefined;
  onlyPurePivotTables?: boolean;
  outputPurePivotTables?: boolean;
  readOnlyPivotTables?: boolean;
  customBaseEntityName?: string;
  useCoreBaseEntity?: boolean;
  coreImportsPrefix?: string;
  onInitialMetadata?: MetadataProcessor;
  onProcessedMetadata?: MetadataProcessor;
}

/** Interface for the entity generator, which reverse-engineers database schema into entity source files. */
export interface IEntityGenerator {
  generate(options?: GenerateOptions): Promise<string[]>;
}

/** Basic migration descriptor with a name and optional file path. */
export type MigrationInfo = { name: string; path?: string };

/** Options for controlling which migrations to run (range, specific list, or transaction). */
export type MigrateOptions = {
  from?: string | number;
  to?: string | number;
  migrations?: string[];
  transaction?: Transaction;
  /**
   * Target schema to run migrations against. Issues a driver-specific "set current schema"
   * statement (e.g. `SET search_path` on PostgreSQL) before each migration, and places the
   * tracking table in this schema. Overrides `migrations.schema` from config. Not supported on MSSQL.
   */
  schema?: string;
};
/** Result of creating a new migration file, including the generated code and schema diff. */
export type MigrationResult = { fileName: string; code: string; diff: MigrationDiff };

/** A row from the migrations tracking table, representing an executed migration. */
export type MigrationRow = { id: number; name: string; executed_at: Date };

/**
 * @internal
 */
export interface IMigrationRunner {
  run(migration: Migration, method: 'up' | 'down', afterRun?: (tx?: Transaction) => Promise<void>): Promise<void>;
  setMasterMigration(trx: Transaction): void;
  unsetMasterMigration(): void;
  setRunSchema?(schema?: string): void;
  unsetRunSchema?(): void;
}

/**
 * @internal
 */
export interface IMigratorStorage {
  executed(): Promise<string[]>;
  logMigration(params: Dictionary, tx?: Transaction): Promise<void>;
  unlogMigration(params: Dictionary, tx?: Transaction): Promise<void>;
  getExecutedMigrations(): Promise<MigrationRow[]>;
  ensureTable?(): Promise<void>;
  setMasterMigration(trx: Transaction): void;
  unsetMasterMigration(): void;
  setRunSchema?(schema?: string): void;
  unsetRunSchema?(): void;
  getMigrationName(name: string): string;
  getTableName?(): { schemaName?: string; tableName: string };
}

/** Interface for the migrator, responsible for creating and executing database migrations. */
export interface IMigrator {
  /**
   * Checks current schema for changes, generates new migration if there are any.
   */
  create(path?: string, blank?: boolean, initial?: boolean, name?: string): Promise<MigrationResult>;

  /**
   * Checks current schema for changes.
   */
  checkSchema(): Promise<boolean>;

  /**
   * Creates initial migration. This generates the schema based on metadata, and checks whether all the tables
   * are already present. If yes, it will also automatically log the migration as executed.
   * Initial migration can be created only if the schema is already aligned with the metadata, or when no schema
   * is present - in such case regular migration would have the same effect.
   */
  createInitial(path?: string): Promise<MigrationResult>;

  /**
   * Returns list of already executed migrations.
   */
  getExecuted(options?: { schema?: string }): Promise<MigrationRow[]>;

  /**
   * Returns list of pending (not yet executed) migrations found in the migration directory.
   */
  getPending(options?: { schema?: string }): Promise<MigrationInfo[]>;

  /**
   * Executes specified migrations. Without parameter it will migrate up to the latest version.
   */
  up(options?: string | string[] | MigrateOptions): Promise<MigrationInfo[]>;

  /**
   * Executes down migrations to the given point. Without parameter it will migrate one version down.
   */
  down(options?: string | string[] | Omit<MigrateOptions, 'from'>): Promise<MigrationInfo[]>;

  /**
   * Combines multiple executed migrations into a single migration file.
   * Concatenates source code without touching the database schema.
   */
  rollup(migrations?: string[]): Promise<MigrationResult>;

  /**
   * Registers event handler.
   */
  on(event: MigratorEvent, listener: (event: MigrationInfo) => MaybePromise<void>): IMigrator;

  /**
   * Removes event handler.
   */
  off(event: MigratorEvent, listener: (event: MigrationInfo) => MaybePromise<void>): IMigrator;

  /**
   * Marks a migration as executed without actually running it.
   */
  logMigration(name: string): Promise<void>;

  /**
   * Removes a migration from the executed list without reverting it.
   */
  unlogMigration(name: string): Promise<void>;

  /**
   * @internal
   */
  getStorage(): IMigratorStorage;
}

/** Events emitted by the migrator during migration execution. */
export type MigratorEvent = 'migrating' | 'migrated' | 'reverting' | 'reverted';

/** The up and down SQL statements representing a schema diff for a migration. */
export interface MigrationDiff {
  up: string[];
  down: string[];
}

/** Interface for generating migration file contents from schema diffs. */
export interface IMigrationGenerator {
  /**
   * Generates the full contents of migration file. Uses `generateMigrationFile` to get the file contents.
   */
  generate(diff: MigrationDiff, path?: string, name?: string): Promise<[string, string]>;

  /**
   * Creates single migration statement. By default adds `this.addSql(sql);` to the code.
   */
  createStatement(sql: string, padLeft: number): string;

  /**
   * Returns the file contents of given migration.
   */
  generateMigrationFile(className: string, diff: MigrationDiff): MaybePromise<string>;
}

/** Interface that all migration classes must implement. */
export interface Migration {
  /** Stable migration name, used instead of the class name (which minifiers can mangle). */
  name?: string;
  up(): Promise<void> | void;
  down(): Promise<void> | void;
  isTransactional(): boolean;
  reset(): void;
  setTransactionContext(ctx: Transaction): void;
  getQueries?(): any[];
}

/** A named migration class reference, used for inline migration registration. */
export interface MigrationObject {
  name: string;
  class: Constructor<Migration>;
}

type EntityFromInput<T> = T extends readonly EntityName<infer U>[] ? U : T extends EntityName<infer U> ? U : never;

type FilterDefResolved<T extends object = any> = {
  name: string;
  cond:
    | FilterQuery<T>
    | ((
        args: Dictionary,
        type: 'read' | 'update' | 'delete',
        em: any,
        options?: FindOptions<T, any, any, any> | FindOneOptions<T, any, any, any>,
        entityName?: string,
      ) => MaybePromise<FilterQuery<T>>);
  default?: boolean;
  entity?: EntityName<T> | EntityName<T>[];
  args?: boolean;
  strict?: boolean;
  /**
   * Also materializes this filter as a PostgreSQL row level security policy on the entity's table, and stages the
   * matching session variables when its params are enabled via `em.setFilterParams()`. The `cond` must be compilable
   * to a static expression (no access to `em`/`type`/`options`, not async). Each referenced argument maps to a session
   * variable named `mikro.<filterName>.<argName>`; pass `{ setting }` to override that name for a single-argument filter.
   */
  rls?: boolean | { setting?: string };
};

/** Definition of a query filter that can be registered globally or per-entity via `@Filter()`. */
export type FilterDef<T extends EntityName | readonly EntityName[] = any> = FilterDefResolved<EntityFromInput<T>> & {
  entity?: T;
};

/** Type for the `populate` option in find methods. An array of relation paths to eagerly load, or `false` to disable. */
export type Populate<T, P extends string = never> = readonly AutoPath<T, P, `${PopulatePath}`>[] | false;

/** Parsed populate hint for a single relation, including strategy and nested children. */
export type PopulateOptions<T> = {
  field: EntityKey<T>;
  strategy?: LoadStrategy;
  all?: boolean;
  filter?: boolean;
  joinType?: 'inner join' | 'left join';
  children?: PopulateOptions<T[keyof T]>[];
  /** When true, ignores `mapToPk` on the property and returns full entity data instead of just PKs. */
  dataOnly?: boolean;
  /** Limit the number of items loaded per parent entity. Collections will be marked as partial and readonly. */
  limit?: number;
  /** Offset for per-parent limiting (used with `limit`). */
  offset?: number;
  /** Order by clause for per-parent limiting. Takes precedence over nested `FindOptions.orderBy`. */
  orderBy?: QueryOrderMap<T[keyof T]>;
};

/** Inline options that can be appended to populate hint strings (e.g., strategy, join type). */
export type PopulateHintOptions = {
  strategy?: LoadStrategy.JOINED | LoadStrategy.SELECT_IN | 'joined' | 'select-in';
  joinType?: 'inner join' | 'left join';
  /** Limit the number of items loaded per parent entity. Collections will be marked as partial and readonly. */
  limit?: number;
  /** Offset for per-parent limiting (used with `limit`). */
  offset?: number;
  /** Order by clause for per-parent limiting. Takes precedence over nested `FindOptions.orderBy`. */
  orderBy?: QueryOrderMap<any>;
};

type ExtractType<T> =
  T extends CollectionShape<infer U>
    ? U
    : T extends ReferenceShape<infer U>
      ? U
      : T extends Ref<infer U>
        ? U
        : T extends readonly (infer U)[]
          ? U
          : T;

/**
 * Like {@link ExtractType} but also unwraps {@link LazyRef}. Kept separate so {@link ExtractType}'s
 * hot path (used by `IsOptional`, `EntityData`, `RequiredEntityData`) doesn't pay the cost of the
 * extra branch — those contexts handle `LazyRef` in their own earlier branches (see
 * `EntityDataProp` / `RequiredEntityDataProp`) before delegating to `ExtractType`.
 */
type ExtractTypeWithLazyRef<T> = T extends LazyRef.Brand<infer U> ? U : ExtractType<T>;

type ExtractStringKeys<T> = { [K in keyof T]-?: CleanKeys<T, K> }[keyof T] & {};
/**
 * Extracts string keys from an entity type, handling Collection/Reference wrappers.
 * Simplified to just check `T extends object` since ExtractType handles the unwrapping.
 */
type StringKeys<T, E extends string = never> = T extends object
  ? ExtractStringKeys<ExtractTypeWithLazyRef<T>> | E
  : never;
// AutoPath already validates each segment against StringKeys before looking it up.
type GetStringKey<T, K extends string, E extends string> = K extends keyof T
  ? ExtractTypeWithLazyRef<T[K]>
  : K extends E
    ? keyof T
    : never;

// limit depth of the recursion to 5 (inspired by https://www.angularfix.com/2022/01/why-am-i-getting-instantiation-is.html)
type Prev = [never, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// all relation keys (collections + to-one) - uses CleanKeys with scalar exclusion for efficiency
type RelationKeys<T> = T extends object ? { [K in keyof T]-?: CleanKeys<T, K, true> }[keyof T] & {} : never;

/**
 * Autocomplete-friendly type for dot-separated relation paths (e.g., `'author.books'`).
 * Validates each segment against entity keys and provides IDE suggestions. Depth-limited to prevent infinite recursion.
 */
export type AutoPath<
  O,
  P extends string | boolean,
  E extends string = never,
  D extends Prev[number] = 9,
> = P extends boolean
  ? P
  : [D] extends [never]
    ? never
    : P extends any
      ? P extends string
        ? P extends `${infer A}.${infer B}`
          ? A extends StringKeys<O, E>
            ? `${A}.${AutoPath<NonNullable<GetStringKey<O, A, E>>, B, E, Prev[D]>}`
            : never
          : P extends StringKeys<O, E>
            ? | Exclude<P, `${string}.`>
              | (StringKeys<NonNullable<GetStringKey<O, P & string, E>>, E> extends never ? never : `${P & string}.`)
            : StringKeys<O, E> | `${RelationKeys<O>}:ref`
        : never
      : never;

/** Unwraps an array type to its element type; non-arrays pass through unchanged. */
export type UnboxArray<T> = T extends any[] ? ArrayElement<T> : T;

/** Extracts the element type from an array type. */
export type ArrayElement<ArrayType extends unknown[]> = ArrayType extends (infer ElementType)[] ? ElementType : never;

/** Unwraps a property type from its wrapper (Reference, Collection, or array) to the inner entity type. */
export type ExpandProperty<T> = ExpandPropertyOf<T, T>;

// `R` is the record fallback: referencing `T` inside the brand branch narrows it to a substitution type, which made checking `QueryBuilder` ~3x slower
type ExpandPropertyOf<T, R> =
  T extends LazyRef.Brand<infer U>
    ? unknown extends U
      ? NotLazyRef<U, NonNullable<R>>
      : NonNullable<U>
    : T extends ReferenceShape<infer U>
      ? NonNullable<U>
      : T extends CollectionShape<infer U>
        ? NonNullable<U>
        : T extends (infer U)[]
          ? NonNullable<U>
          : NonNullable<T>;

type LoadedLoadable<T, E extends object> = T extends CollectionShape
  ? LoadedCollection<E>
  : T extends ScalarReference<infer U>
    ? LoadedScalarReference<U>
    : T extends LazyRef.Brand<any>
      ? E // LazyRef narrows directly to the loaded entity (no wrapper at type level)
      : T extends ReferenceShape
        ? T & LoadedReference<E> // intersect with T (which is `Ref`) to include the PK props
        : T extends Scalar
          ? T
          : T extends (infer U)[]
            ? U extends Scalar
              ? T // preserve scalar arrays (e.g., string[]) without Loaded<> wrapping
              : E[]
            : E;

type IsTrue<T> = IsNever<T> extends true ? false : T extends boolean ? (T extends true ? true : false) : false;
type StringLiteral<T> = T extends string ? (string extends T ? never : T) : never;
type Prefix<T, K> = K extends `${infer S}.${string}` ? S : K extends '*' ? keyof T : K;
type IsPrefixedExclude<T, K extends keyof T, E extends string> = K extends E ? never : K;
/** Checks whether a key `K` is included in the populate/fields hints. Used to filter entity keys in `Loaded`/`Selected`. */
export type IsPrefixed<T, K extends keyof T, L extends string, E extends string = never> =
  IsNever<E> extends false
    ? IsPrefixedExclude<T, K, E>
    : K extends symbol
      ? never
      : IsTrue<L> extends true
        ? T[K] & {} extends LoadableShape
          ? K
          : never
        : IsNever<StringLiteral<L>> extends true
          ? never
          : // Non-distributing fast path: if '*' is anywhere in the L union,
            // all keys are included — skip the expensive Prefix/PrimaryProperty checks
            '*' extends L
            ? K
            : K extends Prefix<T, L>
              ? K
              : K extends PrimaryProperty<T>
                ? K
                : never;

// filter by prefix and map to suffix
type Suffix<Key, Hint extends string, All = true | '*'> = Hint extends `${infer Pref}.${infer Suf}`
  ? Pref extends Key
    ? Suf
    : never
  : Hint extends All
    ? Hint
    : never;

/** Validates that `U` is a subset of `T`. Returns `{}` if valid, or a mapped type with `never` values to cause a type error. */
export type IsSubset<T, U> = keyof U extends keyof T
  ? {}
  : string extends keyof U // If U has an index signature (like Dictionary), allow it
    ? {}
    : { [K in keyof U as K extends keyof T ? never : CleanKeys<U, K>]: never };

/**
 * Fast check if T is a Loaded type by looking for the marker symbol.
 * This is much cheaper than matching against the full Loaded structure.
 */
type IsLoadedType<T> = T extends { [__loadedType]?: any } ? true : false;

/**
 * Optimized MergeSelected using intersection instead of extraction.
 * When T is already Loaded, we intersect with a new Loaded type for the selected fields.
 * This avoids the expensive pattern matching needed to extract hints from Loaded types.
 */
export type MergeSelected<T, U, F extends string> = IsLoadedType<T> extends true ? T & Loaded<U, never, F, never> : T;

/**
 * Optimized MergeLoaded using intersection instead of extraction.
 * When T is already Loaded, we intersect with a new Loaded type for the additional hints.
 * This avoids the expensive pattern matching needed to extract hints from Loaded types.
 * Used for `em.populate` and `em.refresh`.
 */
export type MergeLoaded<T, U, P extends string, F extends string, E extends string, R extends boolean = false> =
  IsLoadedType<T> extends true ? T & Loaded<U, P, F, E> : Loaded<T, P, F, E>;

/** Extracts the nullability modifiers (`null`, `undefined`, or both) from a type `T`. */
export type AddOptional<T> = undefined | null extends T
  ? null | undefined
  : null extends T
    ? null
    : undefined extends T
      ? undefined
      : never;

/**
 * Like {@link ExtractTypeWithLazyRef}, but a record type that matched `LazyRef.Brand` resolves to itself (see
 * {@link NotLazyRef}). `AutoPath` keeps the unguarded version, as it is on its hot path.
 */
type ExtractLoadedType<T> =
  T extends LazyRef.Brand<infer U> ? (unknown extends U ? NotLazyRef<U, ExtractType<T>> : U) : ExtractType<T>;

type LoadedProp<T, L extends string = never, F extends string = '*', E extends string = never> = LoadedLoadable<
  T,
  Loaded<ExtractLoadedType<T>, L, F, E>
>;
/** Extracts the eager-loaded property names declared via `[EagerProps]` as a string union. */
export type AddEager<T> = ExtractEagerProps<T> & string;

/** Combines an explicit populate hint `L` with the entity's eagerly loaded properties. */
export type ExpandHint<T, L extends string> = L | AddEager<T>;

/**
 * Entity type narrowed to only the selected fields (`F`) and populated relations (`L`).
 * Used as the return type when `fields` option is specified in find methods.
 */
export type Selected<T, L extends string = never, F extends string = '*'> = {
  [K in keyof T as IsPrefixed<T, K, L | F | AddEager<T>> | FunctionKeys<T, K>]: T[K] extends Function
    ? T[K]
    : NonNullable<T[K]> extends Scalar
      ? T[K]
      : LoadedProp<NonNullable<T[K]>, Suffix<K, L, true>, Suffix<K, F, true>> | AddOptional<T[K]>;
} & { [__selectedType]?: T; [__fieldsHint]?: (hint: F) => void };

type LoadedEntityType<T> = { [__loadedType]?: T } | { [__selectedType]?: T };
/** Accepts either a plain entity type or a `Loaded`/`Selected` wrapped version. */
export type EntityType<T> = T | LoadedEntityType<T>;

/** Extracts the base entity type from a `Loaded`/`Selected` wrapper, or returns `T` as-is. */
export type FromEntityType<T> = T extends LoadedEntityType<infer U> ? U : T;

/** Extracts the fields hint (`F`) from a `Loaded`/`Selected` type, or returns `'*'` (all fields) for unwrapped entities. */
export type ExtractFieldsHint<T> = T extends { [__fieldsHint]?: (hint: infer F extends string) => void } ? F : '*';

// Computed once per entity and hint instead of checking every key
type LoadedKeys<T, Hints extends string> = [Hints] extends [never]
  ? never
  : string extends Hints
    ? never
    : '*' extends Hints
      ? Exclude<keyof T, symbol>
      : keyof T & (Prefix<T, Hints> | PrimaryProperty<T>);

type LoadedPick<T, Keys extends keyof T, L extends string, F extends string, E extends string> = {
  [K in Keys]: LoadedProp<NonNullable<T[K]>, Suffix<K, L>, Suffix<K, F>, Suffix<K, E>> | AddOptional<T[K]>;
};

// Distributes over `T`, as a populated relation can exist only on some members of a union (polymorphic relations)
type LoadedProps<T, L extends string, F extends string, E extends string> = T extends unknown
  ? LoadedPick<T, LoadedKeys<T, ExpandHint<T, L>>, L, F, E>
  : never;

type LoadedInternal<T, L extends string = never, F extends string = '*', E extends string = never> = [F] extends ['*']
  ? IsNever<E> extends true
    ? T & LoadedProps<T, L, F, E>
    : {
        [K in keyof T as IsPrefixed<T, K, ExpandHint<T, L>, E>]:
          | LoadedProp<NonNullable<T[K]>, Suffix<K, L>, Suffix<K, F>, Suffix<K, E>>
          | AddOptional<T[K]>;
      }
  : Selected<T, L, F>;

/**
 * Represents entity with its loaded relations (`populate` hint) and selected properties (`fields` hint).
 * The __loadHint marker uses contravariance to ensure Loaded<A, 'b'> is NOT assignable to Loaded<A, 'b.c'>.
 */
export type Loaded<T, L extends string = never, F extends string = '*', E extends string = never> = LoadedInternal<
  T,
  L,
  // Find results use `F = never`; mapping it to `'*'` gives them the same members as `Loaded<T, L>`, so TS doesn't compare the populated graph structurally
  [F] extends [never] ? '*' : F,
  E
> & {
  [__loadedType]?: T;
  [__loadHint]?: (hint: Prefixes<L>) => void;
};

/** A `Reference<T>` that is guaranteed to be loaded, providing synchronous access via `$` and `get()`. */
export interface LoadedReference<T> extends Reference<NonNullable<T>> {
  $: NonNullable<T>;
  get(): NonNullable<T>;
}

/** A `ScalarReference<T>` that is guaranteed to be loaded, providing synchronous access via `$` and `get()`. */
export interface LoadedScalarReference<T> extends ScalarReference<T> {
  $: T;
  get(): T;
}

/** A `Collection<T>` that is guaranteed to be loaded, providing synchronous access via `$`, `get()`, and `getItems()`. */
export interface LoadedCollection<T extends object> extends Collection<T> {
  $: Collection<T>;
  get(): Collection<T>;
  getItems(check?: boolean): T[];
}

/** Alias for `Loaded<T, P>`. Represents a newly created entity with all specified relations populated. */
export type New<T, P extends string = string> = Loaded<T, P>;

/** Interface for SQL/code syntax highlighters used in logging output. */
export interface Highlighter {
  highlight(text: string): string;
}

/** Interface for the metadata storage, which holds `EntityMetadata` for all discovered entities. */
export interface IMetadataStorage {
  getAll(): Map<EntityName, EntityMetadata>;
  get<T = any>(entity: EntityName<T>, init?: boolean, validate?: boolean): EntityMetadata<T>;
  find<T = any>(entity: EntityName<T>): EntityMetadata<T> | undefined;
  has<T>(entity: EntityName<T>): boolean;
  set<T>(entity: EntityName<T>, meta: EntityMetadata): EntityMetadata;
  reset<T>(entity: EntityName<T>): void;
}

/** Interface for entity hydrators, which populate entity instances from raw database data. */
export interface IHydrator {
  /**
   * Hydrates the whole entity. This process handles custom type conversions, creating missing Collection instances,
   * mapping FKs to entity instances, as well as merging those entities.
   */
  hydrate<T extends object>(
    entity: T,
    meta: EntityMetadata<T>,
    data: EntityData<T>,
    factory: EntityFactory,
    type: 'full' | 'reference',
    newEntity?: boolean,
    convertCustomTypes?: boolean,
    schema?: string,
    parentSchema?: string,
    normalizeAccessors?: boolean,
  ): void;

  /**
   * Hydrates primary keys only
   */
  hydrateReference<T extends object>(
    entity: T,
    meta: EntityMetadata<T>,
    data: EntityData<T>,
    factory: EntityFactory,
    convertCustomTypes?: boolean,
    schema?: string,
    parentSchema?: string,
    normalizeAccessors?: boolean,
  ): void;
}

/** Constructor signature for hydrator implementations. */
export interface HydratorConstructor {
  new (metadata: MetadataStorage, platform: Platform, config: Configuration): IHydrator;
}

/** Interface for the seed manager, which runs database seeders. */
export interface ISeedManager {
  seed(...classNames: Constructor<Seeder>[]): Promise<void>;
  /** @internal */
  seedString(...classNames: string[]): Promise<void>;
  create(className: string): Promise<string>;
}

/** Interface that all seeder classes must implement. The `run` method receives an EntityManager. */
export interface Seeder<T extends Dictionary = Dictionary> {
  run(em: EntityManager, context?: T): void | Promise<void>;
}

/** A named seeder class reference, used for inline seeder registration. */
export interface SeederObject {
  name: string;
  class: Constructor<Seeder>;
}

/** Discriminator for read vs write database connections in read-replica setups. */
export type ConnectionType = 'read' | 'write';

/** Callback for processing entity metadata during discovery or entity generation. */
export type MetadataProcessor = (metadata: EntityMetadata[], platform: Platform) => MaybePromise<void>;

/** Extracts the return type if `T` is a function, otherwise returns `T` as-is. */
export type MaybeReturnType<T> = T extends (...args: any[]) => infer R ? R : T;

/**
 * Extended `EntitySchema` interface that carries additional type-level metadata (entity name, properties, table name).
 * Returned by `defineEntity()` to provide strong type inference without explicit generics.
 */
export interface EntitySchemaWithMeta<
  TName extends string = string,
  TTableName extends string = string,
  TEntity = any,
  TBase = never,
  TProperties extends Record<string, any> = Record<string, any>,
  TClass extends EntityCtor = EntityCtor<TEntity>,
  TDiscriminatorColumn extends string | undefined = undefined,
> extends EntitySchema<TEntity, TBase, TClass> {
  readonly name: TName;
  readonly properties: TProperties;
  readonly tableName: TTableName;
  /** @internal Direct entity type access - avoids expensive pattern matching */
  readonly '~entity': TEntity;
  /** @internal Type-level marker carrying the discriminator column name, used by `defineEntity()` to narrow inherited discriminator properties to the literal `discriminatorValue` of each child schema. */
  readonly '~discriminatorColumn'?: TDiscriminatorColumn;
  /** @internal */
  readonly class: TClass & { '~entityName'?: TName; '~discriminatorColumn'?: TDiscriminatorColumn };
}

/**
 * Extracts the entity type from an `EntitySchema`, `EntitySchemaWithMeta`, or entity class.
 * Uses a fast-path direct property access when available, falling back to generic inference.
 */
export type InferEntity<Schema> = Schema extends { '~entity': infer E }
  ? E
  : Schema extends EntitySchema<infer Entity>
    ? Entity
    : Schema extends EntityClass<infer Entity>
      ? Entity
      : Schema;
