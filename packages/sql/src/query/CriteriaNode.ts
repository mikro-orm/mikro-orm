import {
  type Dictionary,
  type EntityKey,
  type EntityProperty,
  type MetadataStorage,
  QueryHelper,
  RawQueryFragment,
  type RawQueryFragmentSymbol,
  ReferenceKind,
  Utils,
  inspect,
  type EntityName,
} from '@mikro-orm/core';
import type { ICriteriaNode, ICriteriaNodeProcessOptions, IQueryBuilder } from '../typings.js';

/**
 * Helper for working with deeply nested where/orderBy/having criteria. Uses composite pattern to build tree from the payload.
 * Auto-joins relations and converts payload from { books: { publisher: { name: '...' } } } to { 'publisher_alias.name': '...' }
 * @internal
 */
export class CriteriaNode<T extends object> implements ICriteriaNode<T> {
  payload: any;
  prop?: EntityProperty<T>;
  index?: number;

  constructor(
    protected readonly metadata: MetadataStorage,
    readonly entityName: EntityName<T>,
    readonly parent?: ICriteriaNode<T>,
    readonly key?: EntityKey<T> | RawQueryFragmentSymbol,
    readonly validate = true,
    readonly strict = false,
  ) {
    const meta = parent && metadata.find<T>(parent.entityName);

    if (meta && key && !RawQueryFragment.isKnownFragmentSymbol(key)) {
      const pks = Utils.splitPrimaryKeys<T>(key);

      if (pks.length > 1) {
        return;
      }

      for (const k of pks) {
        const [name, target] = QueryHelper.splitPolymorphicKey(k);
        this.prop = meta.props.find(
          prop =>
            (prop.name === name && (!target || !!prop.polymorphTargets?.some(t => t.className === target))) ||
            (prop.fieldNames?.length === 1 && prop.fieldNames[0] === k && prop.persist !== false),
        );
        const isProp = this.prop || meta.props.find(prop => (prop.fieldNames || []).includes(k));

        // do not validate if the key is prefixed or type casted (e.g. `k::text`)
        if (validate && !isProp && !k.includes('.') && !k.includes('::') && !Utils.isOperator(k)) {
          throw new Error(`Trying to query by not existing property ${Utils.className(entityName)}.${k}`);
        }
      }
    }
  }

  process(qb: IQueryBuilder<T>, options?: ICriteriaNodeProcessOptions): any {
    return this.payload;
  }

  /** Whether this node holds the condition for a single target of a polymorphic relation (e.g. `imageable[Article]`). */
  isPolymorphicBranch(): boolean {
    return !!this.prop?.polymorphic && typeof this.key === 'string' && this.key.endsWith(']');
  }

  unwrap(): any {
    return this.payload;
  }

  shouldInline(payload: any): boolean {
    return false;
  }

  willAutoJoin(qb: IQueryBuilder<T>, alias?: string, options?: ICriteriaNodeProcessOptions): boolean {
    return false;
  }

  shouldRename(payload: any): boolean {
    const type = this.prop ? this.prop.kind : null;
    // Polymorphic relations have a composite column set (discriminator + FK), but we only
    // need tuple-renaming when the payload is itself a tuple (entity ref expanded by
    // `convertCompositeEntityRefs`) or an array-valued operator like `$in`. Scalar payloads
    // such as `null` or `{ $ne: null }` keep single-column semantics against `fieldNames[0]`.
    const polymorphicComposite =
      !!this.prop?.polymorphic &&
      (this.prop.fieldNames?.length ?? 0) > 1 &&
      (Array.isArray(payload) ||
        (Utils.isPlainObject(payload) && Object.values(payload as Dictionary).some(v => Array.isArray(v))));
    const composite = polymorphicComposite || (this.prop?.joinColumns ? this.prop.joinColumns.length > 1 : false);
    const rawField = RawQueryFragment.isKnownFragmentSymbol(this.key);
    const scalar =
      payload === null ||
      Utils.isPrimaryKey(payload) ||
      (payload as unknown) instanceof RegExp ||
      (payload as unknown) instanceof Date ||
      rawField;
    const operator =
      Utils.isPlainObject(payload) && Utils.getObjectQueryKeys(payload).every(k => Utils.isOperator(k, false));

    if (composite) {
      return true;
    }

    switch (type) {
      case ReferenceKind.MANY_TO_ONE:
        return false;
      case ReferenceKind.ONE_TO_ONE:
        return !this.prop!.owner;
      case ReferenceKind.ONE_TO_MANY:
        return scalar || operator;
      case ReferenceKind.MANY_TO_MANY:
        return scalar || operator;
      default:
        return false;
    }
  }

