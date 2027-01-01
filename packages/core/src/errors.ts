import type {
  AnyEntity,
  Constructor,
  Dictionary,
  EntityMetadata,
  EntityName,
  EntityProperty,
  IPrimaryKey,
} from './typings.js';
import type { Collection } from './entity/Collection.js';
import { inspect } from './logging/inspect.js';
import { Utils } from './utils/Utils.js';

/** Base error class for ORM validation errors such as invalid entity state or incorrect usage. */
export class ValidationError<T extends AnyEntity = AnyEntity> extends Error {
  constructor(
    message: string,
    readonly entity?: T,
  ) {
    super(message);
    Error.captureStackTrace(this, this.constructor);

    this.name = this.constructor.name;
    this.message = message;
  }

  /**
   * Gets instance of entity that caused this error.
   */
  getEntity(): AnyEntity | undefined {
    return this.entity;
  }

  static fromWrongPropertyType(
    entity: AnyEntity,
    property: string,
    expectedType: string,
    givenType: string,
    givenValue: string,
  ): ValidationError {
    const entityName = entity.constructor.name;
    const msg = `Trying to set ${entityName}.${property} of type '${expectedType}' to ${inspect(givenValue)} of type '${givenType}'`;

    return new ValidationError(msg);
  }

  static fromWrongRepositoryType(entityName: string, repoType: string, method: string): ValidationError {
    const msg = `Trying to use EntityRepository.${method}() with '${entityName}' entity while the repository is of type '${repoType}'`;

    return new ValidationError(msg);
  }

  static fromMergeWithoutPK(meta: EntityMetadata): ValidationError {
    return new ValidationError(`You cannot merge entity '${meta.className}' without identifier!`);
  }

  static referenceWithoutPK(entity: AnyEntity): ValidationError {
    return new ValidationError(
      `Entity '${entity.constructor.name}' is only known by an alternate key and has no primary key, load it first`,
      entity,
    );
  }

  static transactionRequired(): ValidationError {
    return new ValidationError('An open transaction is required for this operation');
  }

  static entityNotManaged(entity: AnyEntity): ValidationError {
    return new ValidationError(
      `Entity ${entity.constructor.name} is not managed. An entity is managed if its fetched from the database or registered as new through EntityManager.persist()`,
    );
  }

  static invalidCollectionCondition(collection: Collection<any>, key: string, operator = '$in'): ValidationError {
    return new ValidationError(
      `Collection ${this.collectionName(collection)} of ${collection.property.type} entities cannot be used as a value of ${key} with the ${operator} operator. Only a primary key or a relation to the same entity can be compared with a collection, via '$in', '$nin', '$eq' or '$ne'.`,
    );
  }

  static collectionWithoutOwnerPK(collection: Collection<any>): ValidationError {
    return new ValidationError(
      `Collection ${this.collectionName(collection)} cannot be used in a condition, its owner has no primary key value`,
      collection.owner,
    );
  }

  static collectionNotLoaded(collection: Collection<any>, solution = 'load it first'): ValidationError {
    return new ValidationError(
      `Collection ${this.collectionName(collection)} cannot be used in this condition without knowing its items, ${solution}`,
      collection.owner,
    );
  }

  private static collectionName(collection: Collection<any>): string {
    return `${collection.owner.constructor.name}.${collection.property.name}`;
  }

  static notEntity(owner: AnyEntity, prop: EntityProperty, data: any): ValidationError {
    const type = /\[object (\w+)]/.exec(Object.prototype.toString.call(data))![1].toLowerCase();
    return new ValidationError(
      `Entity of type ${prop.type} expected for property ${owner.constructor.name}.${prop.name}, ${inspect(data)} of type ${type} given. If you are using Object.assign(entity, data), use em.assign(entity, data) instead.`,
    );
  }

  static notDiscoveredEntity(data: any, meta?: EntityMetadata, action = 'persist'): ValidationError {
    /* v8 ignore next */
    const type = meta?.className ?? /\[object (\w+)]/.exec(Object.prototype.toString.call(data))![1].toLowerCase();
    let err = `Trying to ${action} not discovered entity of type ${type}.`;

    if (meta) {
      err += ` Entity with this name was discovered, but not the prototype you are passing to the ORM. If using EntitySchema, be sure to point to the implementation via \`class\`.`;
    }

    return new ValidationError(err);
  }

