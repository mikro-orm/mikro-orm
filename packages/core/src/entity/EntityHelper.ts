import type { EntityManager } from '../EntityManager.js';
import {
  type AnyEntity,
  type Dictionary,
  EagerProps,
  type EntityKey,
  type EntityMetadata,
  type EntityProperty,
  EntityName,
  EntityRepositoryType,
  type EntityValue,
  HiddenProps,
  OptionalProps,
  PrimaryKeyProp,
} from '../typings.js';
import { EntityTransformer } from '../serialization/EntityTransformer.js';
import { Reference } from './Reference.js';
import { Utils } from '../utils/Utils.js';
import { WrappedEntity } from './WrappedEntity.js';
import { ReferenceKind } from '../enums.js';
import { helper } from './wrap.js';
import { inspect } from '../logging/inspect.js';
import { getEnv } from '../utils/env-vars.js';
import { TransactionContext } from '../utils/TransactionContext.js';
import type { UnitOfWork } from '../unit-of-work/UnitOfWork.js';

function getActiveUnitOfWork<T extends object>(entity: T, fallbackEm?: EntityManager): UnitOfWork | undefined {
  const em = helper(entity).__em ?? fallbackEm;
  if (!em) {
    return undefined;
  }
  const txEm = TransactionContext.getEntityManager(em.name);
  if (txEm?.getUnitOfWork(false).getIdentityMap().getByEntity(entity) === entity) {
    return txEm.getUnitOfWork(false);
  }
  return em.getUnitOfWork();
}

// Globally registered so the marker survives the CJS/ESM dual-package hazard
// (#7515) — `tsx` registers both an ESM and a CJS hook for the CLI and ends up
// loading `@mikro-orm/core` twice. JSON payloads still cannot forge the marker
// because Symbol-keyed properties have no JSON representation, which is the
// threat model the symbol-vs-string switch in f7e59a5ce was guarding against.
const entitySymbol = Symbol.for('@mikro-orm/core/EntityHelper.entity');

/**
 * @internal
 */
export class EntityHelper {
  static isEntity(data: any): boolean {
    return data != null && typeof data === 'object' && !!(data as any)[entitySymbol];
  }

  static decorate<T extends object>(meta: EntityMetadata<T>, em: EntityManager): void {
    const fork = em.fork(); // use fork so we can access `EntityFactory`
    const serializedPrimaryKey = meta.props.find(p => p.serializedPrimaryKey);

    if (serializedPrimaryKey) {
      Object.defineProperty(meta.prototype, serializedPrimaryKey.name, {
        get(): string | null {
          return this._id ? em.getPlatform().normalizePrimaryKey<string>(this._id) : null;
        },
        set(id: string): void {
          this._id = id ? em.getPlatform().denormalizePrimaryKey(id) : null;
        },
        configurable: true,
      });
    }

    EntityHelper.defineBaseProperties(meta, meta.prototype, fork);
    EntityHelper.defineCustomInspect(meta);

    if (em.config.get('propagationOnPrototype') && !meta.embeddable && !meta.virtual) {
      EntityHelper.defineProperties(meta, fork);
    }

    const prototype = meta.prototype as Dictionary;

    if (!prototype.toJSON) {
      // toJSON can be overridden
      Object.defineProperty(prototype, 'toJSON', {
        value: function (this: T, ...args: any[]) {
          return EntityTransformer.toObject<T>(this, ...args);
        },
        writable: true,
        configurable: true,
        enumerable: false,
      });
    }

    // Walkers / serializers reaching the prototype directly invoke its methods and
    // accessors with `this === prototype`. Wrap each so that case is a no-op rather
    // than throwing (when a user `@Property({ persist: false })` getter dereferences
    // unhydrated instance state) or installing state on the prototype itself (#7151).
    for (const name of Object.getOwnPropertyNames(prototype)) {
      const desc = Object.getOwnPropertyDescriptor(prototype, name)!;
      const fn: any = desc.get ?? desc.value;

      if (name === 'constructor' || typeof fn !== 'function' || fn.__guarded) {
        continue;
      }

      const guarded: any = function (this: T, ...args: any[]) {
        return this === prototype ? undefined : fn.apply(this, args);
      };
      guarded.__guarded = true;
      Object.defineProperty(prototype, name, desc.get ? { ...desc, get: guarded } : { ...desc, value: guarded });
    }
  }

