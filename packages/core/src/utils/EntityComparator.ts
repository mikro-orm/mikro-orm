import { clone } from './clone.js';
import type {
  AnyEntity,
  Dictionary,
  EntityData,
  EntityDictionary,
  EntityKey,
  EntityMetadata,
  EntityName,
  EntityProperty,
  IMetadataStorage,
  Primary,
} from '../typings.js';
import { ReferenceKind } from '../enums.js';
import type { Platform } from '../platforms/Platform.js';
import {
  compareArrays,
  compareBooleans,
  compareBuffers,
  compareObjects,
  equals,
  parseJsonSafe,
  Utils,
} from './Utils.js';
import { DateType } from '../types/DateType.js';
import { JsonType } from '../types/JsonType.js';
import { Raw } from './RawQueryFragment.js';
import { EntityIdentifier } from '../entity/EntityIdentifier.js';
import type { Configuration } from './Configuration.js';
import { PolymorphicRef } from '../entity/PolymorphicRef.js';
import { EntityHelper } from '../entity/EntityHelper.js';
import { EncryptedType } from '../encryption/EncryptedType.js';
import { BlindIndexType } from '../encryption/BlindIndexType.js';

type Comparator<T> = (a: T, b: T, options?: { includeInverseSides?: boolean }) => EntityData<T>;
type ResultMapper<T> = (result: EntityData<T>) => EntityData<T> | null;
type SnapshotGenerator<T> = (entity: T) => EntityData<T>;
type PkGetter<T> = (entity: T) => Primary<T>;
type PkSerializer<T> = (entity: T) => string;
type CompositeKeyPart = string | CompositeKeyPart[];

/** @internal Generates and caches JIT-compiled functions for comparing, snapshotting, and mapping entity data. */
export class EntityComparator {
  readonly #comparators = new Map<EntityMetadata, Comparator<any>>();
  readonly #mappers = new Map<EntityMetadata, ResultMapper<any>>();
  readonly #snapshotGenerators = new Map<EntityMetadata, SnapshotGenerator<any>>();
  readonly #pkGetters = new Map<EntityMetadata, PkGetter<any>>();
  readonly #pkGettersConverted = new Map<EntityMetadata, PkGetter<any>>();
  readonly #pkSerializers = new Map<EntityMetadata, PkSerializer<any>>();
  #tmpIndex = 0;
  readonly #metadata: IMetadataStorage;
  readonly #platform: Platform;
  readonly #config?: Configuration;

  constructor(metadata: IMetadataStorage, platform: Platform, config?: Configuration) {
    this.#metadata = metadata;
    this.#platform = platform;
    this.#config = config;
  }

  /**
   * Computes difference between two entities.
   */
  diffEntities<T extends object>(
    entityName: EntityName<T>,
    a: EntityData<T>,
    b: EntityData<T>,
    options?: { includeInverseSides?: boolean },
  ): EntityData<T> {
    const comparator = this.getEntityComparator(entityName);
    return Utils.callCompiledFunction(comparator, a as T, b as T, options);
  }

  /**
   * Returns true if the comparator checks this property with `!==`, so matching values are identical primitives.
   * @internal
   */
  isStrictlyCompared<T>(prop: EntityProperty<T>): boolean {
    if (prop.kind !== ReferenceKind.SCALAR || prop.customType?.compareValues) {
      return false;
    }

    const type = (prop.customType ? prop.customType.compareAsType() : prop.type).toLowerCase();
    return ['string', 'number', 'bigint'].includes(type);
  }

  /** Returns true if two entity snapshots are identical (no differences). */
  matching<T extends object>(entityName: EntityName<T>, a: EntityData<T>, b: EntityData<T>): boolean {
    const diff = this.diffEntities(entityName, a, b);
    return Utils.getObjectKeysSize(diff) === 0;
  }

  /**
   * Removes ORM specific code from entities and prepares it for serializing. Used before change set computation.
   * References will be mapped to primary keys, collections to arrays of primary keys.
   */
  prepareEntity<T extends object>(entity: T): EntityData<T> {
    const generator = this.getSnapshotGenerator<T>(entity.constructor);
    return Utils.callCompiledFunction(generator, entity);
  }