  static invalidPropertyName(entityName: EntityName, invalid: string): ValidationError {
    return new ValidationError(`Entity '${Utils.className(entityName)}' does not have property '${invalid}'`);
  }

  static invalidCollectionValues(entityName: string, propName: string, invalid: unknown): ValidationError {
    return new ValidationError(
      `Invalid collection values provided for '${entityName}.${propName}' in ${entityName}.assign(): ${inspect(invalid)}`,
    );
  }

  static invalidEnumArrayItems(entityName: string, invalid: unknown): ValidationError {
    return new ValidationError(`Invalid enum array items provided in ${entityName}: ${inspect(invalid)}`);
  }

  static invalidType(type: Constructor<any>, value: any, mode: string): ValidationError {
    const valueType = /\[object (\w+)]/.exec(Object.prototype.toString.call(value))![1].toLowerCase();

    if (value instanceof Date) {
      value = value.toISOString();
    }

    return new ValidationError(
      `Could not convert ${mode} value '${value}' of type '${valueType}' to type ${type.name}`,
    );
  }

  static propertyRequired(entity: AnyEntity, property: EntityProperty): ValidationError {
    const entityName = entity.__meta!.className;
    return new ValidationError(
      `Value for ${entityName}.${property.name} is required, '${entity[property.name]}' found\nentity: ${inspect(entity)}`,
      entity,
    );
  }

  static cannotModifyInverseCollection(owner: AnyEntity, property: EntityProperty): ValidationError {
    const inverseCollection = `${owner.constructor.name}.${property.name}`;
    const ownerCollection = `${property.type}.${property.mappedBy}`;
    const error =
      `You cannot modify inverse side of M:N collection ${inverseCollection} when the owning side is not initialized. ` +
      `Consider working with the owning side instead (${ownerCollection}).`;

    return new ValidationError(error, owner);
  }

  static cannotModifyReadonlyCollection(owner: AnyEntity, property: EntityProperty): ValidationError {
    return new ValidationError(
      `You cannot modify collection ${owner.constructor.name}.${property.name} as it is marked as readonly.`,
      owner,
    );
  }

  static cannotRemoveFromCollectionWithoutOrphanRemoval(owner: AnyEntity, property: EntityProperty): ValidationError {
    const options = [
      ' - add `orphanRemoval: true` to the collection options',
      " - add `deleteRule: 'cascade'` to the owning side options",
      ' - add `nullable: true` to the owning side options',
    ].join('\n');
    return new ValidationError(
      `Removing items from collection ${owner.constructor.name}.${property.name} without \`orphanRemoval: true\` would break non-null constraint on the owning side. You have several options: \n${options}`,
      owner,
    );
  }

  static invalidCompositeIdentifier(meta: EntityMetadata): ValidationError {
    return new ValidationError(`Composite key required for entity ${meta.className}.`);
  }

  static cannotCommit(): ValidationError {
    return new ValidationError('You cannot call em.flush() from inside lifecycle hook handlers');
  }

  static cannotUseGlobalContext(): ValidationError {
    return new ValidationError(
      "Using global EntityManager instance methods for context specific actions is disallowed. If you need to work with the global instance's identity map, use `allowGlobalContext` configuration option or `fork()` instead.",
    );
  }

  static sessionContextNotSupported(): ValidationError {
    return new ValidationError(
      'Database session context (row level security) is only supported by the PostgreSQL driver. To test a PostgreSQL app without a server, use the `@mikro-orm/pglite` driver instead of sqlite.',
    );
  }

  static sessionContextRequiresImplicitTransactions(): ValidationError {
    return new ValidationError(
      "Cannot set a database session context (row level security) with the 'transaction' strategy while 'implicitTransactions' is disabled. The context is applied on transaction begin, but writes would run without a transaction and silently bypass the policies. Enable 'implicitTransactions', wrap the work in 'em.transactional()', or use the 'connection' session context strategy.",
    );
  }