  /**
   * As a performance optimization, we create entity state methods lazily. We first add
   * the `null` value to the prototype to reserve space in memory. Then we define a setter on the
   * prototype that will be executed exactly once per entity instance. There we redefine the given
   * property on the entity instance, so shadowing the prototype setter.
   */
  private static defineBaseProperties<T extends object>(meta: EntityMetadata<T>, prototype: T, em: EntityManager) {
    // oxfmt-ignore
    const helperParams: any[] = meta.embeddable || meta.virtual ? [] : [em.getComparator().getPkGetter(meta), em.getComparator().getPkSerializer(meta), em.getComparator().getPkGetterConverted(meta)];
    Object.defineProperties(prototype, {
      [entitySymbol]: { value: !meta.embeddable, enumerable: false, configurable: true },
      __meta: { value: meta, configurable: true },
      __config: { value: em.config, configurable: true },
      __platform: { value: em.getPlatform(), configurable: true },
      __factory: { value: em.getEntityFactory(), configurable: true },
      __helper: {
        get(): WrappedEntity<T> {
          Object.defineProperty(this, '__helper', {
            value: new WrappedEntity(this, ...helperParams),
            enumerable: false,
            configurable: true,
          });

          return this.__helper;
        },
        configurable: true, // otherwise jest fails when trying to compare entities ¯\_(ツ)_/¯
      },
    });
  }

