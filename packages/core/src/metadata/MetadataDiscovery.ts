import {
  type Constructor,
  type Dictionary,
  type EntityClass,
  type EntityCtor,
  type EntityKey,
  EntityMetadata,
  type EntityName,
  type EntityProperty,
  type SchemaTable,
  type TriggerDef,
} from '../typings.js';
import { compareArrays, Utils } from '../utils/Utils.js';
import { QueryHelper } from '../utils/QueryHelper.js';
import { CompositeKey } from '../utils/CompositeKey.js';
import type { Configuration } from '../utils/Configuration.js';
import { MetadataValidator } from './MetadataValidator.js';
import { MetadataProvider } from './MetadataProvider.js';
import type { NamingStrategy } from '../naming-strategy/NamingStrategy.js';
import { MetadataStorage } from './MetadataStorage.js';
import { EntitySchema } from './EntitySchema.js';
import { Cascade, type QueryOrderMap, ReferenceKind } from '../enums.js';
import { MetadataError } from '../errors.js';
import type { Platform } from '../platforms/Platform.js';
import { t, Type } from '../types/index.js';
import { colors } from '../logging/colors.js';
import { raw, Raw } from '../utils/RawQueryFragment.js';
import type { Logger } from '../logging/Logger.js';
import { BaseEntity } from '../entity/BaseEntity.js';
import { EncryptedType } from '../encryption/EncryptedType.js';
import { BlindIndexType } from '../encryption/BlindIndexType.js';

/** Relations of all discovered entities grouped by the class name of their target. */
type ReferencingPropertiesIndex = {
  byType: Map<string, [EntityMetadata, EntityProperty][]>;
  withTargetKey: Map<string, EntityProperty[]>;
};

/** Discovers, validates, and processes entity metadata from configured sources. */
export class MetadataDiscovery {
  readonly #namingStrategy: NamingStrategy;
  readonly #metadataProvider: MetadataProvider;
  readonly #logger: Logger;
  readonly #schemaHelper: unknown;
  readonly #validator = new MetadataValidator();
  readonly #discovered: EntityMetadata[] = [];

  readonly #metadata: MetadataStorage;
  readonly #platform: Platform;
  readonly #config: Configuration;

  constructor(metadata: MetadataStorage, platform: Platform, config: Configuration) {
    this.#metadata = metadata;
    this.#platform = platform;
    this.#config = config;
    this.#namingStrategy = this.#config.getNamingStrategy();
    this.#metadataProvider = this.#config.getMetadataProvider();
    this.#logger = this.#config.getLogger();
    this.#schemaHelper = this.#platform.getSchemaHelper();
  }

  /** Discovers all entities asynchronously and returns the populated MetadataStorage. */
  async discover(preferTs = true): Promise<MetadataStorage> {
    this.#discovered.length = 0;
    const startTime = Date.now();
    const suffix =
      this.#metadataProvider.constructor === MetadataProvider
        ? ''
        : `, using ${colors.cyan(this.#metadataProvider.constructor.name)}`;
    this.#logger.log('discovery', `ORM entity discovery started${suffix}`);
    await this.findEntities(preferTs);

    for (const meta of this.#discovered) {
      /* v8 ignore next */
      await this.#config.get('discovery').onMetadata?.(meta, this.#platform);
    }

    this.processDiscoveredEntities(this.#discovered);

    const diff = Date.now() - startTime;
    this.#logger.log(
      'discovery',
      `- entity discovery finished, found ${colors.green('' + this.#discovered.length)} entities, took ${colors.green(`${diff} ms`)}`,
    );

    const storage = this.mapDiscoveredEntities();
    /* v8 ignore next */
    await this.#config.get('discovery').afterDiscovered?.(storage, this.#platform);

    return storage;
  }

  /** Discovers all entities synchronously and returns the populated MetadataStorage. */
  discoverSync(): MetadataStorage {
    this.#discovered.length = 0;
    const startTime = Date.now();
    const suffix =
      this.#metadataProvider.constructor === MetadataProvider
        ? ''
        : `, using ${colors.cyan(this.#metadataProvider.constructor.name)}`;
    this.#logger.log('discovery', `ORM entity discovery started${suffix} in sync mode`);
    const refs = this.#config.get('entities');
    this.discoverReferences(refs as EntitySchema[]);

    for (const meta of this.#discovered) {
      /* v8 ignore next */
      void this.#config.get('discovery').onMetadata?.(meta, this.#platform);
    }

    this.processDiscoveredEntities(this.#discovered);

    const diff = Date.now() - startTime;
    this.#logger.log(
      'discovery',
      `- entity discovery finished, found ${colors.green('' + this.#discovered.length)} entities, took ${colors.green(`${diff} ms`)}`,
    );

    const storage = this.mapDiscoveredEntities();
    /* v8 ignore next */
    void this.#config.get('discovery').afterDiscovered?.(storage, this.#platform);

    return storage;
  }

  private mapDiscoveredEntities(): MetadataStorage {
    const discovered = new MetadataStorage();

    this.#discovered
      .filter(meta => meta.root.name)
      .sort((a, b) => b.root.name!.localeCompare(a.root.name!))
      .forEach(meta => {
        this.#platform.validateMetadata(meta);
        discovered.set(meta.class, meta);
      });

    for (const meta of discovered) {
      meta.root = discovered.get(meta.root.class);

      if (meta.inheritanceType === 'tpt') {
        this.computeTPTOwnProps(meta);
      }
    }

    return discovered;
  }

  private initAccessors(meta: EntityMetadata): void {
    for (const prop of Object.values(meta.properties)) {
      if (!prop.accessor || meta.properties[prop.accessor]) {
        continue;
      }

      const desc = Object.getOwnPropertyDescriptor(meta.prototype, prop.name);

      if (desc?.get || desc?.set) {
        this.initRelation(prop);
        this.initFieldName(prop);
        const accessor = prop.name;
        prop.name = typeof prop.accessor === 'string' ? prop.accessor : prop.name;

        if ((prop.accessor as unknown) === true) {
          prop.getter = prop.setter = true;
        } else {
          prop.getter = prop.setter = false;
        }

        prop.accessor = accessor;
        prop.serializedName ??= accessor;
        Utils.renameKey(meta.properties, accessor, prop.name);
      } else {
        const name = prop.name;

        // For to-one relations, only swap to the accessor for the documented
        // backing-field convention (a `_`-prefixed property like `_draft` paired
        // with `accessor: 'draft'`). The non-prefixed sibling-helper pattern
        // (`author` + `accessor: 'authorId'`) keeps the property name as the
        // canonical FK column source, so this stays non-breaking.
        if (prop.kind === ReferenceKind.SCALAR || prop.kind === ReferenceKind.EMBEDDED || name.startsWith('_')) {
          prop.name = prop.accessor;
        }

        this.initRelation(prop);
        this.initFieldName(prop);
        prop.serializedName ??= prop.accessor;
        prop.name = name;
      }
    }
  }

  /** Processes discovered entities: initializes relations, embeddables, indexes, and inheritance. */
  processDiscoveredEntities(discovered: EntityMetadata[]): EntityMetadata[] {
    for (const meta of discovered) {
      let i = 1;
      Object.values(meta.properties).forEach(prop => meta.propertyOrder.set(prop.name, i++));
      Object.values(meta.properties).forEach(prop => this.initPolyEmbeddables(prop, discovered));
      this.initAccessors(meta);
    }

    // ignore base entities (not annotated with @Entity)
    const filtered = discovered.filter(meta => meta.root.name);
    // sort so we discover entities first to get around issues with nested embeddables
    filtered.sort((a, b) => (!a.embeddable === !b.embeddable ? 0 : a.embeddable ? 1 : -1));
    filtered.forEach(meta => this.initSingleTableInheritance(meta, filtered));
    filtered.forEach(meta => this.initTPTRelationships(meta, filtered));
    filtered.forEach(meta => this.defineBaseEntityProperties(meta));
    filtered.forEach(meta => {
      const newMeta = EntitySchema.fromMetadata(meta).init().meta;
      return this.#metadata.set(newMeta.class, newMeta);
    });

    filtered.forEach(meta => this.initAutoincrement(meta));

    const forEachProp = (cb: (meta: EntityMetadata, prop: EntityProperty) => unknown) => {
      filtered.forEach(meta => Object.values(meta.properties).forEach(prop => cb(meta, prop)));
    };

    filtered.forEach(meta => this.initEncryptedProperties(meta));
    forEachProp((m, p) => this.initFactoryField(m, p));
    forEachProp((m, p) => this.initPolymorphicRelation(m, p, filtered));
    forEachProp((_m, p) => this.initRelation(p));
    forEachProp((m, p) => this.initEmbeddables(m, p));
    forEachProp((_m, p) => this.initFieldName(p));
    filtered.forEach(meta => this.finalizeTPTInheritance(meta, filtered));
    filtered.forEach(meta => this.computeTPTOwnProps(meta));
    forEachProp((m, p) => this.initVersionProperty(m, p));
    forEachProp((m, p) => this.initCustomType(m, p));
    forEachProp((m, p) => this.initGeneratedColumn(m, p));

    filtered.forEach(meta => this.initAutoincrement(meta)); // once again after we init custom types
    filtered.forEach(meta => this.initCheckConstraints(meta));
    filtered.forEach(meta => this.initTriggers(meta));
    // filter names are load-bearing for RLS (policy and session variable names), backfill from the dictionary key
    filtered.forEach(meta => Object.entries(meta.filters).forEach(([key, filter]) => (filter.name ??= key)));
    filtered.forEach(meta => this.initPolicies(meta));

    forEachProp((m, p) => {
      this.initDefaultValue(p);
      this.inferTypeFromDefault(p);
      this.initRelation(p);
      this.initThroughRelation(m, p);
      this.initColumnType(p);
      this.initReturning(p);
    });

    forEachProp((m, p) => this.initIndexes(m, p));
    filtered.forEach(meta => this.autoWireBidirectionalProperties(meta));

    for (const meta of filtered) {
      discovered.push(...this.processEntity(meta));
    }

    discovered.forEach(meta => meta.sync(true));
    this.#metadataProvider.combineCache();
    const referencingProperties = this.indexReferencingProperties(filtered);

    discovered.forEach(meta => CompositeKey.initMetadata(meta));

    return discovered.map(meta => {
      meta = this.#metadata.get(meta.class);
      meta.sync(true);
      this.findReferencingProperties(meta, referencingProperties);

      if (meta.inheritanceType === 'tpt') {
        this.computeTPTOwnProps(meta);
      }

      CompositeKey.initMetadata(meta);

      return meta;
    });
  }

  private async findEntities(preferTs: boolean): Promise<EntityMetadata<any>[]> {
    const { entities, entitiesTs, baseDir } = this.#config.getAll();
    const targets = preferTs && entitiesTs.length > 0 ? entitiesTs : entities;
    const processed: (EntitySchema | EntityClass)[] = [];
    const paths: string[] = [];

    for (const entity of targets) {
      if (typeof entity === 'string') {
        paths.push(entity);
      } else {
        processed.push(entity);
      }
    }

    if (paths.length > 0) {
      const { discoverEntities } = await import('@mikro-orm/core/file-discovery');
      processed.push(...(await discoverEntities(paths, { baseDir })));
    }

    return this.discoverReferences(processed);
  }

  private discoverMissingTargets(): void {
    const unwrap = (type: string) =>
      type
        .replace(/Array<(.*)>/, '$1') // unwrap array
        .replace(/\[]$/, '') // remove array suffix
        .replace(/\((.*)\)/, '$1'); // unwrap union types

    const discoveredNames = new Set(this.#discovered.map(m => m.className));
    // Names can be ambiguous when a minifier mangles two classes to the same name,
    // so class references also need to be checked by identity.
    const discoveredClasses = new Set(this.#discovered.map(m => m.class));
    const discoveredByIdentity = (target: unknown) => {
      const cls = EntitySchema.is(target) ? target.meta.class : target;
      return typeof cls !== 'function' || discoveredClasses.has(cls as EntityCtor);
    };

    const missing: EntityClass[] = [];
    this.#discovered.forEach(meta =>
      Object.values(meta.properties).forEach(prop => {
        const indirect = (prop.kind === ReferenceKind.MANY_TO_MANY ? prop.pivotEntity : prop.through) as unknown as
          | EntityClass
          | (() => EntityClass)
          | undefined;

        if (indirect) {
          const target =
            typeof indirect === 'function' && !indirect.prototype ? (indirect as () => EntityClass)() : indirect;

          if (!discoveredNames.has(Utils.className(target)) || !discoveredByIdentity(target)) {
            missing.push(target);
          }
        }

        if (prop.kind !== ReferenceKind.SCALAR) {
          const target = typeof prop.entity === 'function' && !prop.entity.prototype ? prop.entity() : prop.type;

          if (
            !unwrap(prop.type)
              .split(/ ?\| ?/)
              .every(type => discoveredNames.has(type)) ||
            !Utils.asArray(target as EntityClass).every(discoveredByIdentity)
          ) {
            missing.push(...Utils.asArray(target as EntityClass));
          }
        }
      }),
    );

    if (missing.length > 0) {
      this.tryDiscoverTargets(missing);
    }
  }

  private tryDiscoverTargets(targets: EntityClass[]): void {
    for (const target of targets) {
      const schema = EntitySchema.is(target) ? target : undefined;
      const isDiscoverable = typeof target === 'function' || schema;

      if (isDiscoverable && target.name) {
        // Get the actual class for EntitySchema, or use target directly for classes
        const targetClass = schema ? schema.meta.class : target;

        if (!this.#metadata.has(targetClass)) {
          this.discoverReferences([target], false);
          this.discoverMissingTargets();
        }
      }
    }
  }

  discoverReferences<T>(refs: Iterable<EntityClass<T> | EntitySchema<T>>, validate = true): EntityMetadata<T>[] {
    const found: EntitySchema[] = [];

    for (const entity of refs) {
      if (typeof entity === 'string') {
        throw new Error('Folder based discovery requires the async `MikroORM.init()` method.');
      }

      const schema = this.getSchema(entity);
      const meta = schema.init().meta;
      this.#metadata.set(meta.class, meta);
      found.push(schema);
    }

    // discover parents (base entities) automatically
    for (const meta of this.#metadata) {
      let parent = meta.extends as any;

      if (EntitySchema.is(parent) && !this.#metadata.has(parent.init().meta.class)) {
        this.discoverReferences([parent], false);
      }

      if (typeof parent === 'function' && parent.name && !this.#metadata.has(parent)) {
        this.discoverReferences([parent], false);
      }

      /* v8 ignore next */
      if (!meta.class) {
        continue;
      }

      parent = Object.getPrototypeOf(meta.class);

      // Skip if parent is the auto-generated base class for the same entity (from setClass usage).
      // A parent carrying its own decorator metadata is a real base class even when a minifier
      // mangles it to the same name as the child.
      if (
        parent.name !== '' &&
        (parent.name !== meta.className || Object.hasOwn(parent, MetadataStorage.META_SYMBOL)) &&
        !this.#metadata.has(parent) &&
        parent !== BaseEntity
      ) {
        this.discoverReferences([parent], false);
      }
    }

    for (const schema of found) {
      this.discoverEntity(schema);
    }

    this.discoverMissingTargets();

    if (validate) {
      this.#validator.validateDiscovered(this.#discovered, this.#config.get('discovery'));
    }

    const foundNames = new Set(found.map(m => m.name));

    return this.#discovered.filter(meta => foundNames.has(meta.className));
  }

  reset<T>(entityName: EntityName<T>): void {
    const exists = this.#discovered.findIndex(
      m => m.class === entityName || m.className === Utils.className(entityName),
    );

    if (exists !== -1) {
      this.#metadata.reset(this.#discovered[exists].class);
      this.#discovered.splice(exists, 1);
    }
  }