  static sessionContextWithDisabledTransactions(): ValidationError {
    return new ValidationError(
      "Cannot set a database session context (row level security) with the 'transaction' strategy while transactions are disabled via 'disableTransactions'. The context is applied on transaction begin, so flushes would run without it and silently bypass the policies. Enable transactions, or use the 'connection' session context strategy.",
    );
  }

  static sessionContextInsideTransaction(action: 'set' | 'clear' = 'set'): ValidationError {
    const advice =
      action === 'set'
        ? "Set the session context before starting the transaction (e.g. via 'em.fork({ session })')."
        : 'Clear the session context outside the transaction.';

    return new ValidationError(
      `Cannot ${action} a database session context (row level security) inside an active transaction. The context is applied when the transaction begins or the connection is reserved, so the change would never reach an already-open transaction (with the 'connection' strategy the pinned connection was reserved with the previous context). ${advice}`,
    );
  }

  static cannotStageNonScalarSessionVariable(filterName: string, argName: string): ValidationError {
    return new ValidationError(
      `Cannot stage the '${argName}' argument of filter '${filterName}' as a session variable (row level security) — only scalar values (string, number, boolean, Date) can be mirrored to the database policy backing the filter.`,
    );
  }

  static sessionContextStreamRequiresTransaction(): ValidationError {
    return new ValidationError(
      "Cannot stream under a database session context (row level security) with the 'transaction' strategy outside a transaction. Streaming never opens the implicit transaction that applies the context, so the streamed rows would not be scoped by it (other tenants' rows would leak). Wrap the stream in 'em.transactional()', or use the 'connection' session context strategy.",
    );
  }

  static connectionSessionContextNotSupported(): ValidationError {
    return new ValidationError(
      "The 'connection' session context strategy requires a driver that supports per-acquire connection hooks (the `postgresql` driver). Use the default 'transaction' strategy instead.",
    );
  }

  static cannotUseOperatorsInsideEmbeddables(
    entityName: EntityName,
    propName: string,
    payload: unknown,
  ): ValidationError {
    return new ValidationError(
      `Using operators inside embeddables is not allowed, move the operator above. (property: ${Utils.className(entityName)}.${propName}, payload: ${inspect(payload)})`,
    );
  }

  static cannotUseGroupOperatorsInsideScalars(
    entityName: EntityName,
    propName: string,
    payload: unknown,
  ): ValidationError {
    return new ValidationError(
      `Using group operators ($and/$or) inside scalar properties is not allowed, move the operator above. (property: ${Utils.className(entityName)}.${propName}, payload: ${inspect(payload)})`,
    );
  }

  static invalidEmbeddableQuery(entityName: EntityName, propName: string, embeddableType: string): ValidationError {
    return new ValidationError(
      `Invalid query for entity '${Utils.className(entityName)}', property '${propName}' does not exist in embeddable '${embeddableType}'`,
    );
  }

  static cannotUseOperatorsInUpsertKeys(entityName: EntityName, propName: string, payload: unknown): ValidationError {
    return new ValidationError(
      `Invalid value of ${Utils.className(entityName)}.${propName}, operators are not allowed in the unique keys of upsert data: ${inspect(payload)}`,
    );
  }

  static cannotUseOperatorsInUpsertData(entityName: EntityName, key: string): ValidationError {
    return new ValidationError(
      `Invalid upsert data for ${Utils.className(entityName)}, operators are not allowed: ${key}`,
    );
  }

  static invalidQueryCondition(cond: unknown): ValidationError {
    return new ValidationError(`Invalid query condition: ${inspect(cond, { depth: 5 })}`);
  }

  static invalidPaginationValue(option: string, value: unknown): ValidationError {
    return new ValidationError(
      `Invalid '${option}' value ${inspect(value)}, expected a number or a string with a non-negative integer.`,
    );
  }

  static invalidJoinType(joinType: unknown): ValidationError {
    return new ValidationError(`Invalid 'joinType' value ${inspect(joinType)}, expected 'inner join' or 'left join'.`);
  }
}