  /**
   * Defines getter and setter for every owning side of m:1 and 1:1 relation. This is then used for propagation of
   * changes to the inverse side of bi-directional relations. Other properties stay plain data properties on the instance,
   * unless the prototype already has an accessor for them (e.g. a getter-only property the hydrator needs to write to).
   *
   * First defines a setter on the prototype, once called, actual get/set handlers are registered on the instance rather
   * than on its prototype. Thanks to this we still have those properties enumerable (e.g. part of `Object.keys(entity)`).
   */
  private static defineProperties<T extends object>(meta: EntityMetadata<T>, em: EntityManager): void {
    Object.values<EntityProperty<T>>(meta.properties).forEach(prop => {
      const isCollection = [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(prop.kind);
      // oxfmt-ignore
      const isReference = [ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(prop.kind) && (prop.inversedBy || prop.mappedBy) && !prop.mapToPk;

      if (isReference) {
        Object.defineProperty(meta.prototype, prop.name, {
          set(val: AnyEntity) {
            EntityHelper.defineReferenceProperty(meta, prop, this);
            this[prop.name] = val;
          },
          configurable: true,
        });
        return;
      }

      if (prop.inherited || prop.primary || prop.accessor || prop.persist === false || prop.embedded || isCollection) {
        return;
      }

      const desc = Object.getOwnPropertyDescriptor(meta.prototype, prop.name);

      // a writable placeholder keeps `prop in entity` working, while assignments create plain own properties
      if (!desc?.get && !desc?.set) {
        Object.defineProperty(meta.prototype, prop.name, { value: undefined, writable: true, configurable: true });
        return;
      }

      Object.defineProperty(meta.prototype, prop.name, {
        set(val) {
          Object.defineProperty(this, prop.name, {
            get() {
              return this.__helper?.__data[prop.name];
            },
            set(val) {
              this.__helper.__data[prop.name] = val;
            },
            enumerable: true,
            configurable: true,
          });
          this.__helper.__data[prop.name] = val;
        },
        configurable: true,
      });
    });
  }

  static defineCustomInspect<T extends object>(meta: EntityMetadata<T>): void {
    // @ts-ignore
    meta.prototype[Symbol.for('nodejs.util.inspect.custom')] ??= function (this: T, depth = 2) {
      const object = {} as any;
      const keys = new Set(Utils.keys(this));

      for (const prop of meta.props) {
        if (keys.has(prop.name) || (prop.getter && prop.accessor === prop.name)) {
          object[prop.name] = this[prop.name];
        }
      }

      for (const key of keys) {
        if (!meta.properties[key as EntityKey]) {
          object[key] = this[key];
        }
      }

      // ensure we dont have internal symbols in the POJO
      [OptionalProps, EntityRepositoryType, PrimaryKeyProp, EagerProps, HiddenProps, EntityName].forEach(
        sym => delete object[sym],
      );
      meta.props.filter(prop => object[prop.name] === undefined).forEach(prop => delete object[prop.name]);
      const ret = inspect(object, { depth });
      let name = this.constructor.name;

      const showEM = ['true', 't', '1'].includes(getEnv('MIKRO_ORM_LOG_EM_ID')?.toLowerCase() ?? '');

      if (showEM) {
        if (helper(this).__em) {
          name += ` [managed by ${helper(this).__em!.id}]`;
        } else {
          name += ` [not managed]`;
        }
      }

      // distinguish not initialized entities
      if (!helper(this).__initialized) {
        name = `(${name})`;
      }

      return ret === '[Object]' ? `[${name}]` : name + ' ' + ret;
    };
  }

  static defineReferenceProperty<T extends object>(meta: EntityMetadata<T>, prop: EntityProperty<T>, ref: T): void {
    const wrapped = helper(ref);
    Object.defineProperty(ref, prop.name, {
      get() {
        return helper(ref).__data[prop.name];
      },
      set(val: AnyEntity | Reference<AnyEntity>) {
        const entity = Reference.unwrapReference(val ?? wrapped.__data[prop.name]);
        const old = Reference.unwrapReference(wrapped.__data[prop.name]);

        // oxfmt-ignore
        if (old && old !== entity && prop.kind === ReferenceKind.MANY_TO_ONE && prop.inversedBy && old[prop.inversedBy]) {
          old[prop.inversedBy].removeWithoutPropagation(this);
        }

        wrapped.__data[prop.name] = Reference.wrapReference(val as T, prop);
        EntityHelper.propagate(meta, entity, this, prop, Reference.unwrapReference(val), old);
      },
      enumerable: true,
      configurable: true,
    });
  }

  /**
   * Stores the FK of a relation set during hydration in the snapshot of its owning side, so it is not seen as a change.
   * @internal
   */
  static syncSnapshot(owner: AnyEntity, prop: EntityProperty<any>, target: AnyEntity): void {
    const snapshot = helper(owner).__originalEntityData;
    const targetMeta = prop.targetMeta ?? helper(target)?.__meta;

    if (snapshot && targetMeta) {
      snapshot[prop.name] = EntityHelper.getForeignKeyValue(target, prop, targetMeta);
    }
  }

  /**
   * Returns the database value of the FK pointing to the given entity.
   * @internal
   */
  static getForeignKeyValue(target: AnyEntity, prop: EntityProperty<any>, targetMeta: EntityMetadata): any {
    if (!prop.targetKey) {
      return Utils.getPrimaryKeyValues(target, targetMeta, true, true);
    }

    // with `targetKey`, the FK holds that value instead of the PK
    const value = target[prop.targetKey];
    const customType = targetMeta.properties[prop.targetKey]?.customType;

    return customType
      ? customType.convertToDatabaseValue(value, helper(target).__platform, { mode: 'serialization' })
      : value;
  }

  static propagate<T extends object>(
    meta: EntityMetadata<T>,
    entity: T,
    owner: T,
    prop: EntityProperty<T>,
    value?: T[keyof T & string],
    old?: T,
  ): void {
    // For polymorphic relations, get bidirectional relations from the actual entity's metadata
    let bidirectionalRelations: EntityProperty<T>[];
    if (prop.polymorphic && prop.polymorphTargets?.length) {
      // For polymorphic relations, we need to get the bidirectional relations from the actual value's metadata
      if (!value) {
        return; // No value means no propagation needed
      }

      bidirectionalRelations = helper(value).__meta.bidirectionalRelations as EntityProperty<T>[];
    } else {
      bidirectionalRelations = prop.targetMeta!.bidirectionalRelations;
    }

    for (const prop2 of bidirectionalRelations) {
      if ((prop2.inversedBy || prop2.mappedBy) !== prop.name) {
        continue;
      }

      // oxfmt-ignore
      if (prop2.targetMeta!.abstract ? prop2.targetMeta!.root.class !== meta.root.class : prop2.targetMeta!.class !== meta.class) {
        continue;
      }

      const inverse = value?.[prop2.name as never] as EntityValue<T>;

      if (prop.ref && owner[prop.name]) {
        // eslint-disable-next-line dot-notation
        (owner[prop.name] as Reference<T>)['property'] = prop;
      }

      if (Utils.isCollection(inverse) && inverse.isPartial()) {
        continue;
      }

      if (prop.kind === ReferenceKind.MANY_TO_ONE && Utils.isCollection<T, T>(inverse) && inverse.isInitialized()) {
        inverse.addWithoutPropagation(owner);
        getActiveUnitOfWork(owner)?.cancelOrphanRemoval(owner);
      }

      if (prop.kind === ReferenceKind.ONE_TO_ONE) {
        if (
          (value != null && Reference.unwrapReference(inverse!) !== owner) ||
          (value == null && entity?.[prop2.name as EntityKey<T>] != null)
        ) {
          if (entity && (!prop.owner || helper(entity).__initialized)) {
            EntityHelper.propagateOneToOne(entity, owner, prop, prop2, value, old as T);
          }
        } else if (old && old !== value) {
          // Inverse already points to owner — propagation is not needed,
          // but we still need to clean up old's inverse side.
          helper(old).__pk ??= helper(old).getPrimaryKey()!;

          // Don't nullify the FK if it's part of the PK — the entity will be deleted via orphan removal
          if (old[prop2.name as EntityKey<T>] != null && !(prop.orphanRemoval && prop2.primary)) {
            delete helper(old).__data[prop2.name];
            old[prop2.name] = null!;
          }
        }

        if (old && old !== value && prop.orphanRemoval) {
          helper(old).__pk ??= helper(old).getPrimaryKey()!;
          getActiveUnitOfWork(old)?.scheduleOrphanRemoval(old);
        }
      }
    }
  }

  private static propagateOneToOne<T extends object>(
    entity: T,
    owner: T,
    prop: EntityProperty<T>,
    prop2: EntityProperty<T>,
    value?: T[keyof T & string],
    old?: T,
  ): void {
    helper(entity).__pk = helper(entity).getPrimaryKey()!;

    // the inverse side will be changed on the `value` too, so we need to clean-up and schedule orphan removal there too
    if (
      !prop.primary &&
      !prop2.mapToPk &&
      value?.[prop2.name as never] != null &&
      Reference.unwrapReference(value[prop2.name as never]) !== entity
    ) {
      const other = Reference.unwrapReference(value[prop2.name as never]);
      delete helper(other).__data[prop.name];

      if (prop2.orphanRemoval) {
        getActiveUnitOfWork(other)?.scheduleOrphanRemoval(other);
      }
    }

    // Skip setting the inverse side to null if it's a primary key - the entity will be removed via orphan removal
    // Setting a primary key to null would corrupt the entity and cause validation errors
    if (value == null && prop.orphanRemoval && prop2.primary) {
      return;
    }

    if (value == null) {
      entity[prop2.name] = value as EntityValue<T>;
    } else if (prop2.mapToPk) {
      entity[prop2.name] = helper(owner).getPrimaryKey() as EntityValue<T>;
    } else {
      entity[prop2.name] = Reference.wrapReference(owner, prop) as EntityValue<T>;
    }

    // Don't nullify the FK if it's part of the PK — the entity will be deleted via orphan removal
    if (old?.[prop2.name] != null && !(prop.orphanRemoval && prop2.primary)) {
      delete helper(old).__data[prop2.name];
      old[prop2.name] = null!;
    }
  }

  /** @internal */
  static getActiveUnitOfWork<T extends object>(entity: T, fallbackEm: EntityManager): UnitOfWork {
    return getActiveUnitOfWork(entity, fallbackEm)!;
  }

  static ensurePropagation<T extends object>(entity: T) {
    if ((entity as Dictionary).__gettersDefined) {
      return;
    }

    const wrapped = helper(entity);
    const meta = wrapped.__meta;

    // nothing to define on the instance
    if (meta.trackingProps.length === 0 && !meta.serializedPrimaryKey) {
      return;
    }

    const platform = wrapped.__platform;
    const serializedPrimaryKey = meta.props.find(p => p.serializedPrimaryKey);
    const values: any[] = [];

    if (serializedPrimaryKey) {
      const pk = meta.getPrimaryProps()[0];
      const val = entity[serializedPrimaryKey.name];
      delete entity[serializedPrimaryKey.name];
      Object.defineProperty(entity, serializedPrimaryKey.name, {
        get(): string | null {
          return this[pk.name] ? platform.normalizePrimaryKey<string>(this[pk.name]) : null;
        },
        set(id: string): void {
          this[pk.name] = id ? platform.denormalizePrimaryKey(id) : null;
        },
        configurable: true,
      });

      if (entity[pk.name] == null && val != null) {
        values.push(serializedPrimaryKey.name, val);
      }
    }

    for (const prop of meta.trackingProps) {
      if (entity[prop.name] !== undefined) {
        values.push(prop.name, entity[prop.name]);
      }

      delete entity[prop.name];
    }

    Object.defineProperties(entity, meta.definedProperties);

    for (let i = 0; i < values.length; i += 2) {
      entity[values[i] as EntityKey<T>] = values[i + 1];
    }
  }
}