  renameFieldToPK<T>(qb: IQueryBuilder<T>, ownerAlias?: string, options?: ICriteriaNodeProcessOptions): string {
    const joinAlias = qb.getAliasForJoinPath(this.getPath(), { ...options, matchPopulateJoins: true });

    if (
      !joinAlias &&
      this.parent &&
      [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(this.prop!.kind) &&
      this.prop!.owner
    ) {
      const alias = qb.getAliasForJoinPath(this.parent.getPath()) ?? ownerAlias ?? qb.alias;
      const columns = this.prop!.polymorphic ? this.prop!.fieldNames : this.prop!.joinColumns;
      return Utils.getPrimaryKeyHash(columns.map(col => `${alias}.${col}`));
    }

    const alias = joinAlias ?? ownerAlias ?? qb.alias;

    if (this.prop!.kind === ReferenceKind.MANY_TO_MANY) {
      return Utils.getPrimaryKeyHash(this.prop!.inverseJoinColumns.map(col => `${alias}.${col}`));
    }

    return Utils.getPrimaryKeyHash(this.prop!.referencedColumnNames.map(col => `${alias}.${col}`));
  }

  getPath(opts?: { addIndex?: boolean; parentPath?: string }): string {
    // use index on parent only if we are processing to-many relation
    const addParentIndex =
      this.prop && [ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(this.prop.kind);
    const parentPath =
      opts?.parentPath ??
      this.parent?.getPath({ addIndex: addParentIndex }) ??
      this.metadata.find(this.entityName)?.className ??
      Utils.className(this.entityName);
    const index = opts?.addIndex && this.index != null ? `[${this.index}]` : '';
    // ignore group operators to allow easier mapping (e.g. for orderBy)
    const key =
      this.key && !RawQueryFragment.isKnownFragmentSymbol(this.key) && !['$and', '$or', '$not'].includes(this.key)
        ? '.' + this.key
        : '';
    const ret = parentPath + index + key;

    if (this.isPivotJoin()) {
      // distinguish pivot table join from target entity join
      return this.getPivotPath(ret);
    }

    return ret;
  }

  private isPivotJoin(): boolean {
    if (!this.key || !this.prop) {
      return false;
    }

    const rawField = RawQueryFragment.isKnownFragmentSymbol(this.key);
    const scalar =
      this.payload === null ||
      Utils.isPrimaryKey(this.payload) ||
      (this.payload as unknown) instanceof RegExp ||
      (this.payload as unknown) instanceof Date ||
      rawField;
    return this.prop.kind === ReferenceKind.MANY_TO_MANY && (scalar || this.isOperatorPayload(this.payload));
  }

  protected isOperatorPayload(payload: any): boolean {
    return (
      Utils.isObject(payload) &&
      Utils.getObjectQueryKeys(payload).every(k => {
        if (k === '$not' && payload[k] instanceof CriteriaNode && Utils.isPlainObject(payload[k].payload)) {
          // `$not` wrapping entity conditions is a condition on the target entity, not on the relation itself
          return Utils.getObjectQueryKeys(payload[k].payload).every(ik => Utils.isOperator(ik, false));
        }

        return Utils.isOperator(k, false);
      })
    );
  }

  getPivotPath(path: string): string {
    return `${path}[pivot]`;
  }

  aliased(field: string, alias?: string): string {
    return alias ? `${alias}.${field}` : field;
  }

  isStrict(): boolean {
    return this.strict;
  }

  /** @ignore */
  /* v8 ignore next */
  [Symbol.for('nodejs.util.inspect.custom')](): string {
    const o: Dictionary = {};
    (['entityName', 'key', 'index', 'payload'] as const)
      .filter(k => this[k] !== undefined)
      .forEach(k => (o[k] = this[k]));

    return `${this.constructor.name} ${inspect(o)}`;
  }
}