/** Error thrown when cursor-based pagination encounters missing or invalid cursor values. */
export class CursorError<T extends AnyEntity = AnyEntity> extends ValidationError<T> {
  static entityNotPopulated(entity: AnyEntity, prop: string): ValidationError {
    return new CursorError(`Cannot create cursor, value for '${entity.constructor.name}.${prop}' is missing.`);
  }

  static missingValue(entityName: string, prop: string): ValidationError {
    return new CursorError(`Invalid cursor condition, value for '${entityName}.${prop}' is missing.`);
  }

  static invalidCursor(entityName: string, cause: Error): CursorError {
    const error = new CursorError(`Invalid cursor for entity ${entityName}: ${cause.message}`);
    error.cause = cause;
    return error;
  }
}

/** Error thrown when an optimistic lock conflict is detected during entity persistence. */
export class OptimisticLockError<T extends AnyEntity = AnyEntity> extends ValidationError<T> {
  static notVersioned(meta: EntityMetadata): OptimisticLockError {
    return new OptimisticLockError(`Cannot obtain optimistic lock on unversioned entity ${meta.className}`);
  }

  static lockFailed(entityOrName: AnyEntity | string): OptimisticLockError {
    const name = typeof entityOrName === 'string' ? entityOrName : entityOrName.constructor.name;
    const entity = typeof entityOrName === 'string' ? undefined : entityOrName;

    return new OptimisticLockError(`The optimistic lock on entity ${name} failed`, entity);
  }

  static lockFailedVersionMismatch(
    entity: AnyEntity,
    expectedLockVersion: number | Date,
    actualLockVersion: number | Date,
  ): OptimisticLockError {
    expectedLockVersion = expectedLockVersion instanceof Date ? expectedLockVersion.getTime() : expectedLockVersion;
    actualLockVersion = actualLockVersion instanceof Date ? actualLockVersion.getTime() : actualLockVersion;

    return new OptimisticLockError(
      `The optimistic lock failed, version ${expectedLockVersion} was expected, but is actually ${actualLockVersion}`,
      entity,
    );
  }
}

/** Error thrown when entity metadata is invalid, incomplete, or inconsistent. */
export class MetadataError<T extends AnyEntity = AnyEntity> extends ValidationError<T> {
  static fromMissingPrimaryKey(meta: EntityMetadata): MetadataError {
    return new MetadataError(`${meta.className} entity is missing @PrimaryKey()`);
  }

  static fromWrongReference(
    meta: EntityMetadata,
    prop: EntityProperty,
    key: 'inversedBy' | 'mappedBy',
    owner?: EntityProperty,
  ): MetadataError {
    if (owner) {
      return MetadataError.fromMessage(
        meta,
        prop,
        `has wrong '${key}' reference type: ${owner.type} instead of ${meta.className}`,
      );
    }

    return MetadataError.fromMessage(meta, prop, `has unknown '${key}' reference: ${prop.type}.${prop[key]}`);
  }

  static fromWrongForeignKey(meta: EntityMetadata, prop: EntityProperty, key: string): MetadataError {
    return MetadataError.fromMessage(
      meta,
      prop,
      `requires explicit '${key}' option, since the 'joinColumns' are not matching the length.`,
    );
  }

  static fromWrongTypeDefinition(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    if (!prop.type) {
      return MetadataError.fromMessage(meta, prop, `is missing type definition`);
    }

    return MetadataError.fromMessage(meta, prop, `has unknown type: ${prop.type}`);
  }

  static fromWrongOwnership(meta: EntityMetadata, prop: EntityProperty, key: 'inversedBy' | 'mappedBy'): MetadataError {
    const type = key === 'inversedBy' ? 'owning' : 'inverse';
    const other = key === 'inversedBy' ? 'mappedBy' : 'inversedBy';

    return new MetadataError(
      `Both ${meta.className}.${prop.name} and ${prop.type}.${prop[key]} are defined as ${type} sides, use '${other}' on one of them`,
    );
  }

  static fromWrongReferenceKind(meta: EntityMetadata, owner: EntityProperty, prop: EntityProperty): MetadataError {
    return new MetadataError(
      `${meta.className}.${prop.name} is of type ${prop.kind} which is incompatible with its owning side ${prop.type}.${owner.name} of type ${owner.kind}`,
    );
  }