  /**
   * Maps database columns to properties.
   */
  mapResult<T>(meta: EntityMetadata<T>, result: EntityDictionary<T>): EntityData<T> {
    const mapper = this.getResultMapper<T>(meta);
    return Utils.callCompiledFunction(mapper, result)!;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getPkGetter<T>(meta: EntityMetadata<T>): PkGetter<T> {
    const exists = this.#pkGetters.get(meta);

    /* v8 ignore next */
    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('isEntityOrRef', (val: any) => Utils.isEntity(val, true));

    if (meta.primaryKeys.length > 1) {
      lines.push(`  const cond = {`);
      meta.primaryKeys.forEach(pk => {
        if (meta.properties[pk].kind !== ReferenceKind.SCALAR) {
          lines.push(
            `    ${this.objectKey(pk)}: (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) ? entity${this.wrap(pk)}.__helper.getPrimaryKey() : entity${this.wrap(pk)},`,
          );
        } else {
          lines.push(`    ${this.objectKey(pk)}: entity${this.wrap(pk)},`);
        }
      });
      lines.push(`  };`);
      lines.push(`  if (${meta.primaryKeys.map(pk => `cond${this.wrap(pk)} == null`).join(' || ')}) return null;`);
      lines.push(`  return cond;`);
    } else {
      const pk = meta.primaryKeys[0];

      if (meta.properties[pk].kind !== ReferenceKind.SCALAR) {
        lines.push(`  if (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) {`);
        lines.push(`    const pk = entity${this.wrap(pk)}.__helper.getPrimaryKey();`);

        if (meta.properties[pk].targetMeta!.compositePK) {
          lines.push(`    if (typeof pk === 'object' && pk != null) {`);
          lines.push(`      return [`);

          for (const childPK of meta.properties[pk].targetMeta!.primaryKeys) {
            lines.push(`        pk${this.wrap(childPK)},`);
          }

          lines.push(`      ];`);
          lines.push(`    }`);
        }

        lines.push(`    return pk;`);
        lines.push(`  }`);
      }

      lines.push(`  return entity${this.wrap(pk)};`);
    }

    const code =
      `// compiled pk getter for entity ${meta.className}\n` + `return function(entity) {\n${lines.join('\n')}\n}`;
    const fnKey = `pkGetter-${meta.compiledName}`;
    const pkSerializer = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#pkGetters.set(meta, pkSerializer);

    return pkSerializer;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getPkGetterConverted<T>(meta: EntityMetadata<T>): PkGetter<T> {
    const exists = this.#pkGettersConverted.get(meta);

    /* v8 ignore next */
    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('isEntityOrRef', (val: any) => Utils.isEntity(val, true));

    if (meta.primaryKeys.length > 1) {
      lines.push(`  const cond = {`);
      meta.primaryKeys.forEach(pk => {
        if (meta.properties[pk].kind !== ReferenceKind.SCALAR) {
          lines.push(
            `    ${this.objectKey(pk)}: (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) ? entity${this.wrap(pk)}.__helper.getPrimaryKey(true) : entity${this.wrap(pk)},`,
          );
        } else {
          if (meta.properties[pk].customType) {
            const convertorKey = this.registerCustomType(meta.properties[pk], context);
            lines.push(`    ${this.objectKey(pk)}: convertToDatabaseValue_${convertorKey}(entity${this.wrap(pk)}),`);
          } else {
            lines.push(`    ${this.objectKey(pk)}: entity${this.wrap(pk)},`);
          }
        }
      });
      lines.push(`  };`);
      lines.push(`  if (${meta.primaryKeys.map(pk => `cond${this.wrap(pk)} == null`).join(' || ')}) return null;`);
      lines.push(`  return cond;`);
    } else {
      const pk = meta.primaryKeys[0];

      if (meta.properties[pk].kind !== ReferenceKind.SCALAR) {
        lines.push(
          `  if (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) return entity${this.wrap(pk)}.__helper.getPrimaryKey(true);`,
        );
      }

      if (meta.properties[pk].customType) {
        const convertorKey = this.registerCustomType(meta.properties[pk], context);
        lines.push(`  return convertToDatabaseValue_${convertorKey}(entity${this.wrap(pk)});`);
      } else {
        lines.push(`  return entity${this.wrap(pk)};`);
      }
    }

    const code =
      `// compiled pk getter (with converted custom types) for entity ${meta.className}\n` +
      `return function(entity) {\n${lines.join('\n')}\n}`;
    const fnKey = `pkGetterConverted-${meta.compiledName}`;
    const pkSerializer = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#pkGettersConverted.set(meta, pkSerializer);

    return pkSerializer;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getPkSerializer<T>(meta: EntityMetadata<T>): PkSerializer<T> {
    const exists = this.#pkSerializers.get(meta);

    /* v8 ignore next */
    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('isEntityOrRef', (val: any) => Utils.isEntity(val, true));
    context.set('getCompositeKeyValue', (val: any) =>
      // deep flatten, nested composite PKs produce nested arrays that would be comma-joined by the hash
      Utils.flatten(
        Utils.getCompositeKeyValue(val, meta, 'convertToDatabaseValue', this.#platform) as unknown[][],
        true,
      ),
    );
    context.set('getPrimaryKeyHash', (val: any) => Utils.getPrimaryKeyHash(Utils.asArray(val)));

    if (meta.primaryKeys.length > 1) {
      lines.push(`  const pks = entity.__helper.__pk ? getCompositeKeyValue(entity.__helper.__pk) : [`);
      meta.primaryKeys.forEach(pk => {
        if (meta.properties[pk].kind !== ReferenceKind.SCALAR) {
          lines.push(
            `    (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) ? entity${this.wrap(pk)}.__helper.getSerializedPrimaryKey() : entity${this.wrap(pk)},`,
          );
        } else if (meta.properties[pk].customType) {
          const convertorKey = this.registerCustomType(meta.properties[pk], context);
          lines.push(`    convertToDatabaseValue_${convertorKey}(entity${this.wrap(pk)}),`);
        } else {
          lines.push(`    entity${this.wrap(pk)},`);
        }
      });
      lines.push(`  ];`);
      lines.push(`  return pks.join('${Utils.PK_SEPARATOR}');`);
    } else {
      const pk = meta.primaryKeys[0];
      const prop = meta.properties[pk];

      if (prop.kind !== ReferenceKind.SCALAR) {
        lines.push(
          `  if (entity${this.wrap(pk)} != null && isEntityOrRef(entity${this.wrap(pk)})) return entity${this.wrap(pk)}.__helper.getSerializedPrimaryKey();`,
        );
      }

      const serializedPrimaryKey = meta.props.find(p => p.serializedPrimaryKey);

      if (serializedPrimaryKey) {
        lines.push(`  return '' + entity${this.wrap(serializedPrimaryKey.name)};`);
      } else if (prop.customType) {
        const convertorKey = this.registerCustomType(meta.properties[pk], context);
        const idx = this.#tmpIndex++;
        lines.push(`  const val_${idx} = convertToDatabaseValue_${convertorKey}(entity${this.wrap(pk)});`);
        lines.push(`  return getPrimaryKeyHash(val_${idx});`);
      } else {
        lines.push(`  return '' + entity${this.wrap(pk)};`);
      }
    }

    const code =
      `// compiled pk serializer for entity ${meta.className}\n` + `return function(entity) {\n${lines.join('\n')}\n}`;
    const fnKey = `pkSerializer-${meta.compiledName}`;
    const pkSerializer = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#pkSerializers.set(meta, pkSerializer);

    return pkSerializer;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getSnapshotGenerator<T>(entityName: EntityName<T>): SnapshotGenerator<T> {
    const meta = this.#metadata.find<T>(entityName)!;
    const exists = this.#snapshotGenerators.get(meta);

    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('clone', clone);
    context.set('cloneEmbeddable', (o: any) => this.#platform.cloneEmbeddable(o)); // do not clone prototypes

    if (meta.root.inheritanceType === 'sti' && meta.discriminatorValue) {
      lines.push(`  ret${this.wrap(meta.root.discriminatorColumn!)} = '${meta.discriminatorValue}'`);
    }

    const getRootProperty: (prop: EntityProperty) => EntityProperty = (prop: EntityProperty) =>
      prop.embedded ? getRootProperty(meta.properties[prop.embedded[0] as EntityKey<T>]) : prop;

    // copy all comparable props, ignore collections and references, process custom types
    meta.comparableProps
      .filter(prop => {
        const root = getRootProperty(prop);
        return prop === root || root.kind !== ReferenceKind.EMBEDDED;
      })
      .forEach(prop => {
        // a blind index has no value of its own, it is computed from the encrypted property
        const source = prop.blindIndexOf ?? prop.name;
        lines.push(this.getPropertySnapshot(meta, prop, context, this.wrap(prop.name), this.wrap(source), [source]));
      });

    const code = `return function(entity) {\n  const ret = {};\n${lines.join('\n')}\n  return ret;\n}`;
    const fnKey = `snapshotGenerator-${meta.compiledName}`;
    const snapshotGenerator = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#snapshotGenerators.set(meta, snapshotGenerator);

    return snapshotGenerator;
  }

  /**
   * @internal
   */
  propName(name: string, parent = 'result'): string {
    return parent + this.wrap(name);
  }

  /**
   * @internal respects nested composite keys, e.g. `[1, [2, 3]]`
   */
  createCompositeKeyArray(prop: EntityProperty, parents: EntityProperty[] = []): string {
    if (!prop.targetMeta) {
      let fieldName = prop.fieldNames[0];
      // traverse all parents, mapping my field name to each parent's field name until we reach the root
      for (let i = parents.length - 1; i >= 0; i--) {
        const parent = parents[i];

        // skip m:n since it does not represent any column directly
        if (parent.pivotEntity) {
          continue;
        }

        const idx = parent.referencedColumnNames.indexOf(fieldName);
        fieldName = parent.fieldNames[idx];
      }

      return this.propName(fieldName);
    }

    const parts: CompositeKeyPart[] = [];

    prop.targetMeta.getPrimaryProps().forEach(pk => {
      const part = this.createCompositeKeyArray(pk, [...parents, prop]);
      parts.push(part);
    });

    return this.formatCompositeKeyPart(parts);
  }

  /**
   * @internal
   */
  formatCompositeKeyPart(part: CompositeKeyPart): string {
    if (!Array.isArray(part)) {
      return part;
    }

    if (part.length === 1) {
      return this.formatCompositeKeyPart(part[0]);
    }

    const formatted = part.map(p => this.formatCompositeKeyPart(p)).join(', ');
    return `[${formatted}]`;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getResultMapper<T>(meta: EntityMetadata<T>): ResultMapper<T> {
    const exists = this.#mappers.get(meta);

    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('PolymorphicRef', PolymorphicRef);

    const tz = this.#platform.getTimezone();
    const parseDate = (key: string, value: string, padding = '') => {
      lines.push(`${padding}    if (${value} == null || ${value} instanceof Date) {`);
      lines.push(`${padding}      ${key} = ${value};`);

      if (!tz || tz === 'local') {
        lines.push(`${padding}    } else if (typeof ${value} === 'bigint') {`);
        lines.push(`${padding}      ${key} = parseDate(Number(${value}));`);
        lines.push(`${padding}    } else {`);
        lines.push(`${padding}      ${key} = parseDate(${value});`);
      } else {
        lines.push(`${padding}    } else if (typeof ${value} === 'bigint') {`);
        lines.push(`${padding}      ${key} = parseDate(Number(${value}));`);
        lines.push(
          `${padding}    } else if (typeof ${value} === 'number' || ${value}.includes('+') || ${value}.lastIndexOf('-') > 10 || ${value}.endsWith('Z')) {`,
        );
        lines.push(`${padding}      ${key} = parseDate(${value});`);
        lines.push(`${padding}    } else {`);
        lines.push(`${padding}      ${key} = parseDate(${value} + '${tz}');`);
      }

      lines.push(`${padding}    }`);
    };

    lines.push(`  const mapped = {};`);

    const mapEntityProperties = (meta: EntityMetadata, padding = '') => {
      for (const prop of meta.props) {
        if (!prop.fieldNames) {
          continue;
        }

        if (prop.polymorphic && prop.fieldNames.length >= 2) {
          const discriminatorField = prop.fieldNames[0];
          const idFields = prop.fieldNames.slice(1);

          lines.push(
            `${padding}  if (${prop.fieldNames.map(field => `typeof ${this.propName(field)} === 'undefined'`).join(' && ')}) {`,
          );
          lines.push(
            `${padding}  } else if (${prop.fieldNames.map(field => `${this.propName(field)} != null`).join(' && ')}) {`,
          );

          if (idFields.length === 1) {
            lines.push(
              `${padding}    ret${this.wrap(prop.name)} = new PolymorphicRef(${this.propName(discriminatorField)}, ${this.propName(idFields[0])});`,
            );
          } else {
            lines.push(
              `${padding}    ret${this.wrap(prop.name)} = new PolymorphicRef(${this.propName(discriminatorField)}, [${idFields.map(f => this.propName(f)).join(', ')}]);`,
            );
          }

          lines.push(...prop.fieldNames.map(field => `${padding}    ${this.propName(field, 'mapped')} = true;`));
          lines.push(
            `${padding}  } else if (${prop.fieldNames.map(field => `${this.propName(field)} == null`).join(' && ')}) {\n${padding}    ret${this.wrap(prop.name)} = null;`,
          );
          lines.push(...prop.fieldNames.map(field => `${padding}    ${this.propName(field, 'mapped')} = true;`), '  }');
          continue;
        }

        if (prop.targetMeta && prop.fieldNames.length > 1) {
          lines.push(
            `${padding}  if (${prop.fieldNames.map(field => `typeof ${this.propName(field)} === 'undefined'`).join(' && ')}) {`,
          );
          lines.push(
            `${padding}  } else if (${prop.fieldNames.map(field => `${this.propName(field)} != null`).join(' && ')}) {`,
          );
          lines.push(`${padding}    ret${this.wrap(prop.name)} = ${this.createCompositeKeyArray(prop)};`);
          lines.push(...prop.fieldNames.map(field => `${padding}    ${this.propName(field, 'mapped')} = true;`));
          lines.push(
            `${padding}  } else if (${prop.fieldNames.map(field => `${this.propName(field)} == null`).join(' && ')}) {\n${padding}    ret${this.wrap(prop.name)} = null;`,
          );
          lines.push(...prop.fieldNames.map(field => `${padding}    ${this.propName(field, 'mapped')} = true;`), '  }');
          continue;
        }

        if (prop.embedded && (meta.embeddable || meta.properties[prop.embedded[0]].object)) {
          continue;
        }

        let defined = `typeof ${this.propName(prop.fieldNames[0])} !== 'undefined'`;

        // STI subtypes with conflicting columns share the property, so another subtype's null column must not override it
        if (prop.renamedFrom) {
          lines.push(`${padding}  ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          defined = `${this.propName(prop.fieldNames[0])} != null`;

          const sharesColumn = meta.props.some(
            p => p !== prop && p.name === prop.name && p.fieldNames?.[0] === prop.fieldNames[0],
          );

          // hydrators expect mapped embeddable keys, so a shared object embeddable is mapped only for its own subtypes
          if (sharesColumn && prop.kind === ReferenceKind.EMBEDDED && prop.object && meta.discriminatorMap) {
            const owners = Object.entries(meta.discriminatorMap)
              .filter(([, cls]) => this.#metadata.find(cls)?.properties[prop.name]?.targetMeta === prop.targetMeta)
              .map(([value]) => `${this.propName(meta.discriminatorColumn!)} == ${JSON.stringify(value)}`);
            defined += ` && (${owners.join(' || ')})`;
          } else if (sharesColumn) {
            // a column shared with a differently typed subtype is left for each subtype's hydrator to convert
            lines.push(`${padding}  if (${defined}) {`);
            lines.push(`${padding}    ret${this.wrap(prop.name)} = ${this.propName(prop.fieldNames[0])};`);
            lines.push(`${padding}  }`);
            continue;
          }
        }

        if (prop.runtimeType === 'boolean') {
          lines.push(`${padding}  if (${defined}) {`);
          lines.push(
            `${padding}    ret${this.wrap(prop.name)} = ${this.propName(prop.fieldNames[0])} == null ? ${this.propName(prop.fieldNames[0])} : !!${this.propName(prop.fieldNames[0])};`,
          );
          lines.push(`${padding}    ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          lines.push(`${padding}  }`);
        } else if (prop.runtimeType === 'Date' && !this.#platform.isNumericProperty(prop)) {
          lines.push(`${padding}  if (${defined}) {`);
          context.set('parseDate', (value: string | number) => this.#platform.parseDate(value as string));
          parseDate('ret' + this.wrap(prop.name), this.propName(prop.fieldNames[0]), padding);
          lines.push(`${padding}    ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          lines.push(`${padding}  }`);
        } else if (prop.customType instanceof DateType) {
          // tedious returns DATE columns as `Date`, map them to the string the entity holds, so the snapshot matches it
          context.set('convertDateToJSValue', (value: string | Date) => this.#platform.convertDateToJSValue(value));
          lines.push(`${padding}  if (${defined}) {`);
          lines.push(
            `${padding}    ret${this.wrap(prop.name)} = ${this.propName(prop.fieldNames[0])} instanceof Date ? convertDateToJSValue(${this.propName(prop.fieldNames[0])}) : ${this.propName(prop.fieldNames[0])};`,
          );
          lines.push(`${padding}    ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          lines.push(`${padding}  }`);
        } else if (prop.kind === ReferenceKind.EMBEDDED && (prop.object || meta.embeddable)) {
          const idx = this.#tmpIndex++;
          context.set(`mapEmbeddedResult_${idx}`, (data: Dictionary) => {
            const item = parseJsonSafe(data);

            if (Array.isArray(item)) {
              return item.map(row => (row == null ? row : this.getResultMapper(prop.targetMeta!)(row)));
            }

            return item == null ? item : this.getResultMapper(prop.targetMeta!)(item);
          });
          lines.push(`${padding}  if (${defined}) {`);
          lines.push(
            `${padding}    ret${this.wrap(prop.name)} = ${this.propName(prop.fieldNames[0])} == null ? ${this.propName(prop.fieldNames[0])} : mapEmbeddedResult_${idx}(${this.propName(prop.fieldNames[0])});`,
          );
          lines.push(`${padding}    ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          lines.push(`${padding}  }`);
        } else if (prop.kind !== ReferenceKind.EMBEDDED) {
          lines.push(`${padding}  if (${defined}) {`);
          lines.push(`${padding}    ret${this.wrap(prop.name)} = ${this.propName(prop.fieldNames[0])};`);
          lines.push(`${padding}    ${this.propName(prop.fieldNames[0], 'mapped')} = true;`);
          lines.push(`${padding}  }`);
        }
      }
    };

    if (meta.polymorphs && meta.discriminatorColumn) {
      for (const polymorph of meta.polymorphs) {
        const first = polymorph === meta.polymorphs[0];
        lines.push(
          `  ${first ? '' : 'else '}if (${this.propName(meta.discriminatorColumn)} == '${polymorph.discriminatorValue}') {`,
        );
        mapEntityProperties(polymorph, '  ');
        lines.push(`  }`);
      }

      lines.push(`  else {`);
      mapEntityProperties(meta, '  ');
      lines.push(`  }`);
    } else {
      mapEntityProperties(meta);
    }

    // pass through any unmapped columns (e.g. extra selections or virtual props). for embeddables we restrict
    // this to declared keys, otherwise JSON keys not part of the schema leak into the original data while
    // hydration drops them from the entity, diverging the snapshot and triggering spurious updates.
    let knownKeysGuard = '';

    if (meta.embeddable) {
      const knownKeys = new Set<string>();
      for (const m of meta.polymorphs?.length ? meta.polymorphs : [meta]) {
        for (const prop of m.props) {
          knownKeys.add(prop.name);

          if (prop.embedded) {
            knownKeys.add(prop.embedded[1]);
          }

          prop.fieldNames?.forEach(field => knownKeys.add(field));
        }
      }

      context.set('knownKeys', knownKeys);
      knownKeysGuard = ' && knownKeys.has(k)';
    }

    lines.push(
      `  for (let k in result) { if (Object.hasOwn(result, k) && !mapped[k] && ret[k] === undefined${knownKeysGuard}) ret[k] = result[k]; }`,
    );

    const code =
      `// compiled mapper for entity ${meta.className}\n` +
      `return function(result) {\n  const ret = {};\n${lines.join('\n')}\n  return ret;\n}`;
    const fnKey = `resultMapper-${meta.compiledName}`;
    const resultMapper = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#mappers.set(meta, resultMapper);

    return resultMapper;
  }

  private getPropertyCondition(path: string[]): string {
    const parts = path.slice(); // copy first

    if (parts.length > 1) {
      parts.pop();
    }

    let tail = '';

    return parts
      .map(k => {
        if (/^\[idx_\d+]$/.exec(k)) {
          tail += k;
          return '';
        }

        const mapped = `typeof entity${tail ? '.' + tail : ''}${this.wrap(k)} !== 'undefined'`;
        tail += tail ? '.' + k : k;

        return mapped;
      })
      .filter(k => k)
      .join(' && ');
  }

  private getEmbeddedArrayPropertySnapshot<T>(
    meta: EntityMetadata<T>,
    prop: EntityProperty<T>,
    context: Map<string, any>,
    level: number,
    path: string[],
    dataKey: string,
  ): string {
    const entityKey = path.map(k => this.wrap(k)).join('');
    const ret: string[] = [];
    const padding = ' '.repeat(level * 2);
    const idx = this.#tmpIndex++;

    ret.push(`${padding}if (entity${entityKey} === null) ret${dataKey} = null;`);
    ret.push(`${padding}if (Array.isArray(entity${entityKey})) {`);
    ret.push(`${padding}  ret${dataKey} = [];`);
    ret.push(`${padding}  entity${entityKey}.forEach((_, idx_${idx}) => {`);
    ret.push(
      this.getEmbeddedPropertySnapshot(
        meta,
        prop,
        context,
        level + 2,
        [...path, `[idx_${idx}]`],
        `${dataKey}[idx_${idx}]`,
        true,
      ),
    );
    ret.push(`${padding}  });`);

    if (this.shouldSerialize(prop, dataKey)) {
      ret.push(`${padding}  ret${dataKey} = cloneEmbeddable(ret${dataKey});`);
    }

    ret.push(`${padding}}`);

    return ret.join('\n');
  }

  /**
   * we need to serialize only object embeddables, and only the top level ones, so root object embeddable
   * properties and first child nested object embeddables with inlined parent
   */
  private shouldSerialize(prop: EntityProperty, dataKey: string): boolean {
    dataKey = dataKey.replace(/^\./, '');
    const contains = (str: string, re: RegExp) => (str.match(re) || []).length > 0;
    const a = contains(dataKey, /\./g);
    const b = contains(dataKey, /\[idx_/g);

    return !!prop.object && !a && !b;
  }

  private getEmbeddedPropertySnapshot<T>(
    meta: EntityMetadata<T>,
    prop: EntityProperty<T>,
    context: Map<string, any>,
    level: number,
    path: string[],
    dataKey: string,
    object = prop.object,
  ): string {
    const padding = ' '.repeat(level * 2);
    const nullCond = `entity${path.map(k => this.wrap(k)).join('')} === null`;
    let ret = level === 1 ? '' : '\n';

    if (object) {
      ret += `${padding}if (${nullCond}) ret${dataKey} = null;\n`;
    } else {
      ret += `${padding}if (${nullCond}) {\n`;
      ret +=
        this.getInlineEmbeddedNullLines(meta, prop.name, padding, dataKey, !!(meta.embeddable || prop.object)).join(
          '\n',
        ) + `\n`;
      ret += `${padding}}\n`;
    }

    const cond = `entity${path.map(k => this.wrap(k)).join('')} != null`;
    ret += `${padding}if (${cond}) {\n`;

    if (object) {
      ret += `${padding}  ret${dataKey} = {};\n`;
    }

    function shouldProcessCustomType(childProp: EntityProperty) {
      if (!childProp.customType) {
        return false;
      }

      if (childProp.customType instanceof JsonType) {
        return !prop.object;
      }

      return true;
    }

    // a same-named property of a different kind in another polymorphic variant applies only to its own variants
    const guard = (childProp: EntityProperty<T>, code: string) => {
      const variants = prop.targetMeta?.polymorphs?.filter(m => m.properties[childProp.embedded![1]]) ?? [];
      const owners = variants.filter(m => Utils.isSameKind(m.properties[childProp.embedded![1]], childProp));

      if (owners.length === variants.length) {
        return code;
      }

      const discriminator = `entity${[...path, prop.targetMeta!.discriminatorColumn!].map(k => this.wrap(k)).join('')}`;
      const conds = owners.map(m => `${discriminator} == ${JSON.stringify(m.discriminatorValue)}`);
      return `${padding}  if (${conds.join(' || ')}) {\n${code}\n${padding}  }`;
    };
    const childProps = meta.props.filter(
      p =>
        p.embedded?.[0] === prop.name &&
        // object for JSON embeddable
        (p.object || p.persist !== false),
    );

    ret +=
      childProps
        .map(childProp => {
          const childDataKey =
            meta.embeddable || prop.object ? dataKey + this.wrap(childProp.embedded![1]) : this.wrap(childProp.name);
          const childSource = childProp.blindIndexOf
            ? meta.properties[childProp.blindIndexOf].embedded![1]
            : childProp.embedded![1];
          const childEntityKey = [...path, childSource].map(k => this.wrap(k)).join('');
          const childOwner = this.usesOwner(childProp) ? `, entity${path.map(k => this.wrap(k)).join('')}` : '';
          const childCond = `typeof entity${childEntityKey} !== 'undefined'`;

          if (childProp.kind === ReferenceKind.EMBEDDED) {
            return this.getPropertySnapshot(
              meta,
              childProp,
              context,
              childDataKey,
              childEntityKey,
              [...path, childProp.embedded![1]],
              level + 1,
              prop.object,
            );
          }

          if (childProp.kind !== ReferenceKind.SCALAR) {
            return this.getPropertySnapshot(
              meta,
              childProp,
              context,
              childDataKey,
              childEntityKey,
              [...path, childProp.embedded![1]],
              level,
              prop.object,
            )
              .split('\n')
              .map(l => padding + l)
              .join('\n');
          }

          if (shouldProcessCustomType(childProp)) {
            const convertorKey = this.registerCustomType(childProp, context);

            if (
              ['number', 'string', 'boolean', 'bigint'].includes(childProp.customType!.compareAsType().toLowerCase())
            ) {
              return `${padding}  if (${childCond}) ret${childDataKey} = convertToDatabaseValue_${convertorKey}(entity${childEntityKey}${childOwner});`;
            }

            return `${padding}  if (${childCond}) ret${childDataKey} = clone(convertToDatabaseValue_${convertorKey}(entity${childEntityKey}));`;
          }

          return `${padding}  if (${childCond}) ret${childDataKey} = clone(entity${childEntityKey});`;
        })
        .map((code, i) => guard(childProps[i], code))
        .join('\n') + `\n`;

    if (this.shouldSerialize(prop, dataKey)) {
      return `${ret + padding}  ret${dataKey} = cloneEmbeddable(ret${dataKey});\n${padding}}`;
    }

    return `${ret}${padding}}`;
  }

  private getInlineEmbeddedNullLines<T>(
    meta: EntityMetadata<T>,
    parentName: string,
    padding: string,
    dataKey: string,
    useEmbeddedKey: boolean,
  ): string[] {
    return meta.props
      .filter(p => p.embedded?.[0] === parentName && (p.object || p.persist !== false))
      .flatMap(childProp => {
        const childDataKey = useEmbeddedKey ? dataKey + this.wrap(childProp.embedded![1]) : this.wrap(childProp.name);

        if (childProp.kind === ReferenceKind.EMBEDDED && !childProp.object) {
          return this.getInlineEmbeddedNullLines(meta, childProp.name, padding, childDataKey, useEmbeddedKey);
        }

        return [`${padding}  ret${childDataKey} = null;`];
      });
  }

  /** Encrypted values and their blind indexes are remembered for the object that holds them. */
  private usesOwner(prop: EntityProperty<any>): boolean {
    return prop.customType instanceof EncryptedType || prop.customType instanceof BlindIndexType;
  }

  private registerCustomType<T>(prop: EntityProperty<T>, context: Map<string, any>) {
    const convertorKey = this.safeKey(prop.name);
    const type = prop.customType!;
    context.set(`convertToDatabaseValue_${convertorKey}`, (val: any, owner?: unknown) => {
      /* v8 ignore next */
      if (Raw.isKnownFragment(val)) {
        return val;
      }

      // the owner lets an unchanged value keep its ciphertext, otherwise it would differ on every call
      if (type instanceof EncryptedType) {
        return type.encryptFor(owner, val);
      }

      if (type instanceof BlindIndexType) {
        return type.source.blindIndexFor(owner, val);
      }

      return type.convertToDatabaseValue(val, this.#platform, { mode: 'serialization' });
    });

    return convertorKey;
  }

  private getPropertySnapshot<T>(
    meta: EntityMetadata<T>,
    prop: EntityProperty<T>,
    context: Map<string, any>,
    dataKey: string,
    entityKey: string,
    path: string[],
    level = 1,
    object?: boolean,
  ): string {
    const unwrap = prop.ref ? '?.unwrap()' : '';
    let condition = this.getPropertyCondition(path);

    // a getter may dereference state that only exists once hydrated, so when snapshotting an
    // unhydrated reference we short-circuit the read behind the initialized check
    if (prop.getter && !prop.setter && path.length === 1) {
      condition = `entity.__helper.__initialized && ${condition}`;
    }

    let ret = `  if (${condition}`;

    if (prop.lazy && prop.ref) {
      ret += ` && entity${path.map(k => this.wrap(k)).join('')}?.isInitialized()`;
    }

    ret += `) {\n`;

    if (!prop.array && ['number', 'string', 'boolean'].includes(prop.type.toLowerCase())) {
      return ret + `    ret${dataKey} = entity${entityKey}${unwrap};\n  }\n`;
    }

    if (prop.kind === ReferenceKind.EMBEDDED) {
      if (prop.array) {
        return this.getEmbeddedArrayPropertySnapshot(meta, prop, context, level, path, dataKey) + '\n';
      }

      return this.getEmbeddedPropertySnapshot(meta, prop, context, level, path, dataKey, object) + '\n';
    }

    if (prop.kind === ReferenceKind.ONE_TO_ONE || prop.kind === ReferenceKind.MANY_TO_ONE) {
      if (prop.mapToPk) {
        if (prop.customType) {
          const convertorKey = this.registerCustomType(prop, context);
          ret += `    ret${dataKey} = convertToDatabaseValue_${convertorKey}(entity${entityKey});\n`;
        } else {
          ret += `    ret${dataKey} = entity${entityKey};\n`;
        }
      } else if (prop.polymorphic) {
        const discriminatorMapKey = `discriminatorMapReverse_${this.safeKey(prop.name)}`;
        const reverseMap = new Map<Function, string>();

        for (const [key, value] of Object.entries(prop.discriminatorMap!)) {
          reverseMap.set(value as Function, key);
        }

        context.set(discriminatorMapKey, reverseMap);
        this.setToArrayHelper(context);
        context.set('EntityIdentifier', EntityIdentifier);
        context.set('PolymorphicRef', PolymorphicRef);

        ret += `    if (entity${entityKey} === null) {\n`;
        ret += `      ret${dataKey} = null;\n`;
        ret += `    } else if (typeof entity${entityKey} !== 'undefined') {\n`;
        ret += `      const val${level} = entity${entityKey}${unwrap};\n`;
        // walk up the prototype chain so TPT subclasses resolve to their root's discriminator
        ret += `      let __cls${level} = val${level}?.constructor;\n`;
        ret += `      let discriminator;\n`;
        ret += `      while (__cls${level} != null) {\n`;
        ret += `        discriminator = ${discriminatorMapKey}.get(__cls${level});\n`;
        ret += `        if (discriminator !== undefined) break;\n`;
        ret += `        __cls${level} = Object.getPrototypeOf(__cls${level});\n`;
        ret += `      }\n`;
        if (prop.targetKey) {
          // the FK holds the `targetKey` value in the format of the actual target's column
          const targetKeyValueKey = `targetKeyValue_${this.safeKey(prop.name)}`;
          context.set(targetKeyValueKey, (val: AnyEntity) => EntityHelper.getForeignKeyValue(val, prop, val.__meta!));
          ret += `      const pk = ${targetKeyValueKey}(val${level});\n`;
        } else {
          ret += `      const pk = val${level}?.__helper?.__identifier && !val${level}?.__helper?.hasPrimaryKey()\n`;
          ret += `        ? val${level}.__helper.__identifier\n`;
          ret += `        : toArray(val${level}?.__helper?.getPrimaryKey(true));\n`;
        }
        ret += `      ret${dataKey} = new PolymorphicRef(discriminator, pk);\n`;
        ret += `    }\n`;
      } else if (prop.targetKey) {
        // When targetKey is set, extract that property value instead of the PK
        const targetProp = prop.targetMeta?.properties[prop.targetKey];
        // `wrap()` yields `.name` or `['name']`, optional chaining needs the dot in both forms
        const targetAccess = `?${this.wrap(prop.targetKey).replace(/^\[/, '.[')}`;
        ret += `    if (entity${entityKey} === null) {\n`;
        ret += `      ret${dataKey} = null;\n`;
        ret += `    } else if (typeof entity${entityKey} !== 'undefined') {\n`;
        ret += `      const val${level} = entity${entityKey}${unwrap};\n`;

        if (targetProp?.customType) {
          // keyed by the relation name to avoid clashing with a same-named owner prop, the relation itself lacks the custom type with an explicit `columnType`
          const convertorKey = this.registerCustomType({ ...prop, customType: targetProp.customType }, context);
          ret += `      ret${dataKey} = convertToDatabaseValue_${convertorKey}(val${level}${targetAccess});\n`;
        } else {
          ret += `      ret${dataKey} = val${level}${targetAccess};\n`;
        }

        ret += `    }\n`;
      } else {
        this.setToArrayHelper(context);
        context.set('EntityIdentifier', EntityIdentifier);
        ret += `    if (entity${entityKey} === null) {\n`;
        ret += `      ret${dataKey} = null;\n`;
        ret += `    } else if (entity${entityKey}?.__helper.__identifier && !entity${entityKey}.__helper.hasPrimaryKey()) {\n`;
        ret += `      ret${dataKey} = entity${entityKey}?.__helper.__identifier;\n`;
        ret += `    } else if (typeof entity${entityKey} !== 'undefined') {\n`;
        ret += `      ret${dataKey} = toArray(entity${entityKey}.__helper.getPrimaryKey(true));\n`;
        ret += `    }\n`;
      }

      return ret + '  }\n';
    }

    if (prop.customType) {
      const convertorKey = this.registerCustomType(prop, context);

      if (['number', 'string', 'boolean', 'bigint'].includes(prop.customType.compareAsType().toLowerCase())) {
        const owner = this.usesOwner(prop)
          ? `, entity${path
              .slice(0, -1)
              .map(k => this.wrap(k))
              .join('')}`
          : '';

        return (
          ret +
          `    ret${dataKey} = convertToDatabaseValue_${convertorKey}(entity${entityKey}${unwrap}${owner});\n  }\n`
        );
      }

      return (
        ret + `    ret${dataKey} = clone(convertToDatabaseValue_${convertorKey}(entity${entityKey}${unwrap}));\n  }\n`
      );
    }

    if (prop.runtimeType === 'Date') {
      context.set('processDateProperty', this.#platform.processDateProperty.bind(this.#platform));
      return ret + `    ret${dataKey} = clone(processDateProperty(entity${entityKey}${unwrap}));\n  }\n`;
    }

    return ret + `    ret${dataKey} = clone(entity${entityKey}${unwrap});\n  }\n`;
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getEntityComparator<T extends object>(entityName: EntityName<T>): Comparator<T> {
    const meta = this.#metadata.find<T>(entityName)!;
    const exists = this.#comparators.get(meta);

    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    context.set('compareArrays', compareArrays);
    context.set('compareBooleans', compareBooleans);
    context.set('compareBuffers', compareBuffers);
    context.set('compareObjects', compareObjects);
    context.set('equals', equals);

    for (const prop of meta.comparableProps) {
      lines.push(this.getPropertyComparator(prop, context));
    }

    // also compare 1:1 inverse sides, important for `factory.mergeData`
    lines.push(`if (options?.includeInverseSides) {`);

    for (const prop of meta.bidirectionalRelations) {
      if (prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner && prop.hydrate !== false) {
        lines.push(this.getPropertyComparator(prop, context));
      }
    }

    lines.push(`}`);

    const code =
      `// compiled comparator for entity ${meta.className}\n` +
      `return function(last, current, options) {\n  const diff = {};\n${lines.join('\n')}\n  return diff;\n}`;
    const fnKey = `comparator-${meta.compiledName}`;
    const comparator = Utils.createFunction(context, code, this.#config?.get('compiledFunctions'), fnKey);
    this.#comparators.set(meta, comparator);

    return comparator;
  }

  private getGenericComparator(prop: string, cond: string): string {
    return (
      `  if (current${prop} === null && last${prop} === undefined) {\n` +
      `    diff${prop} = current${prop};\n` +
      `  } else if (current${prop} == null && last${prop} == null) {\n\n` +
      `  } else if ((current${prop} != null && last${prop} == null) || (current${prop} == null && last${prop} != null)) {\n` +
      `    diff${prop} = current${prop};\n` +
      `  } else if (${cond}) {\n` +
      `    diff${prop} = current${prop};\n` +
      `  }\n`
    );
  }

  private getPropertyComparator<T>(prop: EntityProperty<T>, context: Map<string, any>): string {
    let type = prop.type.toLowerCase();

    if (prop.kind !== ReferenceKind.SCALAR && prop.kind !== ReferenceKind.EMBEDDED) {
      if (prop.polymorphic) {
        type = 'object';
      } else {
        const meta2 = prop.targetMeta!;

        if (meta2.primaryKeys.length > 1) {
          type = 'array';
        } else {
          type = meta2.getPrimaryProp().type.toLowerCase();
        }
      }
    }

    // a polymorphic relation is snapshotted as a `PolymorphicRef`, regardless of the custom type of its target PKs
    if (prop.customType && !prop.polymorphic) {
      if (prop.customType.compareValues) {
        const idx = this.#tmpIndex++;
        context.set(`compareValues_${idx}`, (a: unknown, b: unknown) => {
          if (Raw.isKnownFragment(a) || Raw.isKnownFragment(b)) {
            return Raw.getKnownFragment(a) === Raw.getKnownFragment(b);
          }

          return prop.customType!.compareValues!(a, b);
        });
        return this.getGenericComparator(
          this.wrap(prop.name),
          `!compareValues_${idx}(last${this.wrap(prop.name)}, current${this.wrap(prop.name)})`,
        );
      }

      type = prop.customType.compareAsType().toLowerCase();
    }

    if (type.endsWith('[]')) {
      type = 'array';
    }

    if (['string', 'number', 'bigint'].includes(type)) {
      return this.getGenericComparator(
        this.wrap(prop.name),
        `last${this.wrap(prop.name)} !== current${this.wrap(prop.name)}`,
      );
    }

    if (type === 'boolean') {
      return this.getGenericComparator(
        this.wrap(prop.name),
        `!compareBooleans(last${this.wrap(prop.name)}, current${this.wrap(prop.name)})`,
      );
    }

    if (['array'].includes(type) || type.endsWith('[]')) {
      return this.getGenericComparator(
        this.wrap(prop.name),
        `!compareArrays(last${this.wrap(prop.name)}, current${this.wrap(prop.name)})`,
      );
    }

    if (['buffer', 'uint8array'].includes(type)) {
      return this.getGenericComparator(
        this.wrap(prop.name),
        `!compareBuffers(last${this.wrap(prop.name)}, current${this.wrap(prop.name)})`,
      );
    }

    if (type === 'date') {
      return this.getGenericComparator(
        this.wrap(prop.name),
        `last${this.wrap(prop.name)}.valueOf() !== current${this.wrap(prop.name)}.valueOf()`,
      );
    }

    if (type === 'objectid') {
      // We might be comparing PK to object, in case we compare with cached data of populated entity
      // in such case we just ignore the comparison and fallback to `equals()` (which will still mark
      // it as not equal as we compare PK to plain object).
      const cond = `last${this.wrap(prop.name)}.toHexString?.() !== current${this.wrap(prop.name)}.toHexString?.()`;
      return this.getGenericComparator(this.wrap(prop.name), cond);
    }

    return this.getGenericComparator(
      this.wrap(prop.name),
      `!equals(last${this.wrap(prop.name)}, current${this.wrap(prop.name)})`,
    );
  }

  private wrap(key: string): string {
    if (/^\[idx_\d+]$/.exec(key)) {
      return key;
    }

    return /^\w+$/.exec(key) ? `.${key}` : `[${this.quote(key)}]`;
  }

  /** Renders a key as a single-quoted JS string literal, safe to embed in generated code. */
  private quote(key: string): string {
    return `'${key.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  }

  /** Renders a key as an object literal key, quoted unless it is a plain identifier. */
  private objectKey(key: string): string {
    return /^\w+$/.exec(key) ? key : this.quote(key);
  }

  private safeKey(key: string): string {
    return key.replace(/\W/g, '_');
  }

  /**
   * Sets the toArray helper in the context if not already set.
   * Used for converting composite PKs to arrays.
   */
  private setToArrayHelper(context: Map<string, any>): void {
    if (context.has('toArray')) {
      return;
    }

    const toArray = (val: unknown): unknown => {
      if (Utils.isPlainObject(val)) {
        return Object.values(val).map(v => toArray(v));
      }
      return val;
    };

    context.set('toArray', toArray);
  }

  /**
   * perf: used to generate list of comparable properties during discovery, so we speed up the runtime comparison
   */
  static isComparable<T>(prop: EntityProperty<T>, root: EntityMetadata): boolean {
    const virtual = prop.persist === false || (prop.generated && !prop.primary);
    const inverse = prop.kind === ReferenceKind.ONE_TO_ONE && !prop.owner;
    const discriminator = prop.name === root.discriminatorColumn;
    const collection = prop.kind === ReferenceKind.ONE_TO_MANY || prop.kind === ReferenceKind.MANY_TO_MANY;

    return !virtual && !collection && !inverse && !discriminator && !prop.version;
  }
}
