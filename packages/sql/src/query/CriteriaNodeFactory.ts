import {
  type Dictionary,
  type EntityKey,
  type EntityMetadata,
  type EntityName,
  GroupOperator,
  isRaw,
  JsonType,
  type MetadataStorage,
  QueryHelper,
  RawQueryFragment,
  type RawQueryFragmentSymbol,
  ReferenceKind,
  Utils,
  ValidationError,
} from '@mikro-orm/core';
import { ObjectCriteriaNode } from './ObjectCriteriaNode.js';
import { ArrayCriteriaNode } from './ArrayCriteriaNode.js';
import { ScalarCriteriaNode } from './ScalarCriteriaNode.js';
import type { ICriteriaNode } from '../typings.js';
import { EMBEDDABLE_ARRAY_OPS } from './enums.js';

/**
 * @internal
 */
export class CriteriaNodeFactory {
  static createNode<T extends object>(
    metadata: MetadataStorage,
    entityName: EntityName<T>,
    payload: any,
    parent?: ICriteriaNode<T>,
    key?: EntityKey<T> | RawQueryFragmentSymbol,
    validate = true,
  ): ICriteriaNode<T> {
    const rawField = RawQueryFragment.isKnownFragmentSymbol(key);
    const scalar =
      Utils.isPrimaryKey(payload) ||
      isRaw(payload) ||
      (payload as unknown) instanceof RegExp ||
      (payload as unknown) instanceof Date ||
      rawField;

    if (Array.isArray(payload) && !scalar) {
      return this.createArrayNode(metadata, entityName, payload, parent, key, validate);
    }

    if (Utils.isPlainObject(payload) && !scalar) {
      return this.createObjectNode(metadata, entityName, payload, parent, key, validate);
    }

    return this.createScalarNode(metadata, entityName, payload, parent, key, validate);
  }

  static createScalarNode<T extends object>(
    metadata: MetadataStorage,
    entityName: EntityName<T>,
    payload: any,
    parent?: ICriteriaNode<T>,
    key?: EntityKey<T> | RawQueryFragmentSymbol,
    validate = true,
  ): ICriteriaNode<T> {
    const node = new ScalarCriteriaNode<T>(metadata, entityName, parent, key, validate);
    node.payload = payload;

    return node;
  }

  static createArrayNode<T extends object>(
    metadata: MetadataStorage,
    entityName: EntityName<T>,
    payload: any[],
    parent?: ICriteriaNode<T>,
    key?: EntityKey<T>,
    validate = true,
  ): ICriteriaNode<T> {
    const node = new ArrayCriteriaNode<T>(metadata, entityName, parent, key, validate);
    node.payload = payload.map((item, index) => {
      const n = this.createNode(metadata, entityName, item, node, undefined, validate);

      // we care about branching only for $and
      if (key === '$and' && payload.length > 1) {
        n.index = index;
      }

      return n;
    });

    return node;
  }

  static createObjectNode<T extends object>(
    metadata: MetadataStorage,
    entityName: EntityName<T>,
    payload: Dictionary,
    parent?: ICriteriaNode<T>,
    key?: EntityKey<T>,
    validate = true,
  ): ICriteriaNode<T> {
    const meta = metadata.find(entityName);
    const node = new ObjectCriteriaNode(metadata, entityName, parent, key, validate, payload.__strict);
    node.payload = {} as Dictionary;

    for (const k of Utils.getObjectQueryKeys(payload)) {
      node.payload[k] = this.createObjectItemNode(
        metadata,
        entityName,
        node,
        payload,
        k as EntityKey<T>,
        meta,
        validate,
      );
    }

    return node;
  }