  static fromInversideSidePrimary(meta: EntityMetadata, owner: EntityProperty, prop: EntityProperty): MetadataError {
    return new MetadataError(
      `${meta.className}.${prop.name} cannot be primary key as it is defined as inverse side. Maybe you should swap the use of 'inversedBy' and 'mappedBy'.`,
    );
  }

  static unknownIndexProperty(meta: EntityMetadata, prop: string, type: string): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} has wrong ${type} definition: '${prop}' does not exist. You need to use property name, not column name.`,
    );
  }

  static multipleVersionFields(meta: EntityMetadata, fields: string[]): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} has multiple version properties defined: '${fields.join("', '")}'. Only one version property is allowed per entity.`,
    );
  }

  static invalidVersionFieldType(meta: EntityMetadata): MetadataError {
    const prop = meta.properties[meta.versionProperty];
    return new MetadataError(
      `Version property ${meta.className}.${prop.name} has unsupported type '${prop.type}'. Only 'number' and 'Date' are allowed.`,
    );
  }

  static fromUnknownEntity(entityName: string, source: string): MetadataError {
    return new MetadataError(
      `Entity '${entityName}' was not discovered, please make sure to provide it in 'entities' array when initializing the ORM (used in ${source})`,
    );
  }

  static noEntityDiscovered(): MetadataError {
    return new MetadataError('No entities were discovered');
  }

  static onlyAbstractEntitiesDiscovered(): MetadataError {
    return new MetadataError(
      'Only abstract entities were discovered, maybe you forgot to use @Entity() decorator? This can also happen when you have multiple `@mikro-orm/core` packages installed side by side.',
    );
  }

  static duplicateEntityDiscovered(paths: string[]): MetadataError {
    return new MetadataError(`Duplicate table names are not allowed: ${paths.join(', ')}`);
  }

  static duplicateFieldName(entityName: EntityName, names: [string, string][]): MetadataError {
    return new MetadataError(
      `Duplicate fieldNames are not allowed: ${names.map(n => `${Utils.className(entityName)}.${n[0]} (fieldName: '${n[1]}')`).join(', ')}`,
    );
  }

  static multipleDecorators(entityName: string, propertyName: string): MetadataError {
    return new MetadataError(`Multiple property decorators used on '${entityName}.${propertyName}' property`);
  }

  static missingMetadata(entity: string): MetadataError {
    return new MetadataError(`Metadata for entity ${entity} not found`);
  }

  static ambiguousEntityName(className: string): MetadataError {
    return new MetadataError(
      `Entity name '${className}' is ambiguous, multiple discovered entity classes share it (possibly due to a minifier mangling class names). Use a class reference instead of a string name.`,
    );
  }

  static invalidPrimaryKey(meta: EntityMetadata, prop: EntityProperty, requiredName: string): MetadataError {
    return this.fromMessage(meta, prop, `has wrong field name, '${requiredName}' is required in current driver`);
  }

  static invalidManyToManyWithPivotEntity(
    meta1: EntityMetadata,
    prop1: EntityProperty,
    meta2: EntityMetadata,
    prop2: EntityProperty,
  ): MetadataError {
    const p1 = `${meta1.className}.${prop1.name}`;
    const p2 = `${meta2.className}.${prop2.name}`;
    return new MetadataError(
      `${p1} and ${p2} use the same 'pivotEntity', but don't form a bidirectional relation. Specify 'inversedBy' or 'mappedBy' to link them.`,
    );
  }

  static targetIsAbstract(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `targets abstract entity ${prop.type}. Maybe you forgot to put @Entity() decorator on the ${prop.type} class?`,
    );
  }

  static nonPersistentCompositeProp(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `is non-persistent relation which targets composite primary key. This is not supported and will cause issues, 'persist: false' should be added to the properties representing single columns instead.`,
    );
  }

  static propertyTargetsEntityType(meta: EntityMetadata, prop: EntityProperty, target: EntityMetadata): MetadataError {
    /* v8 ignore next */
    const suggestion = target.embeddable ? 'Embedded' : 'ManyToOne';
    return this.fromMessage(
      meta,
      prop,
      `is defined as scalar @Property(), but its type is a discovered entity ${target.className}. Maybe you want to use @${suggestion}() decorator instead?`,
    );
  }

  static throughRelationMissingProperty(
    meta: EntityMetadata,
    prop: EntityProperty,
    through: EntityMetadata,
    side: 'owner' | 'target',
  ): MetadataError {
    const target = side === 'owner' ? meta.className : prop.targetMeta!.className;
    return this.fromMessage(
      meta,
      prop,
      `uses 'through' entity ${through.className} which has no ManyToOne property pointing to ${target}`,
    );
  }

  static throughRelationCompositeTarget(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `uses 'through' option which is not supported for targets with composite primary key`,
    );
  }

  static throughRelationInvalidKind(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `uses 'through' option which is only supported for ManyToOne and OneToOne relations`,
    );
  }

  static fromMissingOption(meta: EntityMetadata, prop: EntityProperty, option: string): MetadataError {
    return this.fromMessage(meta, prop, `is missing '${option}' option`);
  }

  static targetKeyOnManyToMany(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(meta, prop, `uses 'targetKey' option which is not supported for ManyToMany relations`);
  }

  static targetKeyNotUnique(meta: EntityMetadata, prop: EntityProperty, target?: EntityMetadata): MetadataError {
    const targetName = target?.className ?? prop.type;
    return this.fromMessage(
      meta,
      prop,
      `has 'targetKey' set to '${prop.targetKey}', but ${targetName}.${prop.targetKey} is not marked as unique`,
    );
  }

  static targetKeyNotFound(meta: EntityMetadata, prop: EntityProperty, target?: EntityMetadata): MetadataError {
    const targetName = target?.className ?? prop.type;
    return this.fromMessage(
      meta,
      prop,
      `has 'targetKey' set to '${prop.targetKey}', but ${targetName}.${prop.targetKey} does not exist`,
    );
  }

  static incompatiblePolymorphicTargets(
    meta: EntityMetadata,
    prop: EntityProperty,
    target1: EntityMetadata,
    target2: EntityMetadata,
    reason: string,
  ): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `has incompatible polymorphic targets ${target1.className} and ${target2.className}: ${reason}`,
    );
  }

  static dangerousPropertyName(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return this.fromMessage(
      meta,
      prop,
      `uses a dangerous property name '${prop.name}' which could lead to prototype pollution. Please use a different property name.`,
    );
  }

  static viewEntityWithoutExpression(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `View entity ${meta.className} is missing 'expression'. View entities must have an expression defining the SQL query.`,
    );
  }

  static mixedInheritanceStrategies(root: EntityMetadata, child: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${child.className} cannot mix STI (Single Table Inheritance) and TPT (Table-Per-Type) inheritance. Root entity ${root.className} uses STI (discriminatorColumn) but also has inheritance: 'tpt'. Choose one inheritance strategy per hierarchy.`,
    );
  }

  static tptNotSupportedByDriver(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} uses TPT (Table-Per-Type) inheritance which is not supported by the current driver. TPT requires SQL JOINs and is only available with SQL drivers.`,
    );
  }

  /** Thrown when database triggers are defined on an entity using a driver that does not support them. */
  static triggersNotSupportedByDriver(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} defines database triggers which are not supported by the current driver. Triggers are only available with SQL drivers.`,
    );
  }

  /** Thrown when deferrable triggers are declared on an entity using a driver that does not support them. */
  static deferrableTriggersNotSupportedByDriver(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} declares deferrable triggers (\`deferMode\`) which are not supported by the current driver. Deferrable triggers are only available with the PostgreSQL and PGlite drivers.`,
    );
  }

  /** Thrown when row level security is declared on an entity using a driver that does not support it. */
  static rowLevelSecurityNotSupportedByDriver(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} declares row level security which is not supported by the current driver. Row level security is only available with the PostgreSQL driver. To test a PostgreSQL app without a server, use the \`@mikro-orm/pglite\` driver instead of sqlite.`,
    );
  }

  /** Thrown when the `sequence` option is declared on a property that is not autoincrement. */
  static sequenceWithoutAutoincrement(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return MetadataError.fromMessage(meta, prop, `defines the 'sequence' option, but is not an autoincrement property`);
  }

  /** Thrown when the `sequence` option is combined with an identity option list in `generated`. */
  static sequenceWithIdentityOptions(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return MetadataError.fromMessage(
      meta,
      prop,
      `defines the 'sequence' option together with identity options in 'generated', use only one of them`,
    );
  }

  /** Thrown when `sequence.incrementBy` is declared on a platform without a per-column increment. */
  static sequenceIncrementNotSupported(meta: EntityMetadata, prop: EntityProperty, platform: string): MetadataError {
    return MetadataError.fromMessage(
      meta,
      prop,
      `defines 'sequence.incrementBy', but ${platform} does not support a per-column increment`,
    );
  }

  /** Thrown when row level security is declared on a non-root entity of an STI hierarchy. */
  static rowLevelSecurityOnNonRootStiEntity(meta: EntityMetadata): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} declares row level security, but it is part of a single table inheritance hierarchy. Declare policies on the root entity ${meta.root.className} instead, as the whole hierarchy shares a single table.`,
    );
  }

  /** Thrown when two policies on the same entity are given the same explicit name. */
  static duplicatePolicyName(meta: EntityMetadata, name: string): MetadataError {
    return new MetadataError(
      `Entity ${meta.className} declares multiple row level security policies named '${name}'. Policy names must be unique per table; rename one of them or omit the name to use an auto-generated one.`,
    );
  }

  /** Thrown when a filter flagged with `rls` is declared on a driver that does not support row level security. */
  static rlsFilterNotSupportedByDriver(meta: EntityMetadata, filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' on entity ${meta.className} is flagged with 'rls', which is only supported by the PostgreSQL driver. To test a PostgreSQL app without a server, use the \`@mikro-orm/pglite\` driver instead of sqlite.`,
    );
  }

  /** Thrown when a filter flagged with `rls` is declared on a non-root entity of an STI hierarchy. */
  static rlsFilterOnNonRootStiEntity(meta: EntityMetadata, filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' on entity ${meta.className} is flagged with 'rls', but the entity is part of a single table inheritance hierarchy. Declare the filter on the root entity ${meta.root.className} instead, as the whole hierarchy shares a single table and the policy would never be created otherwise.`,
    );
  }

  /** Thrown when a global (config or EM registered) filter is flagged with `rls`; RLS filters must be entity scoped. */
  static rlsFilterMustBeEntityScoped(filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' is a global filter and cannot be flagged with 'rls'. RLS filters must be declared on an entity via @Filter() so a policy can be attached to its table.`,
    );
  }

  /** Thrown when an entity-scoped `rls` filter is registered at runtime via `em.addFilter()` instead of in metadata. */
  static rlsFilterCannotBeRegisteredAtRuntime(filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' cannot be flagged with 'rls' when registered at runtime via 'em.addFilter()'. RLS filters must be declared in entity metadata via the @Filter() decorator (or the entity 'filters' option) so a policy can be attached to the table.`,
    );
  }

  /** Thrown when a filter's custom `setting` is used with more than one argument. */
  static rlsFilterMultiArgSetting(filterName: string, args: string[]): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' sets a custom 'setting' but references multiple arguments (${args.join(', ')}). A custom 'setting' is only allowed for single-argument RLS filters; remove it to use the default 'mikro.${filterName}.<arg>' names.`,
    );
  }

  /** Thrown when an `rls` filter's condition depends on runtime state and cannot be compiled to a static policy. */
  static rlsFilterDependsOnRuntimeState(filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' cannot be compiled to an RLS policy because its condition depends on runtime state (it accesses 'em', 'type', 'options' or 'entityName', or resolves asynchronously). Declare an explicit policy instead.`,
    );
  }

  /** Thrown when an `rls` filter compares against a column whose type has no automatic session-variable cast. */
  static rlsFilterUncastableType(filterName: string, columnType: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' cannot be compiled to an RLS policy because the column type '${columnType}' has no automatic session-variable cast. Declare an explicit policy instead.`,
    );
  }

  /** Thrown when an `rls` filter references an argument outside of a direct comparison, which cannot be compiled. */
  static rlsFilterUnsupportedCond(filterName: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' cannot be compiled to an RLS policy because it references an argument outside of a direct comparison (only expressions like { prop: args.x } are supported). Declare an explicit policy instead.`,
    );
  }

  /** Thrown when an `rls` filter compares against a column the schema generator does not manage. */
  static rlsFilterUnmanagedColumn(filterName: string, column: string): MetadataError {
    return new MetadataError(
      `Filter '${filterName}' cannot be compiled to an RLS policy because column '${column}' is not part of the managed schema (e.g. the property is marked 'persist: false' or the column is excluded via 'skipColumns'). Declare an explicit policy instead.`,
    );
  }

  private static fromMessage(meta: EntityMetadata, prop: EntityProperty, message: string): MetadataError {
    return new MetadataError(`${meta.className}.${prop.name} ${message}`);
  }

  static encryptedPropertyNotScalar(meta: EntityMetadata, prop: EntityProperty): MetadataError {
    return new MetadataError(
      `${meta.className}.${prop.name} cannot be encrypted, only scalar properties are supported.`,
    );
  }

  static encryptedPropertyOption(
    meta: EntityMetadata,
    prop: EntityProperty,
    option: string,
    needsBlindIndex = false,
  ): MetadataError {
    const hint = needsBlindIndex
      ? `without a blind index, use \`encrypted: { blindIndex: true }\``
      : `on an encrypted property`;
    return new MetadataError(
      `${meta.className}.${prop.name} uses the '${option}' option, which is not supported ${hint}.`,
    );
  }

  static encryptedPropertyInObjectEmbeddable(
    meta: EntityMetadata,
    embedded: EntityProperty,
    prop: EntityProperty,
  ): MetadataError {
    return new MetadataError(
      `${meta.className}.${embedded.name} is stored as JSON, so its property '${prop.name}' cannot be encrypted. Encrypted properties are supported only in inline embeddables.`,
    );
  }

  static encryptedPropertyMismatch(meta: EntityMetadata, prop: EntityProperty, other: EntityMetadata): MetadataError {
    return new MetadataError(
      `${meta.className}.${prop.name} shares its column with ${other.className}.${prop.name}, so both have to be encrypted, or neither of them.`,
    );
  }

  static duplicateBlindIndexProperty(meta: EntityMetadata, prop: EntityProperty, name: string): MetadataError {
    return new MetadataError(
      `${meta.className}.${prop.name} needs the '${name}' property for its blind index, but the entity already defines it.`,
    );
  }
}

