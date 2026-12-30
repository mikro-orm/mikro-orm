import type { EntityData, EntityMetadata, EntityName, EntityProperty } from '../typings.js';
import { Hydrator } from './Hydrator.js';
import { Collection } from '../entity/Collection.js';
import { Reference, ScalarReference } from '../entity/Reference.js';
import { EntityHelper } from '../entity/EntityHelper.js';
import { PolymorphicRef } from '../entity/PolymorphicRef.js';
import { parseJsonSafe, Utils } from '../utils/Utils.js';
import { ReferenceKind } from '../enums.js';
import type { EntityFactory } from '../entity/EntityFactory.js';
import { Raw } from '../utils/RawQueryFragment.js';
import { ValidationError } from '../errors.js';
import { EncryptedType } from '../encryption/EncryptedType.js';

type EntityHydrator<T extends object> = (
  entity: T,
  data: EntityData<T>,
  factory: EntityFactory,
  newEntity: boolean,
  convertCustomTypes: boolean,
  schema?: string,
  parentSchema?: string,
  normalizeAccessors?: boolean,
) => void;

/** @internal JIT-compiled hydrator that converts raw database rows into entity instances with optimized generated code. */
export class ObjectHydrator extends Hydrator {
  // keyed by type and `normalizeAccessors` without building a string key on every lookup
  readonly #hydrators = {
    full: { normalized: new Map<EntityName, EntityHydrator<any>>(), raw: new Map<EntityName, EntityHydrator<any>>() },
    reference: {
      normalized: new Map<EntityName, EntityHydrator<any>>(),
      raw: new Map<EntityName, EntityHydrator<any>>(),
    },
  };

  #tmpIndex = 0;

  /**
   * @inheritDoc
   */
  override hydrate<T extends object>(
    entity: T,
    meta: EntityMetadata<T>,
    data: EntityData<T>,
    factory: EntityFactory,
    type: 'full' | 'reference',
    newEntity = false,
    convertCustomTypes = false,
    schema?: string,
    parentSchema?: string,
    normalizeAccessors?: boolean,
  ): void {
    const hydrate = this.getEntityHydrator(meta, type, normalizeAccessors);
    Utils.callCompiledFunction(
      hydrate,
      entity,
      data,
      factory,
      newEntity,
      convertCustomTypes,
      schema,
      parentSchema,
      normalizeAccessors,
    );
  }

  /**
   * @inheritDoc
   */
  override hydrateReference<T extends object>(
    entity: T,
    meta: EntityMetadata<T>,
    data: EntityData<T>,
    factory: EntityFactory,
    convertCustomTypes = false,
    schema?: string,
    parentSchema?: string,
    normalizeAccessors?: boolean,
  ): void {
    const hydrate = this.getEntityHydrator(meta, 'reference', normalizeAccessors);
    Utils.callCompiledFunction(
      hydrate,
      entity,
      data,
      factory,
      false,
      convertCustomTypes,
      schema,
      parentSchema,
      normalizeAccessors,
    );
  }

  /**
   * @internal Highly performance-sensitive method.
   */
  getEntityHydrator<T extends object>(
    meta: EntityMetadata<T>,
    type: 'full' | 'reference',
    normalizeAccessors = false,
  ): EntityHydrator<T> {
    const cache = this.#hydrators[type][normalizeAccessors ? 'normalized' : 'raw'];
    const exists = cache.get(meta.class);

    if (exists) {
      return exists;
    }

    const lines: string[] = [];
    const context = new Map<string, any>();
    const props = this.getProperties(meta, type);
    const forceUndefined = meta.forceUndefined ?? this.config.get('forceUndefined');
    const nullVal = forceUndefined ? 'undefined' : 'null';
    context.set('isPrimaryKey', Utils.isPrimaryKey);
    context.set('isEntity', EntityHelper.isEntity);
    context.set('isScalarReference', ScalarReference.isScalarReference);
    context.set('Collection', Collection);
    context.set('Reference', Reference);
    context.set('PolymorphicRef', PolymorphicRef);
    context.set('ValidationError', ValidationError);

    const registerCustomType = <T>(
      prop: EntityProperty<T>,
      convertorKey: string,
      method: 'convertToDatabaseValue' | 'convertToJSValue',
      context: Map<string, any>,
    ) => {
      context.set(`${method}_${convertorKey}`, (val: any, owner?: unknown) => {
        /* v8 ignore next */
        if (Raw.isKnownFragment(val)) {
          return val;
        }

        // remember the ciphertext the value was loaded with, so it is reused while the value stays the same
        if (method === 'convertToJSValue' && prop.customType instanceof EncryptedType) {
          return prop.customType.decryptFor(owner, val);
        }

        return prop.customType![method](val, this.platform, { mode: 'serialization' });
      });

      return convertorKey;
    };

    const hydrateScalar = (prop: EntityProperty<T>, path: string[], dataKey: string): string[] => {
      const entityKey = path.map(k => this.wrap(k)).join('');
      const tz = this.platform.getTimezone();
      const convertorKey = path
        .filter(k => !/\[idx_\d+]/.exec(k))
        .map(k => this.safeKey(k))
        .join('_');
      const ret: string[] = [];
      const idx = this.#tmpIndex++;

      if (prop.getter && !prop.setter && prop.persist === false) {
        return [];
      }

      if (prop.ref) {
        context.set('ScalarReference', ScalarReference);
        ret.push(`  const oldValue_${idx} = entity${entityKey};`);
      }

      ret.push(`  if (data${dataKey} === null) {`);
      if (prop.ref) {
        ret.push(`    entity${entityKey} = new ScalarReference();`);
        ret.push(`    entity${entityKey}.bind(entity, ${this.quote(prop.name)});`);
        ret.push(`    entity${entityKey}.set(${nullVal});`);
      } else {
        ret.push(`    entity${entityKey} = ${nullVal};`);
      }
      ret.push(`  } else if (typeof data${dataKey} !== 'undefined') {`);

      if (prop.customType) {
        registerCustomType(prop, convertorKey, 'convertToJSValue', context);
        registerCustomType(prop, convertorKey, 'convertToDatabaseValue', context);

        // an encrypted value is remembered for the object that holds it
        const owner =
          prop.customType instanceof EncryptedType
            ? `, entity${path
                .slice(0, -1)
                .map(k => this.wrap(k))
                .join('')}`
            : '';

        ret.push(
          `    if (convertCustomTypes) {`,
          `      const value = convertToJSValue_${convertorKey}(data${dataKey}${owner});`,
        );

        if (prop.customType.ensureComparable(meta, prop)) {
          ret.push(`      data${dataKey} = convertToDatabaseValue_${convertorKey}(value);`);
        }

        ret.push(
          `      entity${entityKey} = value;`,
          `    } else {`,
          `      entity${entityKey} = data${dataKey};`,
          `    }`,
        );
      } else if (prop.runtimeType === 'boolean') {
        ret.push(`    entity${entityKey} = !!data${dataKey};`);
      } else if (prop.formula && prop.runtimeType === 'number') {
        // drivers can return numeric expressions as strings, e.g. `count(*)` is a bigint in postgres
        ret.push(`    entity${entityKey} = Number(data${dataKey});`);
      } else if (prop.runtimeType === 'Date' && !this.platform.isNumericProperty(prop)) {
        ret.push(`    if (data${dataKey} instanceof Date) {`);
        ret.push(`      entity${entityKey} = data${dataKey};`);

        if (!tz || tz === 'local') {
          ret.push(`    } else {`);
          ret.push(`      entity${entityKey} = new Date(data${dataKey});`);
        } else {
          ret.push(
            `    } else if (typeof data${dataKey} === 'number' || data${dataKey}.includes('+') || data${dataKey}.lastIndexOf('-') > 10 || data${dataKey}.endsWith('Z')) {`,
          );
          ret.push(`      entity${entityKey} = new Date(data${dataKey});`);
          ret.push(`    } else {`);
          ret.push(`      entity${entityKey} = new Date(data${dataKey} + '${tz}');`);
        }

        ret.push(`    }`);
      } else {
        ret.push(`    entity${entityKey} = data${dataKey};`);
      }

      if (prop.ref) {
        ret.push(
          `    const value = isScalarReference(entity${entityKey}) ? entity${entityKey}.unwrap() : entity${entityKey};`,
        );
        ret.push(`    entity${entityKey} = oldValue_${idx} ?? new ScalarReference(value);`);
        ret.push(`    entity${entityKey}.bind(entity, ${this.quote(prop.name)});`);
        ret.push(`    entity${entityKey}.set(value);`);
      }

      ret.push(`  }`);

      if (prop.ref) {
        ret.push(`  if (!entity${entityKey}) {`);
        ret.push(`    entity${entityKey} = new ScalarReference();`);
        ret.push(`    entity${entityKey}.bind(entity, ${this.quote(prop.name)});`);
        ret.push(`  }`);
      }

      return ret;
    };

    const hydrateToOne = (prop: EntityProperty, dataKey: string, entityKey: string) => {
      const ret: string[] = [];

      const method = type === 'reference' ? 'createReference' : 'create';
      ret.push(`  if (data${dataKey} === null) {\n    entity${entityKey} = ${nullVal};`);
      ret.push(`  } else if (typeof data${dataKey} !== 'undefined') {`);

      // For polymorphic: instanceof check; for regular: isPrimaryKey() check
      const pkCheck = prop.polymorphic
        ? `data${dataKey} instanceof PolymorphicRef`
        : `isPrimaryKey(data${dataKey}, true)`;
      ret.push(`    if (${pkCheck}) {`);

      // When targetKey is set, pass the key option to createReference so it uses the alternate key
      const keyOption = prop.targetKey ? `, key: ${this.quote(prop.targetKey)}` : '';

      if (prop.polymorphic) {
        // For polymorphic: target class from discriminator map, PK from data.id
        const discriminatorMapKey = this.safeKey(`discriminatorMap_${prop.name}_${this.#tmpIndex++}`);
        context.set(discriminatorMapKey, prop.discriminatorMap);
        ret.push(`      const targetClass = ${discriminatorMapKey}[data${dataKey}.discriminator];`);
        ret.push(
          `      if (!targetClass) throw new ValidationError(\`Unknown discriminator value '\${data${dataKey}.discriminator}' for polymorphic relation '${prop.name}'. Valid values: \${Object.keys(${discriminatorMapKey}).join(', ')}\`);`,
        );
        if (prop.ref) {
          ret.push(
            `      entity${entityKey} = Reference.create(factory.createReference(targetClass, data${dataKey}.id, { merge: true, convertCustomTypes, normalizeAccessors, schema${keyOption} }));`,
          );
        } else {
          ret.push(
            `      entity${entityKey} = factory.createReference(targetClass, data${dataKey}.id, { merge: true, convertCustomTypes, normalizeAccessors, schema${keyOption} });`,
          );
        }
      } else {
        // For regular: fixed target class, PK is the data itself
        const targetKey = this.safeKey(`${prop.targetMeta!.tableName}_${this.#tmpIndex++}`);
        context.set(targetKey, prop.targetMeta!.class);
        if (prop.ref) {
          ret.push(
            `      entity${entityKey} = Reference.create(factory.createReference(${targetKey}, data${dataKey}, { merge: true, convertCustomTypes, normalizeAccessors, schema${keyOption} }));`,
          );
        } else {
          ret.push(
            `      entity${entityKey} = factory.createReference(${targetKey}, data${dataKey}, { merge: true, convertCustomTypes, normalizeAccessors, schema${keyOption} });`,
          );
        }
      }

      ret.push(`    } else if (data${dataKey} && typeof data${dataKey} === 'object') {`);

      // For full entity hydration, polymorphic needs to determine target class from entity itself
      let hydrateTargetExpr: string;
      if (prop.polymorphic) {
        hydrateTargetExpr = `data${dataKey}.constructor`;
      } else {
        const targetKey = this.safeKey(`${prop.targetMeta!.tableName}_${this.#tmpIndex++}`);
        context.set(targetKey, prop.targetMeta!.class);
        hydrateTargetExpr = targetKey;
      }

      if (prop.ref) {
        ret.push(
          `      entity${entityKey} = Reference.create(factory.${method}(${hydrateTargetExpr}, data${dataKey}, { initialized: true, merge: true, newEntity, convertCustomTypes, normalizeAccessors, schema }));`,
        );
      } else {
        ret.push(
          `      entity${entityKey} = factory.${method}(${hydrateTargetExpr}, data${dataKey}, { initialized: true, merge: true, newEntity, convertCustomTypes, normalizeAccessors, schema });`,
        );
      }

      ret.push(`    }`);
      ret.push(`  }`);

      if (prop.kind === ReferenceKind.ONE_TO_ONE) {
        const meta2 = this.metadata.get(prop.targetMeta!.class);
        const prop2 = meta2.properties[prop.inversedBy || prop.mappedBy];

        if (prop2 && !prop2.mapToPk) {
          ret.push(`  if (data${dataKey} && entity${entityKey} && !entity${entityKey}${this.wrap(prop2.name)}) {`);
          ret.push(
            `    entity${entityKey}${prop.ref ? '.unwrap()' : ''}${this.wrap(prop2.name)} = ${prop2.ref ? 'Reference.create(entity)' : 'entity'};`,
          );
          ret.push(`  }`);
        }
      }

      // propagation of a loaded relation is not a change, the FK goes straight to the snapshot of the owning side
      const prop2 = prop.targetMeta?.properties[prop.mappedBy];
      const owner = prop.owner ? prop : prop2;

      if ((prop.inversedBy || prop.mappedBy) && !prop.mapToPk && owner?.owner && !owner.mapToPk) {
        const ownerKey = this.safeKey(`prop_${owner.name}_${this.#tmpIndex++}`);
        context.set(ownerKey, owner);
        context.set('syncSnapshot', EntityHelper.syncSnapshot);
        ret.push(`  if (!newEntity && data${dataKey} != null && entity${entityKey}) {`);

        if (prop.owner) {
          ret.push(`    syncSnapshot(entity, ${ownerKey}, Reference.unwrapReference(entity${entityKey}));`);
        } else {
          ret.push(`    const target = Reference.unwrapReference(entity${entityKey});`);
          ret.push(`    if (Reference.unwrapReference(target${this.wrap(owner.name)}) === entity) {`);
          ret.push(`      syncSnapshot(target, ${ownerKey}, entity);`);
          ret.push(`    }`);
        }

        ret.push(`  }`);
      }

      if (prop.customType?.ensureComparable(meta, prop)) {
        registerCustomType(prop, this.safeKey(prop.name), 'convertToDatabaseValue', context);

        ret.push(`  if (data${dataKey} != null && typeof data${dataKey} !== 'object' && convertCustomTypes) {`);
        ret.push(
          `    data${dataKey} = convertToDatabaseValue_${this.safeKey(prop.name)}(entity${entityKey}.__helper.getTargetKeyValue(${prop.targetKey ? this.quote(prop.targetKey) : ''}));`,
        );
        ret.push(`  }`);
      }

      return ret;
    };

    const hydrateToMany = (prop: EntityProperty, dataKey: string, entityKey: string) => {
      const ret: string[] = [];

      ret.push(...this.createCollectionItemMapper(prop, context));
      ret.push(`  if (data${dataKey} && !Array.isArray(data${dataKey}) && typeof data${dataKey} === 'object') {`);
      ret.push(`    data${dataKey} = [data${dataKey}];`);
      ret.push(`  }`);
      ret.push(`  if (Array.isArray(data${dataKey})) {`);
      ret.push(
        `    const items = data${dataKey}.map(value => createCollectionItem_${this.safeKey(prop.name)}(value, entity));`,
      );
      ret.push(`    if (newEntity) {`);
      ret.push(`      Collection.create(entity, ${this.quote(prop.name)}, items, true).setDirty();`);
      ret.push(`    } else {`);
      // loaded items go through `hydrate()`, as `set()` would persist them and queue an auto-flush; the count stays unset, joined results can be filtered
      ret.push(
        `      Collection.create(entity, ${this.quote(prop.name)}, undefined, false).hydrate(items, true, false, false, false, true);`,
      );
      ret.push(`    }`);
      ret.push(`  } else if (!entity${entityKey} && data${dataKey} instanceof Collection) {`);
      ret.push(`    entity${entityKey} = data${dataKey};`);

      if (!this.platform.usesPivotTable() && prop.owner && prop.kind === ReferenceKind.MANY_TO_MANY) {
        ret.push(`  } else if (!entity${entityKey} && Array.isArray(data${dataKey})) {`);
        const items = this.platform.usesPivotTable() || !prop.owner ? 'undefined' : '[]';
        ret.push(
          `    const coll = Collection.create(entity, ${this.quote(prop.name)}, ${items}, !!data${dataKey} || newEntity);`,
        );
        ret.push(`    coll.setDirty(false);`);
      }

      ret.push(`  } else if (!entity${entityKey}) {`);
      ret.push(`    const coll = Collection.create(entity, ${this.quote(prop.name)}, undefined, newEntity);`);
      ret.push(`    coll.setDirty(false);`);
      ret.push(`  }`);

      return ret;
    };

    const registerEmbeddedPrototype = (prop: EntityProperty, path: string[]): void => {
      const convertorKey = path
        .filter(k => !/\[idx_\d+]/.exec(k))
        .map(k => this.safeKey(k))
        .join('_');

      if (prop.targetMeta?.polymorphs) {
        prop.targetMeta.polymorphs.forEach(meta => {
          context.set(`prototype_${convertorKey}_${meta.className}`, meta.prototype);
        });
      } else {
        context.set(`prototype_${convertorKey}`, prop.embeddable.prototype);
      }
    };

    const parseObjectEmbeddable = (prop: EntityProperty, dataKey: string, ret: string[]): void => {
      if (!this.platform.convertsJsonAutomatically() && (prop.object || prop.array)) {
        context.set('parseJsonSafe', parseJsonSafe);
        ret.push(
          `  if (typeof data${dataKey} === 'string') {`,
          `    data${dataKey} = parseJsonSafe(data${dataKey});`,
          `  }`,
        );
      }
    };

    const createCond = (prop: EntityProperty, dataKey: string, cond?: string) => {
      const conds: string[] = [];

      if (prop.object) {
        conds.push(`data${dataKey} ${cond ?? '!= null'}`);
      } else {
        const notNull = cond ?? (prop.nullable ? '!= null' : '!== undefined');
        meta.props
          .filter(p => p.embedded?.[0] === prop.name && !p.blindIndexOf)
          .forEach(p => {
            if (p.kind === ReferenceKind.EMBEDDED && !p.object && !p.array) {
              conds.push(...createCond(p, dataKey + this.wrap(p.embedded![1]), cond));
              return;
            }

            conds.push(`data${this.wrap(p.name)} ${notNull}`);
          });
      }

      return conds;
    };

    const hasEncryptedProps = (prop: EntityProperty): boolean =>
      Object.values(prop.embeddedProps ?? {}).some(p => p.customType instanceof EncryptedType || hasEncryptedProps(p));

    const hydrateEmbedded = (prop: EntityProperty, path: string[], dataKey: string): string[] => {
      const entityKey = path.map(k => this.wrap(k)).join('');
      const ret: string[] = [];

      registerEmbeddedPrototype(prop, path);
      parseObjectEmbeddable(prop, dataKey, ret);
      let ownedProps = '';

      // a constructor receives decrypted values, which are bound to the column of the owner
      if (hasEncryptedProps(prop)) {
        const key = this.safeKey(`embeddedProps_${prop.name}_${this.#tmpIndex++}`);
        context.set(key, prop.embeddedProps);
        ownedProps = `, embeddedProps: ${key}`;
      }

      ret.push(`  if (${createCond(prop, dataKey).join(' || ')}) {`);

      if (prop.object) {
        ret.push(`    const embeddedData = data${dataKey};`);
      } else {
        ret.push(`    const embeddedData = {`);

        for (const childProp of Object.values(prop.embeddedProps)) {
          const key = this.objectKey(childProp.embedded![1]);
          ret.push(`      ${key}: data${this.wrap(childProp.name)},`);
        }

        ret.push(`    };`);
      }

      if (prop.targetMeta?.polymorphs) {
        prop.targetMeta.polymorphs.forEach(childMeta => {
          const childProp = prop.embeddedProps[prop.targetMeta!.discriminatorColumn!];
          const childDataKey = prop.object ? dataKey + this.wrap(childProp.embedded![1]) : this.wrap(childProp.name);
          context.set(childMeta.className, childMeta.class);
          // weak comparison as we can have numbers that might have been converted to strings due to being object keys
          ret.push(`    if (data${childDataKey} == '${childMeta.discriminatorValue}') {`);
          ret.push(`      if (entity${entityKey} == null) {`);
          ret.push(
            `        entity${entityKey} = factory.createEmbeddable(${childMeta.className}, embeddedData, { newEntity, convertCustomTypes, normalizeAccessors${ownedProps} });`,
          );
          ret.push(`      }`);

          meta.props
            .filter(p => p.embedded?.[0] === prop.name && !p.blindIndexOf)
            .forEach(childProp => {
              const childDataKey = prop.object
                ? dataKey + this.wrap(childProp.embedded![1])
                : this.wrap(childProp.name);
              const prop2 = childMeta.properties[childProp.embedded![1]];

              // a same-named property of a different kind in another variant
              if (prop2 && !Utils.isSameKind(prop2, childProp)) {
                return;
              }

              const prop3 = {
                ...prop2,
                // an encrypted value is bound to its column, which only the property of the owner knows
                customType: childProp.customType instanceof EncryptedType ? childProp.customType : prop2?.customType,
                name: childProp.name,
                embedded: childProp.embedded,
                embeddedProps: childProp.embeddedProps,
              };
              ret.push(
                // eslint-disable-next-line @typescript-eslint/no-use-before-define, no-use-before-define
                ...hydrateProperty(prop3, childProp.object, [...path, childProp.embedded![1]], childDataKey).map(
                  l => '    ' + l,
                ),
              );
            });

          ret.push(`    }`);
        });
      } else {
        const targetKey = this.safeKey(`${prop.targetMeta!.tableName}_${this.#tmpIndex++}`);
        context.set(targetKey, prop.targetMeta!.class);
        ret.push(`    if (entity${entityKey} == null) {`);
        ret.push(
          `      entity${entityKey} = factory.createEmbeddable(${targetKey}, embeddedData, { newEntity, convertCustomTypes, normalizeAccessors${ownedProps} });`,
        );
        ret.push(`    }`);

        meta.props
          .filter(p => p.embedded?.[0] === prop.name && !p.blindIndexOf)
          .forEach(childProp => {
            const childDataKey = prop.object ? dataKey + this.wrap(childProp.embedded![1]) : this.wrap(childProp.name);
            ret.push(
              // eslint-disable-next-line @typescript-eslint/no-use-before-define, no-use-before-define
              ...hydrateProperty(childProp, prop.object, [...path, childProp.embedded![1]], childDataKey).map(
                l => '  ' + l,
              ),
            );
          });
      }

      if (prop.object) {
        ret.push(`  } else if (data${dataKey} === null) {`);
      } else {
        ret.push(`  } else if (${createCond(prop, dataKey, '=== null').join(' && ')}) {`);
      }

      ret.push(`    entity${entityKey} = ${nullVal};`);
      ret.push(`  }`);

      return ret;
    };

    const hydrateEmbeddedArray = (prop: EntityProperty, path: string[], dataKey: string): string[] => {
      const entityKey = path.map(k => this.wrap(k)).join('');
      const ret: string[] = [];
      const idx = this.#tmpIndex++;
      registerEmbeddedPrototype(prop, path);
      parseObjectEmbeddable(prop, dataKey, ret);

      ret.push(`  if (Array.isArray(data${dataKey})) {`);
      ret.push(`    entity${entityKey} = [];`);
      ret.push(`    data${dataKey}.forEach((_, idx_${idx}) => {`);
      ret.push(...hydrateEmbedded(prop, [...path, `[idx_${idx}]`], `${dataKey}[idx_${idx}]`).map(l => '    ' + l));
      ret.push(`    });`);
      ret.push(`  } else if (data${dataKey} === null) {`);
      ret.push(`    entity${entityKey} = ${nullVal};`);
      ret.push(`  }`);

      return ret;
    };

    const hydrateProperty = (
      prop: EntityProperty,
      object = prop.object,
      path: string[] = [prop.name],
      dataKey?: string,
    ): string[] => {
      const entityKey = path.map(k => this.wrap(k)).join('');
      dataKey =
        dataKey ?? (object ? entityKey : this.wrap(normalizeAccessors ? (prop.accessor ?? prop.name) : prop.name));
      const ret: string[] = [];

      if ([ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(prop.kind) && !prop.mapToPk) {
        ret.push(...hydrateToOne(prop, dataKey, entityKey));
      } else if (prop.kind === ReferenceKind.ONE_TO_MANY || prop.kind === ReferenceKind.MANY_TO_MANY) {
        ret.push(...hydrateToMany(prop, dataKey, entityKey));
      } else if (prop.kind === ReferenceKind.EMBEDDED) {
        if (prop.array) {
          ret.push(...hydrateEmbeddedArray(prop, path, dataKey));
        } else {
          ret.push(...hydrateEmbedded(prop, path, dataKey));

          if (!prop.object) {
            ret.push(...hydrateEmbedded({ ...prop, object: true }, path, dataKey));
          }
        }
      } else {
        // ReferenceKind.SCALAR
        ret.push(...hydrateScalar(prop, path, dataKey));
      }

      if (forceUndefined) {
        ret.push(`  if (data${dataKey} === null) entity${entityKey} = undefined;`);
      }

      return ret;
    };

    for (const prop of props) {
      lines.push(...hydrateProperty(prop));
    }

    const code =
      `// compiled hydrator for entity ${meta.className} (${type + normalizeAccessors ? ' normalized' : ''})\n` +
      `return function(entity, data, factory, newEntity, convertCustomTypes, schema, parentSchema, normalizeAccessors) {\n` +
      `${lines.join('\n')}\n}`;
    const fnKey = `hydrator-${meta.compiledName}-${type}-${normalizeAccessors}`;
    const hydrator = Utils.createFunction(context, code, this.config.get('compiledFunctions'), fnKey);
    cache.set(meta.class, hydrator);

    return hydrator;
  }

  private createCollectionItemMapper(prop: EntityProperty, context: Map<string, any>): string[] {
    const meta = this.metadata.get(prop.targetMeta!.class);
    const lines: string[] = [];

    lines.push(`  const createCollectionItem_${this.safeKey(prop.name)} = (value, entity) => {`);
    const prop2 = prop.targetMeta!.properties[prop.mappedBy];

    if (prop.kind === ReferenceKind.ONE_TO_MANY && prop2.primary) {
      lines.push(`    if (typeof value === 'object' && value?.[${this.quote(prop2.name)}] == null) {`);
      lines.push(
        `      value = { ...value, [${this.quote(prop2.name)}]: Reference.wrapReference(entity, { ref: ${prop2.ref} }) };`,
      );
      lines.push(`    }`);
    }

    const targetKey = this.safeKey(`${prop.targetMeta!.tableName}_${this.#tmpIndex++}`);
    context.set(targetKey, prop.targetMeta!.class);
    lines.push(
      `    if (isPrimaryKey(value, ${meta.compositePK})) return factory.createReference(${targetKey}, value, { convertCustomTypes, schema, normalizeAccessors, merge: true });`,
    );
    lines.push(`    if (value && isEntity(value)) return value;`);

    lines.push(
      `    return factory.create(${targetKey}, value, { newEntity, convertCustomTypes, schema, normalizeAccessors, merge: true });`,
    );
    lines.push(`  }`);

    return lines;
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
}