  static createObjectItemNode<T extends object>(
    metadata: MetadataStorage,
    entityName: EntityName<T>,
    node: ICriteriaNode<T>,
    payload: Dictionary,
    key: EntityKey<T> | RawQueryFragmentSymbol,
    meta?: EntityMetadata<T>,
    validate = true,
  ): ICriteriaNode<T> {
    const rawField = RawQueryFragment.isKnownFragmentSymbol(key);
    const prop = rawField ? null : meta?.properties[QueryHelper.splitPolymorphicKey(key)[0] as EntityKey<T>];
    const target = rawField ? undefined : QueryHelper.findTargetMeta(prop, key);
    const childEntity = prop && prop.kind !== ReferenceKind.SCALAR ? (target ?? prop.targetMeta!).class : entityName;
    const isNotEmbedded = rawField || prop?.kind !== ReferenceKind.EMBEDDED;
    let val = payload[key as EntityKey<T>];

    if (isNotEmbedded && prop?.customType instanceof JsonType) {
      return this.createScalarNode(metadata, childEntity, val, node, key, validate);
    }

    // operator payloads under an unresolvable alias-prefixed key (e.g. `a.meta`) are opaque values, not entity criteria
    if (!prop && !rawField && Utils.isOperator(key, false) && String(node.key).includes('.')) {
      return this.createScalarNode(metadata, entityName, val, node, key, validate);
    }

    if (prop?.kind === ReferenceKind.SCALAR && val != null && Object.keys(val).some(f => f in GroupOperator)) {
      throw ValidationError.cannotUseGroupOperatorsInsideScalars(entityName, prop.name, payload);
    }

    if (isNotEmbedded) {
      return this.createNode(metadata, childEntity, val, node, key, validate);
    }

    if (val == null) {
      const map = Object.keys(prop.embeddedProps).reduce((oo, k) => {
        oo[prop.embeddedProps[k].name] = null;
        return oo;
      }, {} as Dictionary);

      return this.createNode(metadata, entityName, map, node, key, validate);
    }

    if (prop.object || prop.array) {
      val = CriteriaNodeFactory.toJsonDates(val);
    }

    // For array embeddeds stored as real columns, route property-level queries
    // as scalar nodes so QueryBuilderHelper generates EXISTS subqueries with
    // JSON array iteration.  Keys containing `~` indicate the property lives
    // inside a parent's object-mode JSON column (MetadataDiscovery uses `~` as
    // the glue for object embeds), where JSON path access is used instead.
    if (prop.array && !String(key).includes('~')) {
      const keys = Object.keys(val);
      const hasOnlyArrayOps = keys.every(k => EMBEDDABLE_ARRAY_OPS.includes(k));

      if (!hasOnlyArrayOps) {
        return this.createScalarNode(metadata, entityName, val, node, key, validate);
      }
    }

    // array operators can be used on embedded properties
    const operator = Object.keys(val).some(f => Utils.isOperator(f) && !EMBEDDABLE_ARRAY_OPS.includes(f));

    if (operator) {
      throw ValidationError.cannotUseOperatorsInsideEmbeddables(entityName, prop.name, payload);
    }

    const map = Object.keys(val).reduce((oo, k) => {
      const embeddedProp = prop.embeddedProps[k] ?? Object.values(prop.embeddedProps).find(p => p.name === k);

      if (!embeddedProp && !EMBEDDABLE_ARRAY_OPS.includes(k)) {
        throw ValidationError.invalidEmbeddableQuery(entityName, k, prop.type);
      }

      if (embeddedProp) {
        oo[embeddedProp.name] = val[k];
      } else if (typeof val[k] === 'object') {
        oo[k] = JSON.stringify(val[k]);
      } else {
        oo[k] = val[k];
      }

      return oo;
    }, {} as Dictionary);

    return this.createNode(metadata, entityName, map, node, key, validate);
  }

  /** Dates are stored as ISO strings in JSON columns, so they need to be compared as such. */
  private static toJsonDates(value: unknown): any {
    if (value instanceof Date) {
      return value.toISOString();
    }

    if (Array.isArray(value)) {
      return value.map(v => this.toJsonDates(v));
    }

    if (Utils.isPlainObject(value)) {
      const copy: Dictionary = { ...value };
      Object.keys(copy).forEach(k => (copy[k] = this.toJsonDates(copy[k])));

      return copy;
    }

    return value;
  }
}