/** Error thrown when a value of an encrypted property cannot be encrypted or decrypted. */
export class EncryptionError<T extends AnyEntity = AnyEntity> extends ValidationError<T> {}

/** Error thrown when an entity lookup fails to find the expected result. */
export class NotFoundError<T extends AnyEntity = AnyEntity> extends ValidationError<T> {
  static findOneFailed(name: string, where: Dictionary | IPrimaryKey): NotFoundError {
    return new NotFoundError(`${name} not found (${inspect(where)})`);
  }

  static findExactlyOneFailed(name: string, where: Dictionary | IPrimaryKey): NotFoundError {
    return new NotFoundError(
      `Wrong number of ${name} entities found for query ${inspect(where)}, expected exactly one`,
    );
  }

  static failedToLoadProperty(name: string, propName: string, where: unknown): NotFoundError {
    const whereString = typeof where === 'object' ? inspect(where) : where;
    return new NotFoundError(`${name} (${whereString}) failed to load property '${propName}'`);
  }
}

/** Error thrown when a transaction propagation requirement is not satisfied. */
export class TransactionStateError extends ValidationError {
  static requiredTransactionNotFound(propagation: string): TransactionStateError {
    return new TransactionStateError(
      `No existing transaction found for transaction marked with propagation "${propagation}"`,
    );
  }

  static transactionNotAllowed(propagation: string): TransactionStateError {
    return new TransactionStateError(
      `Existing transaction found for transaction marked with propagation "${propagation}"`,
    );
  }

  static invalidPropagation(propagation: string): TransactionStateError {
    return new TransactionStateError(`Unsupported transaction propagation type: ${propagation}`);
  }
}