  private getSchema<T>(entity: EntityClass<T> | EntitySchema<T>): EntitySchema<T> {
    if (EntitySchema.REGISTRY.has(entity)) {
      entity = EntitySchema.REGISTRY.get(entity)!;
    }

    if (EntitySchema.is(entity)) {
      const meta = Utils.copy(entity.meta, false);
      return EntitySchema.fromMetadata(meta);
    }

    // After the EntitySchema check, entity must be an EntityClass
    const cls = entity as EntityClass<T> & {
      [MetadataStorage.PATH_SYMBOL]?: string;
      [MetadataStorage.META_SYMBOL]?: EntityMetadata<T>;
    };
    const path = cls[MetadataStorage.PATH_SYMBOL];

    if (path) {
      // Prefer the metadata stored on the class reference, the `className-path` key can
      // collide when a minifier mangles two classes to the same name.
      const stored = Object.hasOwn(cls, MetadataStorage.META_SYMBOL)
        ? cls[MetadataStorage.META_SYMBOL]!
        : MetadataStorage.getMetadata<T>(cls.name, path);
      const meta = Utils.copy(stored, false);
      meta.path = path;
      this.#metadata.set(cls, meta);
    }

    const exists = this.#metadata.has(cls);
    const meta = this.#metadata.get<T>(cls, true);
    meta.abstract ??= !(exists && meta.name);
    const schema = EntitySchema.fromMetadata(meta);
    schema.setClass(cls as EntityCtor<T>);

    return schema;
  }

  private getRootEntity(meta: EntityMetadata): EntityMetadata {
    const base = meta.extends && this.#metadata.find(meta.extends);

    if (!base || base === meta) {
      // make sure we do not fall into infinite loop
      return meta;
    }

    const root = this.getRootEntity(base);

    // For STI or TPT, use the root entity.
    // Check both `inheritanceType` (set during discovery) and raw `inheritance` option (set before discovery).
    if (root.discriminatorColumn || root.inheritanceType || (root as Dictionary).inheritance === 'tpt') {
      return root;
    }

    return meta;
  }

  private discoverEntity<T>(schema: EntitySchema<T>): void {
    const meta = schema.meta;
    const path = meta.path;
    this.#logger.log(
      'discovery',
      `- processing entity ${colors.cyan(meta.className)}${colors.grey(path ? ` (${path})` : '')}`,
    );
    const root = this.getRootEntity(meta);
    schema.meta.path = meta.path;
    const cache = this.#metadataProvider.getCachedMetadata(meta, root);

    if (cache) {
      this.#logger.log('discovery', `- using cached metadata for entity ${colors.cyan(meta.className)}`);
      this.#discovered.push(meta);

      return;
    }

    // infer default value from property initializer early, as the metadata provider might use some defaults, e.g. string for reflect-metadata
    for (const prop of meta.props) {
      this.inferDefaultValue(meta, prop);
    }

    // if the definition is using EntitySchema we still want it to go through the metadata provider to validate no types are missing
    this.#metadataProvider.loadEntityMetadata(meta);

    if (!meta.tableName && meta.name) {
      const entityName = root.discriminatorColumn ? root.name : meta.name;
      meta.tableName = this.#namingStrategy.classToTableName(entityName!);
    }

    this.#metadataProvider.saveToCache(meta);
    meta.root = root;
    this.#discovered.push(meta);
  }

  private initNullability(prop: EntityProperty): void {
    if (prop.kind === ReferenceKind.ONE_TO_ONE) {
      return Utils.defaultValue(prop, 'nullable', prop.optional || !prop.owner);
    }

    return Utils.defaultValue(prop, 'nullable', prop.optional);
  }

  private applyNamingStrategy(meta: EntityMetadata, prop: EntityProperty): void {
    if (!prop.fieldNames) {
      this.initFieldName(prop);
    }

    if (prop.kind === ReferenceKind.MANY_TO_MANY) {
      this.initManyToManyFields(meta, prop);
    }

    if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
      this.initManyToOneFields(prop);
    }

    if (prop.kind === ReferenceKind.ONE_TO_MANY) {
      this.initOneToManyFields(prop);
    }
  }

  private initOwnColumns(meta: EntityMetadata): void {
    meta.sync();

    for (const prop of meta.props) {
      if (
        !prop.joinColumns ||
        !prop.columnTypes ||
        prop.ownColumns ||
        ![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)
      ) {
        continue;
      }

      // For polymorphic relations, ownColumns should include all fieldNames
      // (discriminator + ID columns) since they are all owned by this relation
      if (prop.polymorphic) {
        prop.ownColumns = prop.fieldNames;
        continue;
      }

      if (prop.joinColumns.length > 1) {
        prop.ownColumns = prop.joinColumns.filter(col => {
          return !meta.props.find(p => p.name !== prop.name && p.fieldNames?.includes(col));
        });
      }

      if (!prop.ownColumns || prop.ownColumns.length === 0) {
        prop.ownColumns = prop.joinColumns;
      }

      if (prop.joinColumns.length !== prop.referencedColumnNames.length) {
        throw MetadataError.fromWrongForeignKey(meta, prop, 'referencedColumnNames');
      }

      // the FK can reference other columns than the target PK, e.g. the PK plus a column of a composite unique key
      const referencedProps = prop.referencedColumnNames.map(col =>
        prop.targetMeta!.props.find(p => p.fieldNames?.includes(col)),
      );

      if (prop.joinColumns.length !== prop.columnTypes.length) {
        prop.columnTypes = prop.joinColumns.flatMap((field, idx) => {
          const referenced = referencedProps[idx];

          // the PK columns are already typed by `initColumnType()` (e.g. without autoincrement)
          if (referenced && !referenced.primary) {
            return [referenced.columnTypes[referenced.fieldNames.indexOf(prop.referencedColumnNames[idx])]];
          }

          const matched = meta.props.find(p => p.fieldNames?.includes(field));

          /* v8 ignore next */
          if (!matched) {
            throw MetadataError.fromWrongForeignKey(meta, prop, 'columnTypes');
          }

          return matched.columnTypes;
        });
      }

      // when the relation owns all the FK columns, the extra ones are filled from the target entity on write
      if (
        !prop.mapToPk &&
        !prop.embedded &&
        prop.ownColumns.length === prop.joinColumns.length &&
        referencedProps.every((p): p is EntityProperty => p != null) &&
        referencedProps.some(p => !p.primary)
      ) {
        prop.referencedProps = referencedProps;
      }
    }
  }

  private initFieldName(prop: EntityProperty, object = false): void {
    if (prop.fieldNames && prop.fieldNames.length > 0) {
      return;
    }

    if (prop.kind === ReferenceKind.SCALAR || prop.kind === ReferenceKind.EMBEDDED) {
      prop.fieldNames = [this.#namingStrategy.propertyToColumnName(prop.name, object)];
    } else if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) && prop.polymorphic) {
      if (prop.targetMeta) {
        // same layout as `initManyToOneFields` builds later: `[discriminatorColumn, ...fkIdColumns]`
        const pkFields = prop.targetMeta.getPrimaryProps().flatMap(pk => {
          this.initFieldName(pk);
          return pk.fieldNames;
        });
        const idColumns = pkFields.map(fieldName =>
          this.#namingStrategy.joinKeyColumnName(prop.discriminator!, fieldName, pkFields.length > 1),
        );
        prop.fieldNames = [prop.discriminatorColumn!, ...idColumns];
      }
    } else if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
      prop.fieldNames = this.initManyToOneFieldName(prop, prop.name);
    } else if (prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner) {
      prop.fieldNames = this.initManyToManyFieldName(prop, prop.name);
    }
  }

  private initManyToOneFieldName(prop: EntityProperty, name: string): string[] {
    // STI property renaming runs before `initRelation` populates `targetMeta`
    const meta2 = prop.targetMeta ?? this.#metadata.getByClassName(prop.type);
    const ret: string[] = [];
    // with `targetKey` on a composite PK target, derive the FK field name from that property
    // instead of the PKs (simple PK targets keep the PK based naming for backwards compatibility)
    const referencedKeys = prop.targetKey && meta2.compositePK ? [prop.targetKey] : meta2.primaryKeys;

    for (const referencedKey of referencedKeys) {
      this.initFieldName(meta2.properties[referencedKey]);

      for (const fieldName of meta2.properties[referencedKey].fieldNames) {
        ret.push(this.#namingStrategy.joinKeyColumnName(name, fieldName, !prop.targetKey && meta2.compositePK));
      }
    }

    return ret;
  }

  private initManyToManyFieldName(prop: EntityProperty, name: string): string[] {
    const meta2 = prop.targetMeta!;
    return meta2.primaryKeys.map(() => this.#namingStrategy.propertyToColumnName(name));
  }

  /**
   * Walks up the TPT hierarchy to the entity whose M:N declaration this property inherits. A child redeclaring
   * the property with a different target, pivot table, join columns or fixed order keeps its own pivot table.
   */
  private getPivotDeclaringMeta(meta: EntityMetadata, prop: EntityProperty): EntityMetadata {
    const keys = [
      'type',
      'pivotTable',
      'pivotEntity',
      'joinColumns',
      'inverseJoinColumns',
      'fixedOrder',
      'fixedOrderColumn',
    ] as const;

    // Rails-style polymorphic owners already share an explicit pivot table, each under its own discriminator value
    if (prop.polymorphic && !QueryHelper.isUnionTargetPolymorphic(prop)) {
      return meta;
    }

    while (meta.tptParent) {
      const parentProp = meta.tptParent.properties[prop.name];

      if (parentProp?.kind !== ReferenceKind.MANY_TO_MANY) {
        break;
      }

      // resolve the parent first so explicit options are compared against its final mapping regardless of discovery order
      this.initManyToManyFields(meta.tptParent, parentProp);

      if (keys.some(key => prop[key] != null && !Utils.equals(prop[key], parentProp[key]))) {
        break;
      }

      meta = meta.tptParent;
    }

    return meta;
  }

  private initManyToManyFields(meta: EntityMetadata, prop: EntityProperty): void {
    const meta2 = prop.targetMeta!;
    // inverse sides derive their mapping from the owner via `mappedBy`
    const declaringMeta = prop.mappedBy ? meta : this.getPivotDeclaringMeta(meta, prop);

    if (declaringMeta !== meta) {
      const prop2 = declaringMeta.properties[prop.name];
      prop.pivotTable = prop2.pivotTable;
      prop.pivotEntity = prop2.pivotEntity;
      prop.fixedOrder = prop2.fixedOrder;
      prop.fixedOrderColumn = prop2.fixedOrderColumn;
      prop.joinColumns = prop2.joinColumns;
      prop.inverseJoinColumns = prop2.inverseJoinColumns;
      prop.referencedColumnNames = prop2.referencedColumnNames;
      return;
    }

    Utils.defaultValue(prop, 'fixedOrder', !!prop.fixedOrderColumn);

    const pivotMeta = this.#metadata.find(prop.pivotEntity);
    const props = Object.values(pivotMeta?.properties ?? {});
    const pks = props.filter(p => p.primary);
    const fks = props.filter(p => p.kind === ReferenceKind.MANY_TO_ONE);

    if (pivotMeta) {
      pivotMeta.pivotTable = true;
      prop.pivotTable = pivotMeta.tableName;

      if (pks.length === 1) {
        prop.fixedOrder = true;
        prop.fixedOrderColumn = pks[0].name;
      }
    }

    if (pivotMeta && (pks.length === 2 || fks.length >= 2)) {
      const owner = prop.mappedBy ? meta2.properties[prop.mappedBy] : prop;
      const [first, second] = this.ensureCorrectFKOrderInPivotEntity(pivotMeta, owner);
      prop.joinColumns ??= first!.fieldNames;
      prop.inverseJoinColumns ??= second!.fieldNames;
    }

    if (!prop.pivotTable && prop.owner && this.#platform.usesPivotTable()) {
      prop.pivotTable = this.#namingStrategy.joinTableName(meta.className, meta2.tableName, prop.name, meta.tableName);
    }

    if (prop.mappedBy) {
      const prop2 = meta2.properties[prop.mappedBy];
      this.initManyToManyFields(meta2, prop2);
      prop.pivotTable = prop2.pivotTable;
      prop.pivotEntity = prop2.pivotEntity;
      prop.fixedOrder = prop2.fixedOrder;
      prop.fixedOrderColumn = prop2.fixedOrderColumn;
      prop.joinColumns = prop2.inverseJoinColumns;
      prop.inverseJoinColumns = prop2.joinColumns;
      prop.polymorphic = prop2.polymorphic;
      prop.discriminator = prop2.discriminator;
      prop.discriminatorColumn = prop2.discriminatorColumn;
      // For a union-target pivot each inverse side sits on one specific target class, so its
      // discriminator value is that class's tableName. For Rails-style, prop2 has a single fixed value.
      prop.discriminatorValue = QueryHelper.isUnionTargetPolymorphic(prop2) ? meta.tableName : prop2.discriminatorValue;
    }

    prop.referencedColumnNames ??= Utils.flatten(
      meta.primaryKeys.map(primaryKey => meta.properties[primaryKey].fieldNames),
    );

    // Union-target polymorphic M:N: owner side is fixed (real FK), target side uses discriminator-derived names.
    const isUnionTargetMN = QueryHelper.isUnionTargetPolymorphic(prop);
    // both sides of a TPT hierarchy would collide on the root name, so name them after the entities themselves
    const sameTPTRoot = meta.inheritanceType === 'tpt' && meta.root.class === meta2.root.class;
    const ownerName = sameTPTRoot ? meta.className : meta.root.className;
    const targetName = sameTPTRoot ? meta2.className : meta2.root.className;

    if (prop.polymorphic && prop.discriminator && !isUnionTargetMN) {
      // Rails-style: owner side is polymorphic, uses discriminator base name (e.g. taggable_id instead of post_id)
      prop.joinColumns ??= prop.referencedColumnNames.map(referencedColumnName =>
        this.#namingStrategy.joinKeyColumnName(
          prop.discriminator!,
          referencedColumnName,
          prop.referencedColumnNames.length > 1,
        ),
      );
    } else {
      prop.joinColumns ??= prop.referencedColumnNames.map(referencedColumnName =>
        this.#namingStrategy.joinKeyColumnName(ownerName, referencedColumnName, meta.compositePK),
      );
    }

    if (isUnionTargetMN) {
      // Target side uses discriminator base name (e.g. attachable_id — shared across Image/Video)
      const targetPkCols = Utils.flatten(meta2.primaryKeys.map(pk => meta2.properties[pk].fieldNames));
      prop.inverseJoinColumns ??= targetPkCols.map(fieldName =>
        this.#namingStrategy.joinKeyColumnName(prop.discriminator!, fieldName, targetPkCols.length > 1),
      );
    } else {
      prop.inverseJoinColumns ??= this.initManyToOneFieldName(prop, targetName);
    }
  }

  private isExplicitTableName(meta: EntityMetadata): boolean {
    return meta.tableName !== this.#namingStrategy.classToTableName(meta.className);
  }

  private initManyToOneFields(prop: EntityProperty): void {
    if (prop.polymorphic && prop.polymorphTargets) {
      const fieldNames1 = prop.targetMeta!.getPrimaryProps().flatMap(pk => pk.fieldNames);
      const idColumns = fieldNames1.map(fieldName =>
        this.#namingStrategy.joinKeyColumnName(prop.discriminator!, fieldName, fieldNames1.length > 1),
      );
      prop.fieldNames ??= [prop.discriminatorColumn!, ...idColumns];
      prop.joinColumns ??= prop.fieldNames.slice(1);
      prop.referencedColumnNames ??= fieldNames1;
      prop.referencedTableName ??= prop.targetMeta!.tableName;
      return;
    }

    const meta2 = prop.targetMeta!;
    let fieldNames: string[];

    // If targetKey is specified, use that property's field names instead of PKs
    if (prop.targetKey) {
      const targetProp = meta2.properties[prop.targetKey];
      fieldNames = targetProp.fieldNames;
    } else {
      fieldNames = Utils.flatten(meta2.primaryKeys.map(primaryKey => meta2.properties[primaryKey].fieldNames));
    }

    Utils.defaultValue(prop, 'referencedTableName', meta2.tableName);

    if (!prop.joinColumns) {
      // must match the real FK columns, which ignore `targetKey` naming for simple PK targets
      prop.joinColumns = prop.targetKey
        ? prop.fieldNames
        : fieldNames.map(fieldName =>
            this.#namingStrategy.joinKeyColumnName(prop.name, fieldName, fieldNames.length > 1),
          );
    }

    if (!prop.referencedColumnNames) {
      prop.referencedColumnNames = fieldNames;
    }

    // Relations to composite PK targets need cascade update by default,
    // since composite PKs are more likely to have mutable components
    if (meta2.compositePK) {
      prop.updateRule ??= 'cascade';
    }

    // Nullable relations default to 'set null' on delete - when the referenced
    // entity is deleted, set the FK to null rather than failing
    if (prop.nullable) {
      prop.deleteRule ??= 'set null';
    }
  }

  private initOneToManyFields(prop: EntityProperty): void {
    const meta2 = prop.targetMeta!;

    if (!prop.joinColumns) {
      prop.joinColumns = [this.#namingStrategy.joinColumnName(prop.name)];
    }

    if (!prop.referencedColumnNames) {
      meta2.getPrimaryProps().forEach(pk => this.applyNamingStrategy(meta2, pk));
      prop.referencedColumnNames = Utils.flatten(meta2.getPrimaryProps().map(pk => pk.fieldNames));
    }
  }

  private processEntity(meta: EntityMetadata): EntityMetadata[] {
    const pks = Object.values(meta.properties).filter(prop => prop.primary);
    meta.primaryKeys = pks.map(prop => prop.name);
    meta.compositePK = pks.length > 1;

    // FK used as PK, we need to cascade - applies to both single FK-as-PK
    // and composite PKs where all PKs are FKs (e.g., pivot-like entities)
    const fkPks = pks.filter(pk => pk.kind !== ReferenceKind.SCALAR);
    if (fkPks.length > 0 && fkPks.length === pks.length) {
      for (const pk of fkPks) {
        pk.deleteRule ??= 'cascade';
        pk.updateRule ??= 'cascade';
      }
    }

    meta.forceConstructor ??= this.shouldForceConstructorUsage(meta);
    // Fail fast when the platform rejects the metadata, so users see the platform-specific
    // error (e.g. "SqlitePlatform does not support partitioned tables") instead of a
    // downstream core validator message that assumes partitioning is supported.
    if (meta.partitionBy && !this.#platform.supportsPartitionedTables()) {
      this.#platform.validateMetadata(meta);
    }
    this.#validator.validateEntityDefinition(this.#metadata, meta.class, this.#config.get('discovery'));

    for (const prop of Object.values(meta.properties)) {
      this.initNullability(prop);
      this.applyNamingStrategy(meta, prop);
      this.initDefaultValue(prop);
      this.inferTypeFromDefault(prop);
      this.initVersionProperty(meta, prop);
      this.initCustomType(meta, prop);
      this.initColumnType(prop);
      this.initRelation(prop);
    }

    this.initOwnColumns(meta);
    meta.simplePK =
      pks.length === 1 && pks[0].kind === ReferenceKind.SCALAR && !pks[0].customType && pks[0].runtimeType !== 'Date';
    meta.serializedPrimaryKey ??= meta.props.find(prop => prop.serializedPrimaryKey)?.name;

    if (meta.serializedPrimaryKey && meta.serializedPrimaryKey !== meta.primaryKeys[0]) {
      meta.properties[meta.serializedPrimaryKey].persist ??= false;
    }

    if (this.#platform.usesPivotTable()) {
      return Object.values(meta.properties)
        .filter(prop => prop.kind === ReferenceKind.MANY_TO_MANY && prop.owner && prop.pivotTable)
        .map(prop => {
          // an inherited M:N lives in the pivot table of the declaring TPT entity, whose table the pivot FK references
          const declaringMeta = this.getPivotDeclaringMeta(meta, prop);
          const ownerProp = declaringMeta.properties[prop.name];
          const pivotMeta = this.definePivotTableEntity(declaringMeta, ownerProp);
          prop.pivotEntity = pivotMeta.class;
          prop.inversedBy ??= ownerProp.inversedBy;
          prop.fixedOrderColumn = ownerProp.fixedOrderColumn;

          if (prop.inversedBy) {
            prop.targetMeta!.properties[prop.inversedBy].pivotEntity = pivotMeta.class;
            const targetRoot = prop.targetMeta!.root;

            if (targetRoot !== prop.targetMeta && targetRoot.properties[prop.inversedBy]) {
              targetRoot.properties[prop.inversedBy].pivotEntity = pivotMeta.class;
            }
          }

          // Propagate pivotEntity to ALL inverse collections using mappedBy pointing at this
          // owner prop. Covers three cases:
          //   - regular inverse (Tag.posts mappedBy Post.tags) — handled by inversedBy above
          //   - union-target inverse (Image.posts mappedBy Post.attachments) — on each polymorph target
          //   - merged inverse (Tag.owners mappedBy [Post,Video].tags) — union collection on the target
          // inherited inverse copies on TPT descendants of the target need the pivot as well
          const withTPTDescendants = (m: EntityMetadata): EntityMetadata[] => [
            m,
            ...(m.tptChildren ?? []).flatMap(withTPTDescendants),
          ];
          const targets = QueryHelper.isUnionTargetPolymorphic(prop) ? prop.polymorphTargets! : [prop.targetMeta!];
          const inverseCandidates = targets.flatMap(withTPTDescendants);

          for (const targetMeta of inverseCandidates) {
            for (const inverseProp of Object.values(targetMeta.properties)) {
              if (
                inverseProp.kind === ReferenceKind.MANY_TO_MANY &&
                inverseProp.mappedBy === prop.name &&
                !inverseProp.pivotEntity &&
                // a descendant can declare its own inverse of another owner's same-named M:N
                targets.some(target => target.properties[inverseProp.name]?.mappedBy === prop.name) &&
                // the target itself can carry an inherited inverse of a parent M:N it redeclares
                (inverseProp.targetMeta?.properties[prop.name]?.pivotTable ?? prop.pivotTable) === prop.pivotTable
              ) {
                inverseProp.pivotEntity = pivotMeta.class;
                inverseProp.pivotTable = pivotMeta.tableName;
              }
            }
          }

          return pivotMeta;
        });
    }

    return [];
  }

  /**
   * Groups the relations of all entities by target class name in one pass, so `findReferencingProperties()`
   * does not go over the relations of every entity for each entity. Lists keep the order of `metadata` and `relations`.
   */
  private indexReferencingProperties(metadata: EntityMetadata[]): ReferencingPropertiesIndex {
    const index: ReferencingPropertiesIndex = { byType: new Map(), withTargetKey: new Map() };
    const add = <T>(map: Map<string, T[]>, key: string, value: T) => {
      const list = map.get(key);

      if (list) {
        list.push(value);
      } else {
        map.set(key, [value]);
      }
    };

    for (const meta2 of metadata) {
      for (const prop2 of meta2.relations) {
        if (prop2.kind !== ReferenceKind.SCALAR) {
          add(index.byType, prop2.type, [meta2, prop2]);
        }

        if (prop2.targetKey) {
          const targets = new Set([prop2.type, ...(prop2.polymorphTargets?.map(t => t.className) ?? [])]);

          for (const target of targets) {
            add(index.withTargetKey, target, prop2);
          }
        }
      }
    }

    return index;
  }

  private findReferencingProperties(meta: EntityMetadata, index: ReferencingPropertiesIndex) {
    // relations typed to an ancestor in the same hierarchy (e.g. the STI root) can hold this entity too
    let target: EntityMetadata | undefined = meta;

    while (target?.root === meta.root) {
      for (const [meta2, prop2] of index.byType.get(target.className) ?? []) {
        meta.referencingProperties.push({ meta: meta2, prop: prop2 });
      }

      target = target.extends && this.#metadata.find(target.extends);
    }

    for (const prop2 of index.withTargetKey.get(meta.className) ?? []) {
      const targetKey = prop2.targetKey!;

      if (
        !(meta.primaryKeys.length === 1 && meta.primaryKeys[0] === targetKey) &&
        !meta.root.targetKeys?.includes(targetKey)
      ) {
        (meta.root.targetKeys ??= []).push(targetKey);
      }
    }
  }

  private initFactoryField<T>(meta: EntityMetadata<T>, prop: EntityProperty<T>): void {
    (['mappedBy', 'inversedBy', 'pivotEntity'] as const).forEach(type => {
      const value = prop[type] as unknown;

      if (value instanceof Function) {
        const meta2 = prop.targetMeta ?? this.#metadata.get(prop.target);
        prop[type] = value(meta2.properties)?.name;

        if (type === 'pivotEntity' && value) {
          prop[type] = value(meta2.properties);
        }

        if (prop[type] == null) {
          throw MetadataError.fromWrongReference(meta, prop, type as 'mappedBy' | 'inversedBy');
        }
      }
    });
  }

  private ensureCorrectFKOrderInPivotEntity(
    meta: EntityMetadata,
    owner: EntityProperty,
  ): [] | [EntityProperty, EntityProperty] {
    const pks = Object.values(meta.properties).filter(p => p.primary);
    const fks = Object.values(meta.properties).filter(p => p.kind === ReferenceKind.MANY_TO_ONE);
    let first, second;

    if (pks.length === 2) {
      [first, second] = pks;
    } else if (fks.length >= 2) {
      [first, second] = fks;
    } else {
      /* v8 ignore next */
      return [];
    }

    // wrong FK order, first FK needs to point to the owning side
    // (note that we can detect this only if the FKs target different types)
    if (owner.type === first.type && first.type !== second.type) {
      delete meta.properties[first.name];
      meta.removeProperty(first.name, false);
      meta.addProperty(first);
      [first, second] = [second, first];
    }

    return [first, second];
  }

  private definePivotTableEntity(meta: EntityMetadata, prop: EntityProperty): EntityMetadata {
    const pivotMeta = prop.pivotEntity
      ? this.#metadata.find(prop.pivotEntity)
      : this.#metadata.getByClassName(prop.pivotTable, false);

    // ensure inverse side exists so we can join it when populating via pivot tables
    if (!prop.inversedBy && prop.targetMeta) {
      const inverseName = `${meta.className}_${prop.name}__inverse`;
      prop.inversedBy = inverseName;
      const inverseProp = {
        name: inverseName,
        kind: ReferenceKind.MANY_TO_MANY,
        type: meta.className,
        target: meta.class,
        targetMeta: meta,
        mappedBy: prop.name,
        pivotEntity: prop.pivotEntity,
        pivotTable: prop.pivotTable,
        persist: false,
        hydrate: false,
      } as unknown as EntityProperty;
      this.applyNamingStrategy(prop.targetMeta, inverseProp);
      this.initCustomType(prop.targetMeta, inverseProp);
      prop.targetMeta.properties[inverseName] = inverseProp;
    }

    if (pivotMeta) {
      prop.pivotEntity = pivotMeta.class;
      this.ensureCorrectFKOrderInPivotEntity(pivotMeta, prop);

      if (prop.polymorphic && prop.discriminatorValue) {
        pivotMeta.polymorphicDiscriminatorMap ??= {};
        pivotMeta.polymorphicDiscriminatorMap[prop.discriminatorValue] = meta.class;

        // For composite PK entities sharing a polymorphic pivot table,
        // we need to add columns for each entity type's PKs
        this.addPolymorphicPivotColumns(pivotMeta, meta, prop);

        // Add virtual M:1 relation for this polymorphic owner (for join loading)
        const ownerRelationName = `${prop.discriminator}_${meta.tableName}`;
        if (!pivotMeta.properties[ownerRelationName]) {
          pivotMeta.properties[ownerRelationName] = this.definePolymorphicOwnerRelation(prop, ownerRelationName, meta);
        }
      }

      return pivotMeta;
    }

    let tableName = prop.pivotTable;
    let schemaName: string | undefined;

    if (prop.pivotTable.includes('.')) {
      [schemaName, tableName] = prop.pivotTable.split('.');
    }

    schemaName ??= meta.schema;
    const targetMeta = prop.targetMeta!;
    const targetType = targetMeta.className;
    const pivotMeta2 = new EntityMetadata({
      name: prop.pivotTable,
      className: prop.pivotTable,
      collection: tableName,
      schema: schemaName,
      pivotTable: true,
    });
    prop.pivotEntity = pivotMeta2.class;

    if (prop.fixedOrder) {
      const primaryProp = this.defineFixedOrderProperty(prop, targetMeta);
      pivotMeta2.properties[primaryProp.name] = primaryProp;
    } else {
      pivotMeta2.compositePK = true;
    }

    // STI entities share one table, so any m:n within the hierarchy is self-referencing, named after the root
    const stiRoot = meta.root.inheritanceType === 'sti' ? meta.root : undefined;
    const baseMeta = stiRoot ?? meta;

    // handle self-referenced m:n with same default field names
    if (
      (meta.className === targetType || stiRoot === targetMeta.root) &&
      prop.joinColumns.every((joinColumn, idx) => joinColumn === prop.inverseJoinColumns[idx])
    ) {
      // use tableName only when explicitly provided by user, otherwise use className for backwards compatibility
      const baseName = this.isExplicitTableName(baseMeta) ? baseMeta.tableName : baseMeta.className;
      prop.joinColumns = prop.referencedColumnNames.map(name =>
        this.#namingStrategy.joinKeyColumnName(baseName + '_1', name, meta.compositePK),
      );
      prop.inverseJoinColumns = prop.referencedColumnNames.map(name =>
        this.#namingStrategy.joinKeyColumnName(baseName + '_2', name, meta.compositePK),
      );

      if (prop.inversedBy) {
        const prop2 = targetMeta.properties[prop.inversedBy];
        prop2.inverseJoinColumns = prop.joinColumns;
        prop2.joinColumns = prop.inverseJoinColumns;
      }

      // propagate updated joinColumns to all entities that inherit this property or its inverse (STI, or TPT sharing the pivot)
      const inherits = (m: EntityMetadata) =>
        m.root === baseMeta || (m.inheritanceType === 'tpt' && m.root === meta.root);

      // includes `meta` itself: an STI root carries the inverse copy of an M:N declared on a child
      for (const childMeta of this.#discovered.filter(inherits)) {
        const childProp = childMeta.properties[prop.name];
        // a TPT subclass redeclaring its own pivot table keeps its own columns
        const sharesPivot = childMeta.inheritanceType !== 'tpt' || childProp?.pivotTable === prop.pivotTable;

        if (childProp && sharesPivot) {
          childProp.joinColumns = prop.joinColumns;
          childProp.inverseJoinColumns = prop.inverseJoinColumns;
        }

        const childProp2 = prop.inversedBy ? childMeta.properties[prop.inversedBy] : undefined;

        // the inherited inverse can stay on this pivot even when the child redeclares the owner side
        if (childProp2 && (childMeta.inheritanceType !== 'tpt' || childProp2.pivotTable === prop.pivotTable)) {
          childProp2.inverseJoinColumns = prop.joinColumns;
          childProp2.joinColumns = prop.inverseJoinColumns;
        }
      }
    }

    // Union-target polymorphic M:N: discriminator + target FK share the pivot across multiple target types
    if (prop.discriminatorColumn && QueryHelper.isUnionTargetPolymorphic(prop)) {
      this.defineUnionTargetPolymorphicPivotProperties(pivotMeta2, meta, prop);
    } else if (prop.polymorphic && prop.discriminatorColumn) {
      // Rails-style polymorphic M:N: multiple owners share the pivot, single target type
      this.definePolymorphicPivotProperties(pivotMeta2, meta, prop, targetMeta);
    } else {
      pivotMeta2.properties[meta.name + '_owner'] = this.definePivotProperty(
        prop,
        meta.name + '_owner',
        meta.class,
        targetType + '_inverse',
        true,
        meta.className === targetType,
      );
      pivotMeta2.properties[targetType + '_inverse'] = this.definePivotProperty(
        prop,
        targetType + '_inverse',
        targetMeta.class,
        meta.name + '_owner',
        false,
        meta.className === targetType,
      );
    }

    return this.#metadata.set(pivotMeta2.class, EntitySchema.fromMetadata(pivotMeta2).init().meta);
  }

  /**
   * Create a scalar property for a pivot table column.
   */
  private createPivotScalarProperty(
    name: string,
    columnTypes: string[],
    fieldNames: string[] = [name],
    options: { primary?: boolean; nullable?: boolean; persist?: boolean; type?: string } = {},
  ): EntityProperty {
    return {
      name,
      fieldNames,
      columnTypes,
      type: options.type ?? 'number',
      kind: ReferenceKind.SCALAR,
      primary: options.primary ?? false,
      nullable: options.nullable ?? true,
      ...(options.persist !== undefined && { persist: options.persist }),
    } as EntityProperty;
  }

  /**
   * Get column types for an entity's primary keys, initializing them if needed.
   */
  private getPrimaryKeyColumnTypes(meta: EntityMetadata): string[] {
    const columnTypes: string[] = [];
    for (const pk of meta.primaryKeys) {
      const pkProp = meta.properties[pk];
      this.initCustomType(meta, pkProp);
      this.initColumnType(pkProp);
      columnTypes.push(...pkProp.columnTypes);
    }
    return columnTypes;
  }

  /**
   * Add missing FK columns for a polymorphic entity to an existing pivot table.
   */
  private addPolymorphicPivotColumns(pivotMeta: EntityMetadata, meta: EntityMetadata, prop: EntityProperty): void {
    const existingFieldNames = new Set(Object.values(pivotMeta.properties).flatMap(p => p.fieldNames ?? []));
    const columnTypes = this.getPrimaryKeyColumnTypes(meta);

    for (let i = 0; i < prop.joinColumns.length; i++) {
      const joinColumn = prop.joinColumns[i];
      if (!existingFieldNames.has(joinColumn)) {
        pivotMeta.properties[joinColumn] = this.createPivotScalarProperty(joinColumn, [columnTypes[i]]);
      }
    }
  }

  /**
   * Define properties for a polymorphic pivot table.
   */
  private definePolymorphicPivotProperties(
    pivotMeta: EntityMetadata,
    meta: EntityMetadata,
    prop: EntityProperty,
    targetMeta: EntityMetadata,
  ): void {
    const discriminatorColumn = prop.discriminatorColumn!;
    const isCompositePK = meta.compositePK;

    // For composite PK polymorphic M:N, we need fixedOrder (auto-increment PK)
    if (isCompositePK && !prop.fixedOrder) {
      prop.fixedOrder = true;
      const primaryProp = this.defineFixedOrderProperty(prop, targetMeta);
      pivotMeta.properties[primaryProp.name] = primaryProp;
      pivotMeta.compositePK = false;
    }

    const discriminatorProp = this.createPivotScalarProperty(
      discriminatorColumn,
      [this.#platform.getVarcharTypeDeclarationSQL(prop)],
      [discriminatorColumn],
      { type: 'string', primary: !prop.fixedOrder, nullable: false },
    );
    this.initFieldName(discriminatorProp);
    pivotMeta.properties[discriminatorColumn] = discriminatorProp;

    const columnTypes = this.getPrimaryKeyColumnTypes(meta);

    if (isCompositePK) {
      // Create separate properties for each PK column (nullable for other entity types)
      for (let i = 0; i < prop.joinColumns.length; i++) {
        pivotMeta.properties[prop.joinColumns[i]] = this.createPivotScalarProperty(prop.joinColumns[i], [
          columnTypes[i],
        ]);
      }
      // Virtual property combining all columns (for compatibility)
      pivotMeta.properties[prop.discriminator!] = this.createPivotScalarProperty(
        prop.discriminator!,
        columnTypes,
        [...prop.joinColumns],
        { type: meta.className, persist: false },
      );
    } else {
      pivotMeta.properties[prop.discriminator!] = this.createPivotScalarProperty(
        prop.discriminator!,
        columnTypes,
        [...prop.joinColumns],
        { type: meta.className, primary: !prop.fixedOrder, nullable: false },
      );
    }

    pivotMeta.properties[targetMeta.className + '_inverse'] = this.definePivotProperty(
      prop,
      targetMeta.className + '_inverse',
      targetMeta.class,
      prop.discriminator!,
      false,
      false,
    );

    // Create virtual M:1 relation to the polymorphic owner for single-query join loading
    const ownerRelationName = `${prop.discriminator}_${meta.tableName}`;
    pivotMeta.properties[ownerRelationName] = this.definePolymorphicOwnerRelation(prop, ownerRelationName, meta);

    pivotMeta.polymorphicDiscriminatorMap ??= {};
    pivotMeta.polymorphicDiscriminatorMap[prop.discriminatorValue!] = meta.class;
  }

  /**
   * Mirror of definePolymorphicPivotProperties for union-target M:N
   * (e.g. Post.attachments -> Image | Video via shared pivot with a target-side discriminator).
   *
   * Pivot shape:
   *   (owner_fk..., discriminator_column, target_fk...)
   *   - owner side is a normal M:1 to the single owner entity
   *   - target side is a discriminator column + per-target-type virtual M:1 relations
   */
  private defineUnionTargetPolymorphicPivotProperties(
    pivotMeta: EntityMetadata,
    meta: EntityMetadata,
    prop: EntityProperty,
  ): void {
    const discriminatorColumn = prop.discriminatorColumn!;
    const targets = prop.polymorphTargets!;

    pivotMeta.properties[meta.name + '_owner'] = this.definePivotProperty(
      prop,
      meta.name + '_owner',
      meta.class,
      prop.discriminator!,
      true,
      false,
    );

    const discriminatorProp = this.createPivotScalarProperty(
      discriminatorColumn,
      [this.#platform.getVarcharTypeDeclarationSQL(prop)],
      [discriminatorColumn],
      { type: 'string', primary: !prop.fixedOrder, nullable: false },
    );
    this.initFieldName(discriminatorProp);
    pivotMeta.properties[discriminatorColumn] = discriminatorProp;

    const firstTargetColumnTypes = this.getPrimaryKeyColumnTypes(targets[0]);
    pivotMeta.properties[prop.discriminator!] = this.createPivotScalarProperty(
      prop.discriminator!,
      firstTargetColumnTypes,
      [...prop.inverseJoinColumns],
      { type: targets[0].className, primary: !prop.fixedOrder, nullable: false },
    );

    pivotMeta.polymorphicDiscriminatorMap ??= {};

    for (const targetMeta of targets) {
      const relationName = `${prop.discriminator}_${targetMeta.tableName}`;
      const relation = this.definePolymorphicOwnerRelation(prop, relationName, targetMeta);
      relation.joinColumns = relation.fieldNames = relation.ownColumns = [...prop.inverseJoinColumns];
      pivotMeta.properties[relationName] = relation;
      pivotMeta.polymorphicDiscriminatorMap[targetMeta.tableName] = targetMeta.class;
    }
  }

  /**
   * Create a virtual M:1 relation from pivot to a polymorphic owner entity.
   * This enables single-query join loading for inverse-side polymorphic M:N.
   */
  private definePolymorphicOwnerRelation(
    prop: EntityProperty,
    name: string,
    targetMeta: EntityMetadata,
  ): EntityProperty {
    const ret = {
      name,
      type: targetMeta.className,
      target: targetMeta.class,
      kind: ReferenceKind.MANY_TO_ONE,
      nullable: true,
      owner: true,
      primary: false,
      createForeignKeyConstraint: false,
      persist: false,
      index: false,
    } as unknown as EntityProperty;

    ret.targetMeta = targetMeta;
    ret.fieldNames = ret.joinColumns = ret.ownColumns = [...prop.joinColumns];
    ret.referencedColumnNames = [];
    ret.inverseJoinColumns = [];

    for (const primaryKey of targetMeta.primaryKeys) {
      const pkProp = targetMeta.properties[primaryKey];
      ret.referencedColumnNames.push(...pkProp.fieldNames);
      ret.inverseJoinColumns.push(...pkProp.fieldNames);
      ret.length = pkProp.length;
      ret.precision = pkProp.precision;
      ret.scale = pkProp.scale;
    }

    const schema = targetMeta.schema ?? this.#config.get('schema') ?? this.#platform.getDefaultSchemaName();
    ret.referencedTableName = schema && schema !== '*' ? schema + '.' + targetMeta.tableName : targetMeta.tableName;

    this.initColumnType(ret);
    this.initRelation(ret);

    return ret;
  }

  private defineFixedOrderProperty(prop: EntityProperty, targetMeta: EntityMetadata): EntityProperty {
    const pk = prop.fixedOrderColumn || this.#namingStrategy.referenceColumnName();
    const primaryProp = {
      name: pk,
      type: 'number',
      runtimeType: 'number',
      kind: ReferenceKind.SCALAR,
      primary: true,
      autoincrement: true,
      unsigned: this.#platform.supportsUnsigned(),
    } as EntityProperty;
    this.initFieldName(primaryProp);
    this.initColumnType(primaryProp);
    prop.fixedOrderColumn = pk;

    if (prop.inversedBy) {
      const prop2 = targetMeta.properties[prop.inversedBy];
      prop2.fixedOrder = true;
      prop2.fixedOrderColumn = pk;
    }

    return primaryProp;
  }

  private definePivotProperty(
    prop: EntityProperty,
    name: string,
    type: EntityClass,
    inverse: string,
    owner: boolean,
    selfReferencing: boolean,
  ): EntityProperty {
    let index = prop.index ?? this.#platform.indexForeignKeys();

    if (owner && prop.index) {
      // owner join columns are the leading prefix of the composite PK, so an explicit `index` only applies to them with `fixedOrder`; a custom index name always belongs to the inverse side
      index = prop.fixedOrder ? true : this.#platform.indexForeignKeys();
    }

    const ret = {
      name,
      type: Utils.className(type),
      target: type,
      kind: ReferenceKind.MANY_TO_ONE,
      cascade: [Cascade.ALL],
      fixedOrder: prop.fixedOrder,
      fixedOrderColumn: prop.fixedOrderColumn,
      index,
      primary: !prop.fixedOrder,
      autoincrement: false,
      updateRule: prop.updateRule,
      deleteRule: prop.deleteRule,
      createForeignKeyConstraint: prop.createForeignKeyConstraint,
    } as EntityProperty;

    const defaultRule = selfReferencing && !this.#platform.supportsMultipleCascadePaths() ? 'no action' : 'cascade';
    ret.updateRule ??= defaultRule;
    ret.deleteRule ??= defaultRule;

    const meta = this.#metadata.get(type);
    ret.targetMeta = meta;
    ret.joinColumns = [];
    ret.inverseJoinColumns = [];
    const schema = meta.schema ?? this.#config.get('schema') ?? this.#platform.getDefaultSchemaName();
    ret.referencedTableName = schema && schema !== '*' ? schema + '.' + meta.tableName : meta.tableName;

    if (owner) {
      ret.owner = true;
      ret.inversedBy = inverse;
      ret.referencedColumnNames = prop.referencedColumnNames;
      ret.fieldNames = ret.joinColumns = prop.joinColumns;
      ret.inverseJoinColumns = prop.referencedColumnNames;
      meta.primaryKeys.forEach(primaryKey => {
        const prop2 = meta.properties[primaryKey];
        ret.length = prop2.length;
        ret.precision = prop2.precision;
        ret.scale = prop2.scale;
      });
    } else {
      ret.owner = false;
      ret.mappedBy = inverse;
      ret.fieldNames = ret.joinColumns = prop.inverseJoinColumns;
      ret.referencedColumnNames = [];
      ret.inverseJoinColumns = [];
      meta.primaryKeys.forEach(primaryKey => {
        const prop2 = meta.properties[primaryKey];
        ret.referencedColumnNames.push(...prop2.fieldNames);
        ret.inverseJoinColumns.push(...prop2.fieldNames);
        ret.length = prop2.length;
        ret.precision = prop2.precision;
        ret.scale = prop2.scale;
      });
    }

    this.initColumnType(ret);
    this.initRelation(ret);

    return ret;
  }

  private autoWireBidirectionalProperties(meta: EntityMetadata): void {
    Object.values(meta.properties)
      .filter(prop => prop.kind !== ReferenceKind.SCALAR && !prop.owner && prop.mappedBy)
      .forEach(prop => {
        const meta2 = prop.targetMeta!;
        const prop2 = meta2.properties[prop.mappedBy];

        if (prop2 && !prop2.inversedBy) {
          prop2.inversedBy = prop.name;
        }
      });
  }

  private defineBaseEntityProperties(meta: EntityMetadata): number {
    const base = meta.extends && this.#metadata.get(meta.extends);

    if (!base || base === meta) {
      // make sure we do not fall into infinite loop
      return 0;
    }

    let order = this.defineBaseEntityProperties(base);
    const ownProps = Object.values(meta.properties);
    const old = ownProps.map(x => x.name);

    meta.properties = {};
    Object.values(base.properties).forEach(prop => {
      if (!prop.inherited) {
        meta.properties[prop.name] = prop;
      }
    });
    ownProps.forEach(prop => (meta.properties[prop.name] = prop));
    meta.filters = { ...base.filters, ...meta.filters };
    meta.forceUndefined ??= base.forceUndefined;

    if (!meta.discriminatorValue) {
      Object.values(base.properties)
        .filter(prop => !old.includes(prop.name))
        .forEach(prop => {
          meta.properties[prop.name] = { ...prop };
          meta.propertyOrder.set(prop.name, (order += 0.01));
        });
    }

    // TPT children have their own tables that don't contain the parent's columns,
    // so propagating parent indexes/uniques/checks/triggers would target missing columns.
    // deep equality, as the subclass items might be copies of the base class ones (e.g. with TC39 decorators)
    if (meta.inheritanceType !== 'tpt' || !meta.tptParent) {
      meta.indexes = Utils.unique([...base.indexes, ...meta.indexes], Utils.equals);
      meta.uniques = Utils.unique([...base.uniques, ...meta.uniques], Utils.equals);
      // the STI root also collects checks bound to properties of other subtypes
      const baseChecks = base.checks.filter(check => !check.property || meta.properties[check.property]);
      meta.checks = Utils.unique([...baseChecks, ...meta.checks], Utils.equals);
      meta.triggers = Utils.unique([...base.triggers, ...meta.triggers], Utils.equals);
    }

    // Policies pass down only from inlined abstract bases; STI children share the root table
    // and TPT children own their tables, so both declare policies directly on the root/child.
    if (base.abstract && base.inheritanceType !== 'sti' && (meta.inheritanceType !== 'tpt' || !meta.tptParent)) {
      meta.policies = Utils.unique([...base.policies, ...meta.policies]);
      meta.rowLevelSecurity ??= base.rowLevelSecurity;
    }
    const pks = Object.values(meta.properties)
      .filter(p => p.primary)
      .map(p => p.name);

    if (pks.length > 0 && meta.primaryKeys.length === 0) {
      meta.primaryKeys = pks;
    }

    Utils.keys(base.hooks).forEach(type => {
      meta.hooks[type] = Utils.unique([...base.hooks[type]!, ...(meta.hooks[type] || [])]);
    });

    if ((meta.constructorParams?.length ?? 0) === 0 && (base.constructorParams?.length ?? 0) > 0) {
      meta.constructorParams = [...base.constructorParams!];
    }

    return order;
  }

  private initPolyEmbeddables(
    embeddedProp: EntityProperty,
    discovered: EntityMetadata[],
    visited = new Set<EntityProperty>(),
  ): void {
    if (embeddedProp.kind !== ReferenceKind.EMBEDDED || visited.has(embeddedProp)) {
      return;
    }

    visited.add(embeddedProp);
    const types = embeddedProp.type.split(/ ?\| ?/);
    let embeddable = this.#discovered.find(m => m.name === embeddedProp.type);
    const polymorphs = this.#discovered.filter(m => types.includes(m.name!));

    // create virtual polymorphic entity
    if (!embeddable && polymorphs.length > 0) {
      const properties: Dictionary<EntityProperty> = {};
      let discriminatorColumn: string | undefined;

      const inlineProperties = (meta: EntityMetadata) => {
        Object.values(meta.properties).forEach(prop => {
          // defaults on db level would mess up with change tracking
          delete prop.default;

          if (properties[prop.name] && properties[prop.name].type !== prop.type) {
            const merged = properties[prop.name];
            const prevEntity = merged.entity;
            const nextEntity = prop.entity;

            // merge the `entity`/`target` references too, so the union type survives re-normalization (GH #7983)
            if (prevEntity && nextEntity) {
              merged.entity = (() =>
                Utils.unique([...Utils.asArray(prevEntity()), ...Utils.asArray(nextEntity())])) as never;
            }

            if (merged.target && prop.target) {
              merged.target = Utils.unique([...Utils.asArray(merged.target), ...Utils.asArray(prop.target)]) as never;
            }

            merged.type = `${merged.type} | ${prop.type}`;
            merged.runtimeType = 'any';
            merged.stiMerged = true;
            return merged;
          }

          // Deep copy to prevent mutating the original entity's property —
          // both from the merge path above (GH #6522/#6523) and from
          // downstream code that mutates nested arrays like fieldNames.
          return (properties[prop.name] = Utils.copy(prop));
        });
      };

      const processExtensions = (meta: EntityMetadata) => {
        const parent = this.#discovered.find(m => {
          return meta.extends && Utils.className(meta.extends) === m.className;
        });

        if (!parent) {
          return;
        }

        discriminatorColumn ??= parent.discriminatorColumn;
        inlineProperties(parent);
        processExtensions(parent);
      };

      polymorphs.forEach(meta => {
        inlineProperties(meta);
        processExtensions(meta);
      });
      const name = polymorphs
        .map(t => t.className)
        .sort()
        .join(' | ');
      embeddable = new EntityMetadata({
        name,
        className: name,
        embeddable: true,
        abstract: true,
        properties,
        polymorphs,
        discriminatorColumn,
      });
      embeddable.sync();
      discovered.push(embeddable);
      polymorphs.forEach(meta => (meta.root = embeddable!));
    }
  }

  private initPolymorphicRelation(meta: EntityMetadata, prop: EntityProperty, discovered: EntityMetadata[]): void {
    if (!prop.discriminator && !prop.discriminatorColumn && !prop.discriminatorMap && !Array.isArray(prop.target)) {
      return;
    }

    const isToOne = [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind);
    const isUnionTargetMN = prop.kind === ReferenceKind.MANY_TO_MANY && Array.isArray(prop.target);

    prop.polymorphic = true;
    prop.discriminator ??= prop.name;

    // explicit `fieldNames` use the `[discriminatorColumn, ...fkIdColumns]` layout
    if (isToOne && prop.fieldNames && prop.fieldNames.length > 1) {
      prop.discriminatorColumn ??= prop.fieldNames[0];

      // `EntitySchema` mirrors `fieldNames` into `joinColumns`, let `initManyToOneFields` derive them after embedded prefixing
      if (Utils.equals(prop.joinColumns, prop.fieldNames)) {
        delete (prop as Dictionary).joinColumns;
      }
    }

    prop.discriminatorColumn ??= this.#namingStrategy.discriminatorColumnName(prop.discriminator);
    prop.createForeignKeyConstraint = false;

    // a single field name can only be the FK column, e.g. mirrored from `joinColumn`
    if (isToOne && prop.fieldNames?.length === 1) {
      prop.fieldNames = [prop.discriminatorColumn, ...prop.fieldNames];
    }

    if (isToOne || isUnionTargetMN) {
      const types = prop.type.split(/ ?\| ?/);
      prop.polymorphTargets = discovered.filter(m => types.includes(m.className) && !m.embeddable);
      prop.targetMeta = prop.polymorphTargets[0];
      prop.referencedPKs = prop.targetMeta?.primaryKeys;

      if (isUnionTargetMN && prop.polymorphTargets.length < 2) {
        throw new MetadataError(
          `${meta.className}.${prop.name} union-target polymorphic M:N requires at least two target entity types; use a regular M:N relation for a single target.`,
        );
      }
    }

    if (prop.discriminatorMap) {
      const normalizedMap: Dictionary<EntityClass> = {};

      for (const [key, value] of Object.entries(prop.discriminatorMap as unknown as Dictionary<string>)) {
        const targetMeta = this.#metadata.getByClassName(value, false);

        if (!targetMeta) {
          throw MetadataError.fromUnknownEntity(value, `${meta.className}.${prop.name} discriminatorMap`);
        }

        normalizedMap[key] = targetMeta.class;

        if (targetMeta.class === meta.class) {
          prop.discriminatorValue = key;
        }
      }

      prop.discriminatorMap = normalizedMap;
    } else if (isToOne || isUnionTargetMN) {
      prop.discriminatorMap = {};
      const tableNameToTarget = new Map<string, EntityMetadata>();
      for (const target of prop.polymorphTargets!) {
        const existing = tableNameToTarget.get(target.tableName);
        if (existing) {
          throw MetadataError.incompatiblePolymorphicTargets(
            meta,
            prop,
            existing,
            target,
            `both use table '${target.tableName}'. Use separate properties instead of a single polymorphic relation.`,
          );
        }
        tableNameToTarget.set(target.tableName, target);
        prop.discriminatorMap[target.tableName] = target.class;
      }
    } else {
      prop.discriminatorValue ??= meta.tableName;

      if (!prop.discriminatorMap) {
        prop.discriminatorMap = { [prop.discriminatorValue]: meta.class };
      }
    }
  }

  private initEmbeddables(
    meta: EntityMetadata,
    embeddedProp: EntityProperty,
    visited = new Set<EntityProperty>(),
  ): void {
    if (embeddedProp.kind !== ReferenceKind.EMBEDDED || visited.has(embeddedProp)) {
      return;
    }

    visited.add(embeddedProp);
    // Prefer resolution via the class reference, the name can be ambiguous when a minifier
    // mangles two classes to the same name. Only named metadata counts, an auto-discovered
    // class without the `@Embeddable()` decorator should still fail as unknown below.
    const embeddable =
      this.#discovered.find(m => m.name && m.class === embeddedProp.target) ??
      this.#discovered.find(m => m.name === embeddedProp.type);

    if (!embeddable) {
      throw MetadataError.fromUnknownEntity(embeddedProp.type, `${meta.className}.${embeddedProp.name}`);
    }

    embeddedProp.embeddable = embeddable.class;
    embeddedProp.embeddedProps = {};
    let order = meta.propertyOrder.get(embeddedProp.name)!;
    const getRootProperty: (prop: EntityProperty) => EntityProperty = (prop: EntityProperty) =>
      prop.embedded ? getRootProperty(meta.properties[prop.embedded[0]]) : prop;
    const isParentObject: (prop: EntityProperty) => boolean = (prop: EntityProperty) => {
      if (prop.object || prop.array) {
        return true;
      }

      return prop.embedded ? isParentObject(meta.properties[prop.embedded[0]]) : false;
    };
    const isParentArray: (prop: EntityProperty) => boolean = (prop: EntityProperty) => {
      if (prop.array) {
        return true;
      }

      return prop.embedded ? isParentArray(meta.properties[prop.embedded[0]]) : false;
    };
    const rootProperty = getRootProperty(embeddedProp);
    const parentProperty = meta.properties[embeddedProp.embedded?.[0] ?? ''];
    const object = isParentObject(embeddedProp);
    const array = isParentArray(embeddedProp);
    this.initFieldName(embeddedProp, rootProperty !== embeddedProp && object);

    // the prefix of the parent cannot be a boolean; it already passed here
    const prefix = this.getPrefix(embeddedProp, parentProperty);
    const glue = object ? '~' : '_';

    const props = Object.values(embeddable.properties);

    // variants can declare a same-named property of a different kind, the virtual entity lacks it when the variants are shared with another union
    for (const prop of embeddable.polymorphs?.flatMap(m => Object.values(m.properties)) ?? []) {
      const same = props.find(p => p.name === prop.name && Utils.isSameKind(p, prop));

      if (!same && !prop.embedded) {
        props.push({ ...prop }); // a copy, the variant's metadata is shared with its other owners
      } else if (same && same.kind !== ReferenceKind.SCALAR && same.type !== prop.type) {
        // a column shared by relations to different targets cannot have a FK constraint
        same.createForeignKeyConstraint = false;
      }
    }

    for (const prop of props) {
      const sameName = props.filter(p => p.name === prop.name);
      // same-kind variants of a conflicting property share one owner property, as they share the column
      const first = sameName.find(p => Utils.isSameKind(p, prop))!;
      const conflict = first !== sameName[0];
      const name =
        (embeddedProp.embeddedPath?.join(glue) ?? embeddedProp.fieldNames[0] + glue) +
        prop.name +
        (conflict ? `_${props.indexOf(first)}` : '');

      meta.properties[name] = Utils.copy(prop);
      meta.properties[name].name = name;
      // STI column tracking between the variants does not apply to the owner's columns
      delete meta.properties[name].stiFieldNames;
      meta.properties[name].embedded = [embeddedProp.name, prop.name];

      // values nested in a JSON column are out of reach for conditions, indexes and `reencrypt()`
      if (prop.encrypted && prop.persist !== false && (object || array)) {
        throw MetadataError.encryptedPropertyInObjectEmbeddable(meta, embeddedProp, prop);
      }

      // the blind index and its encrypted property refer to each other by name, which is prefixed in the owner
      for (const key of ['blindIndex', 'blindIndexOf'] as const) {
        if (prop[key]) {
          meta.properties[name][key] = name.substring(0, name.length - prop.name.length) + prop[key];
        }
      }

      meta.propertyOrder.set(name, (order += 0.01));
      embeddedProp.embeddedProps[conflict ? name : prop.name] = meta.properties[name];
      meta.properties[name].persist ??= embeddedProp.persist;

      const refInArray =
        array && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) && prop.owner;

      // each variant fills only its own column of a conflicting property
      if (embeddedProp.nullable || refInArray || sameName.some(p => !Utils.isSameKind(p, prop))) {
        meta.properties[name].nullable = true;
      }

      // polymorphic relations derive their column names from the discriminator, so prefix it too
      if (meta.properties[name].polymorphic && !object) {
        meta.properties[name].discriminator = prefix + meta.properties[name].discriminator;
        meta.properties[name].discriminatorColumn = prefix + meta.properties[name].discriminatorColumn;
      }

      if (meta.properties[name].fieldNames) {
        const { fieldNames, polymorphic } = meta.properties[name];
        // polymorphic `fieldNames` hold `[discriminatorColumn, ...fkIdColumns]`, so prefix all of them
        for (let i = 0; i < (polymorphic ? fieldNames.length : 1); i++) {
          fieldNames[i] = prefix + fieldNames[i];
        }
      } else {
        const name2 = meta.properties[name].name;
        meta.properties[name].name = prefix + prop.name;
        this.initFieldName(meta.properties[name]);
        meta.properties[name].name = name2;
      }

      if (object) {
        embeddedProp.object = true;
        let path: string[] = [];
        let tmp = embeddedProp;

        while (tmp.embedded && tmp.object) {
          path.unshift(tmp.embedded[1]);
          tmp = meta.properties[tmp.embedded[0]];
        }

        if (tmp === rootProperty) {
          path.unshift(rootProperty.fieldNames[0]);
        } else if (embeddedProp.embeddedPath) {
          path = [...embeddedProp.embeddedPath];
        } else {
          path = [embeddedProp.fieldNames[0]];
        }

        this.initFieldName(prop, true);
        this.initRelation(prop);
        path.push(prop.fieldNames[0]);
        meta.properties[name].fieldNames = prop.fieldNames;
        meta.properties[name].embeddedPath = path;
        meta.properties[name].persist = false; // only virtual as we store the whole object
        meta.properties[name].userDefined = false; // mark this as a generated/internal property, so we can distinguish from user-defined non-persist properties
        meta.properties[name].object = true;
        this.initCustomType(meta, meta.properties[name], false, true);
        const targetProp = prop.targetMeta?.getPrimaryProp() ?? meta.properties[name];

        // the type can be a mapped type class (e.g. with `defineEntity`), its runtime type is needed for the casts
        if (prop.targetMeta) {
          this.initCustomType(prop.targetMeta, targetProp);
        }

        const fieldName = raw(
          this.#platform.getSearchJsonPropertySQL(path.join('->'), targetProp.runtimeType ?? targetProp.type, true),
        );
        meta.properties[name].fieldNameRaw = fieldName.sql; // for querying in SQL drivers
      }

      this.initEmbeddables(meta, meta.properties[name], visited);
    }

    for (const index of embeddable.indexes) {
      meta.indexes.push({
        ...index,
        properties: Utils.asArray(index.properties).map(p => {
          return embeddedProp.embeddedProps[p].name;
        }),
      });
    }

    for (const unique of embeddable.uniques) {
      meta.uniques.push({
        ...unique,
        properties: Utils.asArray(unique.properties).map(p => {
          return embeddedProp.embeddedProps[p].name;
        }),
      });
    }

    // variants of a polymorphic embeddable share the columns, a check would apply to the other variants too
    const polymorphic = embeddable.root === embeddable && embeddable.discriminatorColumn;

    // embeddables have no table, JSON embeddables have no columns, and TPT children don't have the columns of their parent
    if (
      polymorphic ||
      meta.embeddable ||
      object ||
      embeddedProp.persist === false ||
      meta.tptParent?.properties[rootProperty.name]
    ) {
      return;
    }

    for (const check of embeddable.checks) {
      const { expression } = check;
      meta.checks.push({
        ...check,
        property: check.property && embeddedProp.embeddedProps[check.property].name,
        // the same embeddable can be used more than once, so the default name needs to include the embedded property
        name:
          check.name ??
          (check.property ? undefined : this.#platform.getIndexName(meta.tableName, embeddedProp.fieldNames, 'check')),
        // resolved lazily, as the column names can still change during discovery
        expression:
          expression instanceof Function
            ? (_, table) => expression(EntityMetadata.buildEmbeddedColumnMapping(embeddedProp), table)
            : expression,
      });
    }
  }

  private sameRelationTargetRoot(rootProp: EntityProperty | undefined, prop: EntityProperty): boolean {
    if (!rootProp || rootProp.kind !== prop.kind) {
      return false;
    }

    if (
      prop.kind !== ReferenceKind.MANY_TO_ONE &&
      prop.kind !== ReferenceKind.ONE_TO_ONE &&
      prop.kind !== ReferenceKind.ONE_TO_MANY &&
      prop.kind !== ReferenceKind.MANY_TO_MANY
    ) {
      return false;
    }

    const aRoot = this.#metadata.getByClassName(prop.type, false)?.root;
    return aRoot != null && aRoot === this.#metadata.getByClassName(rootProp.type, false)?.root;
  }

  private initSingleTableInheritance(meta: EntityMetadata, metadata: EntityMetadata[]): void {
    if (meta.root !== meta && !(meta as Dictionary).__processed) {
      meta.root = metadata.find(m => m.class === meta.root.class)!;
      (meta.root as Dictionary).__processed = true;
    } else {
      delete (meta.root as Dictionary).__processed;
    }

    if (!meta.root.discriminatorColumn) {
      return;
    }

    meta.root.inheritanceType = 'sti';

    if (meta.root.discriminatorMap) {
      const map = meta.root.discriminatorMap as unknown as Dictionary<string | EntityClass>;
      Object.keys(map)
        .filter(key => typeof map[key] === 'string')
        .forEach(key => (map[key] = this.#metadata.getByClassName(map[key] as string).class));
    } else {
      meta.root.discriminatorMap = {} as Dictionary<EntityClass>;
      const children = metadata
        .filter(m => m.root.class === meta.root.class && !m.abstract)
        .sort((a, b) => a.className.localeCompare(b.className));

      for (const m of children) {
        const name = m.discriminatorValue ?? this.#namingStrategy.classToTableName(m.className);
        meta.root.discriminatorMap[name] = m.class;
      }
    }

    meta.discriminatorValue = QueryHelper.findDiscriminatorValue(meta.root.discriminatorMap, meta.class);

    if (!meta.root.properties[meta.root.discriminatorColumn]) {
      this.createDiscriminatorProperty(meta.root);
    }

    Utils.defaultValue(
      meta.root.properties[meta.root.discriminatorColumn],
      'items',
      Object.keys(meta.root.discriminatorMap),
    );
    Utils.defaultValue(meta.root.properties[meta.root.discriminatorColumn], 'index', true);

    if (meta.root === meta) {
      return;
    }

    Object.values(meta.properties).forEach(prop => {
      const newProp = { ...prop };
      const rootProp = meta.root.properties[prop.name];

      // siblings sharing a column are re-encrypted together, via the root entity
      if (rootProp && Utils.isSameKind(rootProp, prop) && !!rootProp.encrypted !== !!prop.encrypted) {
        throw MetadataError.encryptedPropertyMismatch(meta, prop, meta.root);
      }

      // Same-named embedded props merged from polymorphic embeddable variants keep the merged
      // union-typed declaration, so nested paths of every variant stay resolvable (GH #7983).
      if (rootProp?.stiMerged && prop.kind === ReferenceKind.EMBEDDED) {
        rootProp.nullable = true; // each variant fills only its own columns
        return;
      }

      // A child that narrows a relation to a subclass of the root's declared
      // target (same STI hierarchy) shares the FK column with the root; treat
      // that as matching so the rename branch below doesn't run (which would
      // crash — `targetMeta` is only populated later, in `initRelation`).
      const narrowedRelationOverride =
        rootProp != null && rootProp.type !== prop.type && this.sameRelationTargetRoot(rootProp, prop);

      // The root can hold another instance of the same custom type (e.g. the copy made for a polymorphic embeddable), so those are compared by class.
      const sameTypeClass =
        Type.isMappedType(rootProp?.type) &&
        Type.isMappedType(prop.type) &&
        rootProp.type.constructor === prop.type.constructor;

      // stiMerged is set during inlineProperties when a property was merged
      // from multiple polymorphic variants with different types. The flag is
      // cleared implicitly when the first child claims the root property via
      // addProperty below, so subsequent children correctly trigger renaming.
      const typesMatch =
        rootProp?.type === prop.type || sameTypeClass || rootProp?.stiMerged === true || narrowedRelationOverride;

      // Inverse-side relations (1:m, inverse m:n) have no FK column on this
      // entity, so the rename branch — which exists to disambiguate physical
      // columns shared across STI children — doesn't apply. Skipping it also
      // avoids crashing on `[...rootProp.fieldNames]` since fieldNames is
      // never populated for inverse-side properties.
      const isInverseSideRelation =
        prop.kind === ReferenceKind.ONE_TO_MANY || (prop.kind === ReferenceKind.MANY_TO_MANY && !prop.owner);

      if (
        rootProp &&
        !isInverseSideRelation &&
        (!typesMatch ||
          (rootProp.fieldNames && prop.fieldNames && !compareArrays(rootProp.fieldNames, prop.fieldNames)))
      ) {
        const name = newProp.name;
        this.initFieldName(newProp, newProp.object);
        newProp.renamedFrom = name;
        newProp.name = `${name}_${meta._id}`;
        meta.root.addProperty(newProp);
        this.initFieldName(prop, prop.object);

        // Track all field variants and map discriminator values to field names
        if (!rootProp.stiFieldNames) {
          this.initFieldName(rootProp, rootProp.object);
          rootProp.stiFieldNames = [...rootProp.fieldNames];
          rootProp.stiFieldNameMap = {};
          // Find which discriminator owns the original fieldNames
          for (const [discValue, childClass] of Object.entries(meta.root.discriminatorMap!)) {
            const childMeta = this.#metadata.find(childClass);
            if (
              childMeta?.properties[prop.name]?.fieldNames &&
              compareArrays(childMeta.properties[prop.name].fieldNames, rootProp.fieldNames)
            ) {
              rootProp.stiFieldNameMap[discValue] = rootProp.fieldNames[0];
              break;
            }
          }
        }

        rootProp.stiFieldNameMap![meta.discriminatorValue!] = prop.fieldNames[0];
        // subtypes that only differ in type share the column
        rootProp.stiFieldNames = Utils.unique([...rootProp.stiFieldNames, ...prop.fieldNames]);

        // a column shared by relations to different targets cannot have a FK constraint
        for (const p of Object.values(meta.root.properties)) {
          const shared = p.type !== newProp.type && compareArrays(p.fieldNames ?? [], newProp.fieldNames);

          if (shared && p.kind !== ReferenceKind.SCALAR && Utils.isSameKind(p, newProp)) {
            p.createForeignKeyConstraint = newProp.createForeignKeyConstraint = false;
          }
        }

        newProp.nullable = true;
        newProp.name = name;
        newProp.hydrate = false;
        newProp.inherited = true;
        return;
      }

      if (prop.enum && prop.items && rootProp?.items) {
        newProp.items = Utils.unique([...rootProp.items, ...prop.items]);
      }

      // When multiple STI children share the same unique relation (OneToOne/ManyToOne),
      // replace the simple unique with a composite one including the discriminator column
      // so different subtypes can independently reference the same target row. The second
      // child already cleared `rootProp.unique`, so for 3+ children we key on the shared
      // root property existing rather than its (now false) flag, and dedupe the composite.
      if (rootProp && newProp.unique && [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(newProp.kind)) {
        newProp.unique = false;
        rootProp.unique = false;
        const properties = [prop.name, meta.root.discriminatorColumn!] as EntityKey[];
        const exists = meta.root.uniques.some(u => Utils.equals(Utils.asArray(u.properties), properties));

        if (!exists) {
          meta.root.uniques.push({ properties });
        }
      }

      // The primary key column is shared by every subtype, so it stays NOT NULL —
      // only subtype-specific columns become nullable for the rows of other subtypes.
      newProp.nullable = !newProp.primary;
      // A subtype-specific property is `inherited` on the root so it is not pushed down to
      // sibling subtypes that don't declare it. When a second child redeclares the same
      // property, the root prop was already marked inherited by the first child, so keep it.
      newProp.inherited = !rootProp || !!rootProp.inherited;

      // For narrowed relation overrides, keep the root's declaration intact so
      // the full target union (e.g. `Food`) is preserved for populates from the
      // abstract root — otherwise the last child processed would win.
      if (narrowedRelationOverride) {
        return;
      }

      // STI siblings can declare the same property name on inverse-side relations
      // pointing to disjoint targets (e.g. `Dog.items → DogItem` and
      // `Cat.items → CatItem` with no shared base). There's no physical column
      // to manage at root, and propagating would clobber the first child's
      // declaration; each child keeps its local typed property instead.
      if (isInverseSideRelation && rootProp && rootProp.type !== prop.type) {
        return;
      }

      // a sibling matching the root property must not drop the column variants of already renamed siblings
      newProp.stiFieldNames ??= rootProp?.stiFieldNames;
      newProp.stiFieldNameMap ??= rootProp?.stiFieldNameMap;
      meta.root.addProperty(newProp);
    });

    meta.tableName = meta.root.tableName;
    meta.root.indexes = Utils.unique([...meta.root.indexes, ...meta.indexes]);
    meta.root.uniques = Utils.unique([...meta.root.uniques, ...meta.uniques]);

    // embeddables have no table to collect the checks for, and the root would pass them down to the other variants
    if (!meta.embeddable) {
      meta.root.checks = Utils.unique([...meta.root.checks, ...meta.checks]);
    }
  }

  /**
   * First pass of TPT initialization: sets up hierarchy relationships
   * (inheritanceType, tptParent, tptChildren) before properties have fieldNames.
   */
  private initTPTRelationships(meta: EntityMetadata, metadata: EntityMetadata[]): void {
    if (meta.root !== meta) {
      meta.root = metadata.find(m => m.class === meta.root.class)!;
    }

    // init the root eagerly so children iterated before the root (e.g. alphabetical glob order) still get linked
    if ((meta.root as Dictionary).inheritance === 'tpt' && meta.root.inheritanceType !== 'tpt') {
      meta.root.inheritanceType = 'tpt';
      meta.root.tptChildren ??= [];
    }

    if (meta.root.inheritanceType !== 'tpt') {
      return;
    }

    const parent = this.getTPTParent(meta, metadata);

    if (parent) {
      meta.tptParent = parent;
      meta.inheritanceType = 'tpt';

      parent.tptChildren ??= [];

      if (!parent.tptChildren.includes(meta)) {
        parent.tptChildren.push(meta);
      }
    }
  }

  /**
   * Second pass of TPT initialization: re-resolves metadata references after fieldNames
   * are set, syncs to registry metadata, and sets up discriminators.
   */
  private finalizeTPTInheritance(meta: EntityMetadata, metadata: EntityMetadata[]): void {
    if (meta.inheritanceType !== 'tpt') {
      return;
    }

    if (meta.tptParent) {
      meta.tptParent = metadata.find(m => m.class === meta.tptParent!.class) ?? meta.tptParent;
    }

    if (meta.tptChildren) {
      meta.tptChildren = meta.tptChildren.map(child => metadata.find(m => m.class === child.class) ?? child);
    }

    const registryMeta = this.#metadata.get(meta.class);

    if (registryMeta && registryMeta !== meta) {
      registryMeta.inheritanceType = meta.inheritanceType;
      registryMeta.tptParent = meta.tptParent ? this.#metadata.get(meta.tptParent.class) : undefined;
      registryMeta.tptChildren = meta.tptChildren?.map(child => this.#metadata.get(child.class));
    }

    this.initTPTDiscriminator(meta, metadata);
  }

  /**
   * Initialize TPT discriminator map and virtual discriminator property.
   * Unlike STI where the discriminator is a persisted column, TPT discriminator is computed
   * at query time using CASE WHEN expressions based on which child table has data.
   */
  private initTPTDiscriminator(meta: EntityMetadata, metadata: EntityMetadata[]): void {
    const allDescendants = this.collectAllTPTDescendants(meta, metadata);
    allDescendants.sort((a, b) => this.getTPTDepth(b) - this.getTPTDepth(a));
    meta.allTPTDescendants = allDescendants;

    if (meta.root !== meta) {
      return;
    }

    meta.root.discriminatorMap = {} as Dictionary<EntityClass>;

    for (const m of allDescendants) {
      const name = this.#namingStrategy.classToTableName(m.className);
      meta.root.discriminatorMap[name] = m.class;
      m.discriminatorValue = name;
    }

    if (!meta.abstract) {
      const name = this.#namingStrategy.classToTableName(meta.className);
      meta.root.discriminatorMap[name] = meta.class;
      meta.discriminatorValue = name;
    }

    // Virtual discriminator property - computed at query time via CASE WHEN, not persisted
    const discriminatorColumn = '__tpt_type';

    if (!meta.root.properties[discriminatorColumn]) {
      meta.root.addProperty({
        name: discriminatorColumn,
        type: 'string',
        kind: ReferenceKind.SCALAR,
        persist: false,
        userDefined: false,
        hidden: true,
      } as EntityProperty);
    }

    meta.root.tptDiscriminatorColumn = discriminatorColumn;
  }

  /**
   * Recursively collect all TPT descendants (children, grandchildren, etc.)
   */
  private collectAllTPTDescendants(meta: EntityMetadata, metadata: EntityMetadata[]): EntityMetadata[] {
    const descendants: EntityMetadata[] = [];

    const collect = (parent: EntityMetadata) => {
      for (const child of parent.tptChildren ?? []) {
        const resolved = metadata.find(m => m.class === child.class) ?? child;
        if (!resolved.abstract) {
          descendants.push(resolved);
        }
        collect(resolved);
      }
    };

    collect(meta);
    return descendants;
  }

  /**
   * Computes ownProps for TPT entities - only properties defined in THIS entity,
   * not inherited from parent. Also creates synthetic join properties for parent/child relationships.
   *
   * Called multiple times during discovery as metadata is progressively built.
   * Each pass overwrites earlier results to reflect the final state of properties.
   */
  private computeTPTOwnProps(meta: EntityMetadata): void {
    if (meta.inheritanceType !== 'tpt') {
      return;
    }

    const belongsToTable = (prop: EntityProperty) => prop.persist !== false || prop.primary || !!prop.formula;
    // Use meta.properties (object) since meta.props (array) may not be populated yet
    const allProps = Object.values<EntityProperty>(meta.properties);

    if (!meta.tptParent) {
      meta.ownProps = allProps.filter(belongsToTable);
      return;
    }

    const parentPropNames = new Set(Object.values<EntityProperty>(meta.tptParent.properties).map(p => p.name));
    meta.ownProps = allProps.filter(prop => !parentPropNames.has(prop.name) && belongsToTable(prop));

    // Create synthetic join properties for the parent-child relationship
    const childFieldNames = meta.getPrimaryProps().flatMap(p => p.fieldNames);
    const parentFieldNames = meta.tptParent.getPrimaryProps().flatMap(p => p.fieldNames);

    meta.tptParentProp = {
      name: '[tpt:parent]',
      kind: ReferenceKind.MANY_TO_ONE,
      targetMeta: meta.tptParent,
      fieldNames: childFieldNames,
      referencedColumnNames: parentFieldNames,
      persist: false,
    } as EntityProperty;

    meta.tptInverseProp = {
      name: '[tpt:child]',
      kind: ReferenceKind.ONE_TO_ONE,
      owner: true,
      targetMeta: meta,
      fieldNames: parentFieldNames,
      joinColumns: parentFieldNames,
      referencedColumnNames: childFieldNames,
      persist: false,
    } as EntityProperty;
  }

  /** Returns the depth of a TPT entity in its hierarchy (0 for root). */
  private getTPTDepth(meta: EntityMetadata): number {
    let depth = 0;
    let current = meta;

    while (current.tptParent) {
      depth++;
      current = current.tptParent;
    }

    return depth;
  }

  /**
   * Find the direct TPT parent entity for the given entity.
   */
  private getTPTParent(meta: EntityMetadata, metadata: EntityMetadata[]): EntityMetadata | undefined {
    if (meta.root === meta) {
      return undefined;
    }

    return metadata.find(m => {
      const ext = meta.extends!;

      if (EntitySchema.is(ext)) {
        return m.class === ext.meta.class || m.className === ext.meta.className;
      }

      return m.class === ext || m.className === Utils.className(ext);
    });
  }

  private createDiscriminatorProperty(meta: EntityMetadata): void {
    const prop: Dictionary = {
      name: meta.discriminatorColumn,
      type: 'string',
      enum: true,
      kind: ReferenceKind.SCALAR,
      userDefined: false,
    };

    // honor the column-name override set via `discriminatorColumn` when `discriminator` is also given
    if (meta.discriminatorFieldName) {
      prop.fieldName = meta.discriminatorFieldName;
    }

    meta.addProperty(prop as EntityProperty);
  }

  private initAutoincrement(meta: EntityMetadata): void {
    const pks = meta.getPrimaryProps();

    if (pks.length === 1 && this.#platform.isNumericProperty(pks[0])) {
      /* v8 ignore next */
      pks[0].autoincrement ??= true;
    }
  }

  private createSchemaTable(meta: EntityMetadata): SchemaTable {
    const qualifiedName = meta.schema ? `${meta.schema}.${meta.tableName}` : meta.tableName;
    return {
      name: meta.tableName,
      schema: meta.schema,
      qualifiedName,
      toString: () => qualifiedName,
    };
  }

  private initCheckConstraints(meta: EntityMetadata): void {
    // checks of embeddables are resolved on the owning entities, see `initEmbeddables`
    if (meta.embeddable) {
      return;
    }

    const columns = meta.createSchemaColumnMappingObject();
    const table = this.createSchemaTable(meta);

    for (const check of meta.checks) {
      const fieldNames = check.property ? meta.properties[check.property].fieldNames : [];
      check.name ??= this.#platform.getIndexName(meta.tableName, fieldNames, 'check');

      if (check.expression instanceof Function) {
        check.expression = check.expression(columns, table);
      }
    }

    if (this.#platform.usesEnumCheckConstraints()) {
      // Iterate `meta.properties` rather than `meta.props` — by this point in
      // the discovery pipeline `initEmbeddables` has added flattened embedded
      // properties to `meta.properties`, but `meta.sync()` has not yet been
      // called, so `meta.props` is still the pre-flatten array and would miss
      // enum properties that live inside embeddables.
      for (const prop of Object.values(meta.properties)) {
        if (prop.persist === false || prop.nativeEnumName || !prop.items?.every(item => typeof item === 'string')) {
          continue;
        }

        if (prop.customType instanceof t.json || ['json', 'jsonb'].includes(prop.columnTypes?.[0])) {
          continue;
        }

        this.initFieldName(prop);
        let expression: string | null = null;

        if (prop.enum) {
          expression = this.#platform.getEnumCheckConstraintExpression(prop.fieldNames[0], prop.items as string[]);
        } else if (prop.array) {
          expression = this.#platform.getEnumArrayCheckConstraintExpression(prop.fieldNames[0], prop.items as string[]);
        }

        if (expression) {
          meta.checks.push({
            name: this.#platform.getIndexName(meta.tableName, prop.fieldNames, 'check'),
            property: prop.name,
            expression,
          });
        }
      }
    }
  }

  private initTriggers(meta: EntityMetadata): void {
    if (meta.triggers.length === 0) {
      return;
    }

    const columns = meta.createSchemaColumnMappingObject();
    const table = this.createSchemaTable(meta);

    for (const trigger of meta.triggers) {
      if (trigger.body && trigger.expression) {
        throw new MetadataError(
          `Trigger "${trigger.name ?? '(unnamed)'}" on entity ${meta.className} defines both 'body' and 'expression'. Use one or the other.`,
        );
      }

      if (!trigger.body && !trigger.expression) {
        throw new MetadataError(
          `Trigger "${trigger.name ?? '(unnamed)'}" on entity ${meta.className} must define either 'body' or 'expression'.`,
        );
      }

      this.validateDeferrableTrigger(meta, trigger);
      trigger.name ??= this.#namingStrategy.indexName(meta.tableName, trigger.events, 'trigger');
      trigger.forEach ??= 'row';

      if (trigger.body instanceof Function) {
        trigger.body = trigger.body(columns, table);
      }
    }

    meta.hasTriggers = true;
  }

  private validateDeferrableTrigger(meta: EntityMetadata, trigger: TriggerDef): void {
    if (!trigger.deferMode) {
      return;
    }

    const label = `Trigger "${trigger.name ?? '(unnamed)'}" on entity ${meta.className}`;

    if (trigger.expression) {
      throw new MetadataError(
        `${label} sets 'deferMode' together with 'expression'. Declare the deferrable trigger in the raw DDL instead.`,
      );
    }

    if (trigger.timing !== 'after') {
      throw new MetadataError(`${label} sets 'deferMode' and must use \`timing: 'after'\`.`);
    }

    if (trigger.forEach === 'statement') {
      throw new MetadataError(`${label} sets 'deferMode' and must use \`forEach: 'row'\`.`);
    }
  }

  private initPolicies(meta: EntityMetadata): void {
    if (meta.policies.length === 0) {
      return;
    }

    const columns = meta.createSchemaColumnMappingObject();
    const table = this.createSchemaTable(meta);

    // resolve callbacks into a copy — the defs can be shared with siblings via an inlined abstract base,
    // and resolving in place would bake the first child's table into every other child's policy
    meta.policies = meta.policies.map(policy => {
      if (!(policy.using instanceof Function) && !(policy.check instanceof Function)) {
        return policy;
      }

      const resolved = { ...policy };

      if (resolved.using instanceof Function) {
        resolved.using = resolved.using(columns, table);
      }

      if (resolved.check instanceof Function) {
        resolved.check = resolved.check(columns, table);
      }

      return resolved;
    });
  }

  private initGeneratedColumn(meta: EntityMetadata, prop: EntityProperty): void {
    if (!prop.generated && prop.columnTypes) {
      const match = /(.*) generated always as (.*)/i.exec(prop.columnTypes[0]);

      if (match) {
        prop.columnTypes[0] = match[1];
        prop.generated = match[2];

        return;
      }

      const match2 = /^as (.*)/i.exec(prop.columnTypes[0]?.trim());

      if (match2) {
        prop.generated = match2[1];
      }

      return;
    }

    if (prop.generated instanceof Function) {
      const columns = meta.createSchemaColumnMappingObject();
      prop.generated = prop.generated(columns, this.createSchemaTable(meta));
    }
  }

  private getDefaultVersionValue(meta: EntityMetadata, prop: EntityProperty): string {
    if (typeof prop.defaultRaw !== 'undefined') {
      return prop.defaultRaw;
    }

    /* v8 ignore next */
    if (prop.default != null) {
      return '' + this.#platform.convertVersionValue(prop.default as number, prop);
    }

    this.initCustomType(meta, prop, true);
    const type = prop.customType?.runtimeType ?? prop.runtimeType ?? prop.type;

    if (type === 'Date') {
      prop.length ??= this.#platform.getDefaultVersionLength();
      return this.#platform.getCurrentTimestampSQL(prop.length);
    }

    return '1';
  }

  private inferDefaultValue(meta: EntityMetadata, prop: EntityProperty): void {
    try {
      // try to create two entity instances to detect the value is stable
      const now = Date.now();
      const entity1 = new (meta.class as Constructor<any>)();
      const entity2 = new (meta.class as Constructor<any>)();

      // we compare the two values by reference, this will discard things like `new Date()` or `Date.now()`
      if (
        this.#config.get('discovery').inferDefaultValues &&
        prop.default === undefined &&
        entity1[prop.name] != null &&
        entity1[prop.name] === entity2[prop.name] &&
        entity1[prop.name] !== now
      ) {
        prop.default ??= entity1[prop.name];
      }

      // if the default value is null, infer nullability
      if (entity1[prop.name] === null) {
        prop.nullable ??= true;
      }

      // but still use object values for type inference if not explicitly set, e.g. `createdAt = new Date()`
      if (prop.kind === ReferenceKind.SCALAR && prop.type == null && entity1[prop.name] != null) {
        prop.type = prop.runtimeType = Utils.getObjectType(entity1[prop.name]);
      }
    } catch {
      // ignore
    }
  }

  private initDefaultValue(prop: EntityProperty): void {
    if (prop.defaultRaw || !('default' in prop)) {
      return;
    }

    let val = prop.default;
    const raw = Raw.getKnownFragment(val);

    if (raw) {
      prop.defaultRaw = this.#platform.formatQuery(raw.sql, raw.params);
      return;
    }

    // TODO(v8): always convert the default via the custom type — the `compareAsType() !== 'any'`
    // guard preserves the legacy convention where JSON defaults are passed pre-stringified.
    // Array defaults are converted unconditionally (e.g. `default: []` on a JSON-backed embedded array).
    if (prop.customType && (Array.isArray(prop.default) || prop.customType.compareAsType() !== 'any')) {
      val = prop.customType.convertToDatabaseValue(prop.default, this.#platform, { mode: 'discovery' })!;
    }

    prop.defaultRaw = typeof val === 'string' ? this.#platform.quoteDefaultValue(val) : '' + val;
  }

  private inferTypeFromDefault(prop: EntityProperty): void {
    if ((prop.defaultRaw == null && prop.default == null) || prop.type !== 'any') {
      return;
    }

    switch (typeof prop.default) {
      case 'string':
        prop.type = prop.runtimeType = 'string';
        break;
      case 'number':
        prop.type = prop.runtimeType = 'number';
        break;
      case 'boolean':
        prop.type = prop.runtimeType = 'boolean';
        break;
    }

    if (prop.defaultRaw?.startsWith('current_timestamp')) {
      prop.type = prop.runtimeType = 'Date';
    }
  }

  private initVersionProperty(meta: EntityMetadata, prop: EntityProperty): void {
    if (prop.version) {
      this.initDefaultValue(prop);
      meta.versionProperty = prop.name;
      prop.defaultRaw = this.getDefaultVersionValue(meta, prop);
    }

    if (prop.concurrencyCheck && !prop.primary) {
      meta.concurrencyCheckKeys.add(prop.name);
    }
  }

  private initCustomType(meta: EntityMetadata, prop: EntityProperty, simple = false, objectEmbeddable = false): void {
    // `prop.type` might be actually instance of custom type class
    if (Type.isMappedType(prop.type) && !prop.customType) {
      prop.customType = prop.type;
      prop.type = prop.customType.constructor.name;
    }

    // `prop.type` might also be custom type class (not instance), so `typeof MyType` will give us `function`, not `object`
    if (
      typeof prop.type === 'function' &&
      Type.isMappedType((prop.type as Constructor).prototype) &&
      !prop.customType
    ) {
      // if the type is an ORM defined mapped type without `ensureComparable: true`,
      // we use just the type name, to have more performant hydration code
      const brand = Type.getOrmType(prop.type as object);
      const type = Utils.keys(t).find(type => {
        return (
          !Type.getType(t[type]).ensureComparable(meta, prop) && ((prop.type as unknown) === t[type] || brand === type)
        );
      });

      if (type) {
        if (prop.array) {
          // built-in type + array: true — force-create instance for ArrayType wrapping
          prop.customType = new (prop.type as Constructor<Type>)();
          prop.type = prop.customType.constructor.name;
        } else {
          prop.type = type === 'datetime' ? 'Date' : type;
        }
      } else {
        prop.customType = new (prop.type as Constructor<Type>)();
        prop.type = prop.customType.constructor.name;
      }
    }

    if (simple) {
      return;
    }

    if (
      prop.array &&
      prop.customType &&
      !(prop.customType instanceof t.array) &&
      !(prop.customType instanceof t.enumArray) &&
      !(prop.customType instanceof t.json) &&
      prop.kind === ReferenceKind.SCALAR
    ) {
      const innerType = prop.customType;
      innerType.platform = this.#platform;
      innerType.meta = meta;
      innerType.prop = prop;

      if (!prop.columnTypes) {
        const arrayDecl = this.#platform.getArrayDeclarationSQL();

        if (arrayDecl.endsWith('[]')) {
          // native array support (e.g. postgres) — use inner type's column type with [] suffix
          prop.columnTypes = [innerType.getColumnType(prop, this.#platform) + '[]'];
        } else {
          // non-native (e.g. mysql, sqlite) — store as text/clob
          prop.columnTypes = [arrayDecl];
        }
      }

      const platform = this.#platform;
      prop.customType = new t.array(
        v => innerType.convertToJSValue(v, platform),
        v => innerType.convertToDatabaseValue(v, platform),
      );
      prop.type = prop.customType.constructor.name;
    }

    if (!prop.customType && ['json', 'jsonb'].includes(prop.type?.toLowerCase())) {
      prop.customType = new t.json();
    }

    if (
      prop.kind === ReferenceKind.SCALAR &&
      !prop.customType &&
      prop.columnTypes &&
      ['json', 'jsonb'].includes(prop.columnTypes[0])
    ) {
      prop.customType = new t.json();
    }

    if (prop.kind === ReferenceKind.EMBEDDED && !prop.customType && (prop.object || prop.array)) {
      prop.customType = new t.json();
    }

    if (!prop.customType && prop.array && prop.items) {
      prop.customType = new t.enumArray(`${meta.className}.${prop.name}`, prop.items);
    }

    const isArray = prop.array || prop.type?.toLowerCase() === 'array' || prop.type?.toString().endsWith('[]');

    if (objectEmbeddable && !prop.customType && isArray) {
      prop.customType = new t.json();
    }

    // for number arrays we make sure to convert the items to numbers
    if (!prop.customType && prop.type === 'number[]') {
      prop.customType = new t.array(i => +i);
    }

    // `string[]` can be returned via ts-morph, while reflect metadata will give us just `array`
    if (!prop.customType && isArray) {
      prop.customType = new t.array();
    }

    if (!prop.customType && prop.type?.toLowerCase() === 'buffer') {
      prop.customType = new t.blob();
    }

    if (!prop.customType && prop.type?.toLowerCase() === 'uint8array') {
      prop.customType = new t.uint8array();
    }

    const mappedType = this.getMappedType(prop);

    if (prop.fieldNames?.length === 1 && !prop.customType) {
      [t.bigint, t.double, t.decimal, t.interval, t.date]
        .filter(type => mappedType instanceof type)
        .forEach((type: new () => Type<any, any>) => (prop.customType = new type()));
    }

    if (prop.customType && !prop.columnTypes) {
      const mappedType = this.getMappedType({
        columnTypes: [prop.customType.getColumnType(prop, this.#platform)],
      } as EntityProperty);

      if (prop.customType.compareAsType() === 'any' && ![t.json].some(t => prop.customType instanceof t)) {
        prop.runtimeType ??= mappedType.runtimeType as typeof prop.runtimeType;
      } else {
        prop.runtimeType ??= prop.customType.runtimeType as typeof prop.runtimeType;
      }
    } else if (prop.runtimeType === 'object') {
      prop.runtimeType = mappedType.runtimeType as typeof prop.runtimeType;
    } else {
      prop.runtimeType ??= mappedType.runtimeType as typeof prop.runtimeType;
    }

    if (prop.customType) {
      prop.customType.platform = this.#platform;
      prop.customType.meta = meta;

      // a relation shares the type instance with the target property, which needs to stay bound to that one
      if ([ReferenceKind.SCALAR, ReferenceKind.EMBEDDED].includes(prop.kind) || !prop.customType.prop) {
        prop.customType.prop = prop;
      }

      prop.columnTypes ??= [prop.customType.getColumnType(prop, this.#platform)];
      prop.hasConvertToJSValueSQL =
        !!prop.customType.convertToJSValueSQL && prop.customType.convertToJSValueSQL('', this.#platform) !== '';
      prop.hasConvertToDatabaseValueSQL =
        !!prop.customType.convertToDatabaseValueSQL &&
        prop.customType.convertToDatabaseValueSQL('', this.#platform) !== '';

      if (
        prop.customType instanceof t.bigint &&
        ['string', 'bigint', 'number'].includes(prop.runtimeType.toLowerCase())
      ) {
        prop.customType.mode = prop.runtimeType.toLowerCase() as 'string';
      }
    }

    if (Type.isMappedType(prop.customType) && prop.kind === ReferenceKind.SCALAR && !isArray) {
      prop.type = prop.customType.name;
    }

    if (prop.encrypted && prop.kind === ReferenceKind.SCALAR && !(prop.customType instanceof EncryptedType)) {
      if (prop.customType) {
        // the wrapped type keeps describing the plain value, e.g. whether a decimal is a number or a string
        prop.customType.prop = { ...prop };
      }

      prop.customType = new EncryptedType(prop.customType, prop.runtimeType);
      prop.customType.platform = this.#platform;
      prop.customType.meta = meta;
      prop.customType.prop = prop;
      prop.type = prop.customType.name;
      // the database value is always a string, the runtime type of the property is handled by the type itself
      prop.runtimeType = 'string';
      prop.columnTypes = [prop.customType.getColumnType(prop, this.#platform)];
      prop.hasConvertToJSValueSQL = prop.hasConvertToDatabaseValueSQL = false;
      // the database cannot validate the ciphertext against the enum items
      prop.enum = false;
      delete prop.items;
      delete prop.nativeEnumName;
    }

    if (
      !prop.customType &&
      [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(prop.kind) &&
      !prop.polymorphic &&
      prop.targetMeta!.compositePK
    ) {
      prop.customTypes = [];

      for (const pk of prop.targetMeta!.getPrimaryProps()) {
        if (pk.customType) {
          prop.customTypes.push(pk.customType);
          prop.hasConvertToJSValueSQL ||=
            !!pk.customType.convertToJSValueSQL && pk.customType.convertToJSValueSQL('', this.#platform) !== '';
          /* v8 ignore next */
          prop.hasConvertToDatabaseValueSQL ||=
            !!pk.customType.convertToDatabaseValueSQL &&
            pk.customType.convertToDatabaseValueSQL('', this.#platform) !== '';
        } else {
          prop.customTypes.push(undefined);
        }
      }
    }

    if (prop.kind === ReferenceKind.SCALAR && !(mappedType instanceof t.unknown)) {
      if (
        prop.nativeEnumName &&
        meta.schema !== this.#platform.getDefaultSchemaName() &&
        meta.schema &&
        !prop.nativeEnumName.includes('.')
      ) {
        const suffix = prop.columnTypes?.[0]?.endsWith('[]') ? '[]' : '';
        prop.columnTypes = [`${meta.schema}.${prop.nativeEnumName}${suffix}`];
      } else {
        prop.columnTypes ??= [mappedType.getColumnType(prop, this.#platform)];
      }

      // use only custom types provided by user, we don't need to use the ones provided by ORM,
      // with exception for ArrayType and JsonType, those two are handled in
      if (!Object.values(t).some(type => type === mappedType.constructor)) {
        prop.customType ??= mappedType;
      }
    }
  }

  /**
   * Validates the encrypted properties and defines the properties holding their blind indexes.
   */
  private initEncryptedProperties(meta: EntityMetadata): void {
    const props = Object.values(meta.properties).filter(prop => prop.encrypted && prop.persist !== false);

    for (const prop of props) {
      const unsupported = (
        [
          ['primary', prop.primary],
          ['version', prop.version],
          ['concurrencyCheck', prop.concurrencyCheck],
          ['default', prop.default !== undefined || prop.defaultRaw !== undefined],
          ['generated', prop.generated],
          ['check', meta.checks.some(check => check.property === prop.name)],
          ['autoincrement', prop.autoincrement],
        ] as const
      ).find(([, used]) => used)?.[0];

      if (prop.kind !== ReferenceKind.SCALAR) {
        throw MetadataError.encryptedPropertyNotScalar(meta, prop);
      }

      if (unsupported) {
        throw MetadataError.encryptedPropertyOption(meta, prop, unsupported);
      }

      const options = typeof prop.encrypted === 'object' ? prop.encrypted : {};

      if (!options.blindIndex) {
        if (prop.unique || prop.index) {
          throw MetadataError.encryptedPropertyOption(meta, prop, prop.unique ? 'unique' : 'index', true);
        }

        continue;
      }

      const name = `${prop.name}BlindIndex` as EntityKey;

      if (meta.properties[name] && meta.properties[name].blindIndexOf !== prop.name) {
        throw MetadataError.duplicateBlindIndexProperty(meta, prop, name);
      }

      const fieldName = typeof options.blindIndex === 'object' ? options.blindIndex.fieldName : undefined;
      const blindIndex = {
        name,
        kind: ReferenceKind.SCALAR,
        type: BlindIndexType,
        runtimeType: 'string',
        blindIndexOf: prop.name,
        hidden: true,
        hydrate: false,
        userDefined: false,
        // rows that are not encrypted yet have no blind index
        nullable: prop.nullable || this.#config.get('encryption').allowPlaintext,
        lazy: prop.lazy,
        unique: prop.unique,
        index: prop.index,
        inherited: prop.inherited,
      } as unknown as EntityProperty;

      if (fieldName) {
        blindIndex.fieldNames = [fieldName];
      } else if (prop.fieldNames) {
        blindIndex.fieldNames = [`${prop.fieldNames[0]}_blind_index`];
      }

      prop.blindIndex = name;
      delete prop.unique;
      delete prop.index;
      meta.properties[name] = blindIndex;
      meta.propertyOrder.set(name, meta.propertyOrder.get(prop.name)! + 0.001);
    }

    // indexes and unique constraints can cover only the blind index, the ciphertext differs for every row
    for (const index of [...meta.indexes, ...meta.uniques]) {
      const names = Utils.asArray(index.properties);

      if (names.length === 0) {
        continue;
      }

      const mapped = names.map(name => {
        const prop = meta.properties[name as EntityKey];

        if (!prop?.encrypted || prop.persist === false) {
          return name;
        }

        if (!prop.blindIndex) {
          throw MetadataError.encryptedPropertyOption(
            meta,
            prop,
            meta.indexes.includes(index) ? 'index' : 'unique',
            true,
          );
        }

        return prop.blindIndex;
      });

      index.properties = (Array.isArray(index.properties) ? mapped : mapped[0]) as typeof index.properties;
    }
  }

  private initRelation(prop: EntityProperty): void {
    if (prop.kind === ReferenceKind.SCALAR || prop.polymorphTargets) {
      return;
    }

    // when the target is a polymorphic embedded entity, `prop.target` is an array of classes, we need to get the metadata by the type name instead
    const meta2 = this.#metadata.find(prop.target) ?? this.#metadata.getByClassName(prop.type);
    // If targetKey is specified, use that property instead of PKs for referencedPKs
    prop.referencedPKs = prop.targetKey ? [prop.targetKey as EntityKey] : meta2.primaryKeys;
    prop.targetMeta = meta2;

    if (meta2.view) {
      prop.createForeignKeyConstraint = false;
    }

    // Auto-generate formula for persist: false relations, but only for single-column FKs
    // Composite FK relations need standard JOIN conditions, not formula-based
    if (
      !prop.formula &&
      prop.persist === false &&
      [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) &&
      !prop.embedded
    ) {
      this.initFieldName(prop);

      if (prop.fieldNames?.length === 1) {
        prop.formula = table => `${table}.${this.#platform.quoteIdentifier(prop.fieldNames[0])}`;
      }
    }
  }

  /** Resolves the `through` option of a virtual to-one relation into a read-only formula property. */
  private initThroughRelation(meta: EntityMetadata, prop: EntityProperty): void {
    // already resolved, or not a through relation at all
    if (prop.through?.ownerProperty || !prop.through) {
      return;
    }

    if (![ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
      throw MetadataError.throughRelationInvalidKind(meta, prop);
    }

    const targetMeta = prop.targetMeta!;

    // the subquery selects a single column
    if (targetMeta.compositePK) {
      throw MetadataError.throughRelationCompositeTarget(meta, prop);
    }

    const through = prop.through as unknown as EntityClass | (() => EntityClass);
    const throughMeta = this.#metadata.get(!through.prototype ? (through as () => EntityClass)() : through);
    // a property is considered to point at an entity when it targets it or one of its parents
    const pointsTo = (p: EntityProperty, m: EntityMetadata) => {
      const candidate = this.#metadata.find(p.target);

      /* v8 ignore next 3 */
      if (!candidate) {
        return false;
      }

      return candidate.class === m.class || m.class.prototype instanceof candidate.class;
    };
    const fks = Object.values(throughMeta.properties).filter(p => p.kind === ReferenceKind.MANY_TO_ONE);
    const ownerProp = fks.find(p => pointsTo(p, meta));

    if (!ownerProp) {
      throw MetadataError.throughRelationMissingProperty(meta, prop, throughMeta, 'owner');
    }

    let targetProperty: string | undefined;
    const selectsTarget =
      throughMeta.class === targetMeta.class || throughMeta.class.prototype instanceof targetMeta.class;

    if (!selectsTarget) {
      const targetProp = fks.find(p => p !== ownerProp && pointsTo(p, targetMeta));

      if (!targetProp) {
        throw MetadataError.throughRelationMissingProperty(meta, prop, throughMeta, 'target');
      }

      targetProperty = targetProp.name;
    }

    prop.through = {
      entity: throughMeta.class,
      where: prop.where,
      orderBy: prop.orderBy ? (Utils.asArray(prop.orderBy) as QueryOrderMap<any>[]) : undefined,
      ownerProperty: ownerProp.name,
      targetProperty,
    };
    // the condition and ordering apply to the `through` entity, not to the target, so they must not leak into the target joins
    delete prop.where;
    delete prop.orderBy;
    prop.persist = false;
    prop.formula = columns => this.#platform.getThroughRelationFormula(prop, columns);
  }

  /** `returning` is only honoured for physical columns that can be hydrated back into the entity. */
  private initReturning(prop: EntityProperty): void {
    const owning =
      prop.kind === ReferenceKind.SCALAR ||
      prop.kind === ReferenceKind.MANY_TO_ONE ||
      (prop.kind === ReferenceKind.ONE_TO_ONE && prop.owner) ||
      (prop.kind === ReferenceKind.EMBEDDED && prop.object);

    if (prop.returning && (!owning || prop.persist === false || prop.hydrate === false || prop.formula)) {
      prop.returning = false;
    }
  }

  private initColumnType(prop: EntityProperty): void {
    this.initUnsigned(prop);

    // Get the target properties for FK relations - use targetKey property if specified, otherwise PKs
    const targetProps = prop.targetMeta
      ? prop.targetKey
        ? [prop.targetMeta.properties[prop.targetKey]]
        : prop.targetMeta.getPrimaryProps()
      : [];

    targetProps.map(targetProp => {
      prop.length ??= targetProp.length;
      prop.precision ??= targetProp.precision;
      prop.scale ??= targetProp.scale;
    });

    if (prop.kind === ReferenceKind.SCALAR && (prop.type == null || prop.type === 'object') && prop.columnTypes?.[0]) {
      delete (prop as Dictionary).type;
      const mappedType = this.getMappedType(prop);
      prop.type = mappedType.compareAsType();
    }

    if (prop.columnTypes || !this.#schemaHelper) {
      return;
    }

    if (prop.kind === ReferenceKind.SCALAR) {
      const mappedType = this.getMappedType(prop);
      const SCALAR_TYPES = ['string', 'number', 'boolean', 'bigint', 'Date', 'Buffer', 'RegExp', 'any', 'unknown'];

      if (
        mappedType instanceof t.unknown &&
        // it could be a runtime type from reflect-metadata
        !SCALAR_TYPES.includes(prop.type) &&
        // or it might be inferred via ts-morph to some generic type alias
        !/[<>:"';{}]/.exec(prop.type)
      ) {
        const type =
          prop.length != null && !prop.type.endsWith(`(${prop.length})`) ? `${prop.type}(${prop.length})` : prop.type;
        prop.columnTypes = [type];
      } else {
        prop.columnTypes = [mappedType.getColumnType(prop, this.#platform)];
      }

      return;
    }

    /* v8 ignore next */
    if (prop.kind === ReferenceKind.EMBEDDED && prop.object) {
      prop.columnTypes = [this.#platform.getJsonDeclarationSQL()];
      return;
    }

    const targetMeta = prop.targetMeta!;
    prop.columnTypes = [];

    // Use targetKey property if specified, otherwise use primary key properties
    const referencedProps = prop.targetKey ? [targetMeta.properties[prop.targetKey]] : targetMeta.getPrimaryProps();

    if (prop.polymorphic && prop.polymorphTargets) {
      prop.columnTypes.push(this.#platform.getVarcharTypeDeclarationSQL(prop));
    }

    for (const referencedProp of referencedProps) {
      this.initCustomType(targetMeta, referencedProp);
      this.initColumnType(referencedProp);

      const mappedType = this.getMappedType(referencedProp);
      let columnTypes = referencedProp.columnTypes;

      if (referencedProp.autoincrement) {
        columnTypes = [mappedType.getColumnType({ ...referencedProp, autoincrement: false }, this.#platform)];
      }

      prop.columnTypes.push(...columnTypes);

      if (!targetMeta.compositePK || prop.targetKey) {
        prop.customType = referencedProp.customType;
        prop.collation ??= referencedProp.collation;
      }
    }
  }

  private getMappedType(prop: EntityProperty): Type<unknown> {
    if (prop.customType) {
      return prop.customType;
    }

    /* v8 ignore next */
    let t = prop.columnTypes?.[0] ?? prop.type ?? '';

    if (prop.nativeEnumName) {
      t = 'enum';
    } else if (prop.enum) {
      t = prop.items?.every(item => typeof item === 'string') ? 'enum' : 'tinyint';
    }

    if (t === 'Date') {
      t = 'datetime';
    }

    return this.#platform.getMappedType(t);
  }

  private getPrefix(prop: EntityProperty, parent: EntityProperty | null): string {
    const { embeddedPath = [], fieldNames, prefix = true, prefixMode } = prop;

    if (prefix === true) {
      return (embeddedPath.length ? embeddedPath.join('_') : fieldNames[0]) + '_';
    }

    const prefixParent = parent ? this.getPrefix(parent, null) : '';
    if (prefix === false) {
      return prefixParent;
    }

    const mode = prefixMode ?? this.#config.get('embeddables').prefixMode;
    return mode === 'absolute' ? prefix : prefixParent + prefix;
  }

  private initUnsigned(prop: EntityProperty): void {
    if (prop.unsigned != null) {
      return;
    }

    if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind)) {
      prop.unsigned = prop.targetMeta!.getPrimaryProps().some(pk => {
        this.initUnsigned(pk);
        return pk.unsigned;
      });
      return;
    }

    prop.unsigned ??=
      (prop.primary || prop.unsigned) && this.#platform.isNumericProperty(prop) && this.#platform.supportsUnsigned();
  }

  private initIndexes(meta: EntityMetadata, prop: EntityProperty): void {
    if (prop.kind !== ReferenceKind.MANY_TO_ONE || !this.#platform.indexForeignKeys()) {
      return;
    }

    if (!this.#platform.isForeignKeyIndexCovered(meta, prop)) {
      prop.index ??= true;
    }
  }

  private shouldForceConstructorUsage<T>(meta: EntityMetadata<T>) {
    const forceConstructor = this.#config.get('forceEntityConstructor');

    if (Array.isArray(forceConstructor)) {
      return forceConstructor.some(cls => Utils.matchesEntity(cls, meta));
    }

    return forceConstructor;
  }
}
