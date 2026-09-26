import {
  ALIAS_REPLACEMENT,
  type Dictionary,
  type EntityKey,
  type EntityMetadata,
  type EntityProperty,
  GroupOperator,
  QueryFlag,
  QueryHelper,
  raw,
  RawQueryFragment,
  ReferenceKind,
  Utils,
  ValidationError,
} from '@mikro-orm/core';
import { CriteriaNode } from './CriteriaNode.js';
import type { ICriteriaNodeProcessOptions, IQueryBuilder } from '../typings.js';
import { JoinType, QueryType } from './enums.js';

const COLLECTION_OPERATORS = ['$some', '$none', '$every', '$size', '$all'];

/**
 * @internal
 */
export class ObjectCriteriaNode<T extends object> extends CriteriaNode<T> {
  override process(qb: IQueryBuilder<T>, options?: ICriteriaNodeProcessOptions): any {
    if (options?.type === 'orderBy' && this.prop?.kind === ReferenceKind.SCALAR) {
      throw new ValidationError(`Invalid order direction for ${Utils.className(this.entityName)}.${this.prop.name}`);
    }

    const targets = this.isPolymorphicBranch() ? QueryHelper.findTargetMetas(this.prop, this.key as string) : [];

    if (options?.type === 'orderBy' && targets.length > 1) {
      return this.processPolymorphicOrderBy(qb, targets, options);
    }

    const matchPopulateJoins =
      options?.matchPopulateJoins ||
      (this.prop && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(this.prop.kind));
    const nestedAlias = qb.getAliasForJoinPath(this.getPath(options), { ...options, matchPopulateJoins });
    const ownerAlias = options?.alias || qb.alias;
    const keys = Utils.getObjectQueryKeys(this.payload);
    let alias = options?.alias;

    if (nestedAlias) {
      alias = nestedAlias;
    }

    if (this.shouldAutoJoin(qb, nestedAlias)) {
      if (keys.some(k => this.isCollectionOperator(k))) {
        if (![ReferenceKind.MANY_TO_MANY, ReferenceKind.ONE_TO_MANY].includes(this.prop!.kind)) {
          // ignore collection operators when used on a non-relational property - this can happen when they get into
          // populateWhere via `infer` on m:n properties with select-in strategy
          if (this.parent?.parent) {
            // we validate only usage on top level
            return {};
          }

          throw new Error(
            `Collection operators can be used only inside a collection property context, but it was used for ${this.getPath()}.`,
          );
        }

        const $and: Dictionary[] = [];
        const knownKey =
          [ReferenceKind.SCALAR, ReferenceKind.MANY_TO_ONE, ReferenceKind.EMBEDDED].includes(this.prop!.kind) ||
          (this.prop!.kind === ReferenceKind.ONE_TO_ONE && this.prop!.owner);
        const parentMeta = this.metadata.find(this.parent!.entityName)!;
        const primaryKeys = parentMeta.primaryKeys.map(pk => {
          return [QueryType.SELECT, QueryType.COUNT].includes(qb.type) ? `${knownKey ? alias : ownerAlias}.${pk}` : pk;
        });

        const conditions: [string, any][] = [];
        let matchNothing = false;

        for (const key of keys) {
          if (typeof key !== 'string' || !COLLECTION_OPERATORS.includes(key)) {
            throw new Error('Mixing collection operators with other filters is not allowed.');
          }

          const payload = (this.payload[key] as CriteriaNode<T>).unwrap();

          // `$all` requires every listed item to be present, which is an intersection of `$some` conditions
          if (key === '$all') {
            // an empty `$all` matches nothing, same as in mongo
            matchNothing ||= (payload as unknown[]).length === 0;
            conditions.push(...(payload as unknown[]).map(item => ['$some', item] as [string, any]));
          } else {
            conditions.push([key, payload]);
          }
        }

        for (const [key, payload] of conditions) {
          // entities with a fixed schema must resolve the `from` table's own schema in the subquery,
          // otherwise a nested operator inherits the root entity's schema (GH #7894); for wildcard or
          // schema-less entities the schema is resolved dynamically and needs to be carried over
          const fixedSchema = parentMeta.schema && parentMeta.schema !== '*';
          const qb2 = qb.clone(true, fixedSchema ? undefined : ['schema']);
          // the payload was already converted when processing the parent query
          qb2.unsetFlag(QueryFlag.CONVERT_CUSTOM_TYPES);
          const joinAlias = qb2.getNextAlias(this.prop!.targetMeta!.class);
          const sub = qb2
            .from(parentMeta.class)
            // eslint-disable-next-line no-unexpected-multiline
            [key === '$size' ? 'leftJoin' : 'innerJoin'](this.key! as string, joinAlias)
            .select(parentMeta.primaryKeys);

          if (key === '$size') {
            const sizeCondition = typeof payload === 'number' ? { $eq: payload } : payload;
            const pks = this.prop!.referencedColumnNames;
            const countExpr = raw(
              `count(${pks.map(() => '??').join(', ')})`,
              pks.map(pk => `${joinAlias}.${pk}`),
            );
            sub.groupBy(parentMeta.primaryKeys);
            sub.having({
              $and: Object.keys(sizeCondition).map(op => ({ [countExpr as any]: { [op]: sizeCondition[op] } })),
            });
          } else if (key === '$every') {
            sub.where({ $not: { [this.key!]: payload } });
          } else {
            sub.where({ [this.key!]: payload });
          }

          // compiled lazily, so filters can still be applied to its joins, except inside a filter (those could cycle)
          if (!options?.filter) {
            sub.scheduleFilterCheck(`${parentMeta.className}.${this.key as string}`);
            qb.scheduleSubQueryFilterCheck(sub, ownerAlias);
          }

          const op = ['$size', '$some'].includes(key) ? '$in' : '$nin';
          $and.push({ [Utils.getPrimaryKeyHash(primaryKeys)]: { [op]: sub } });
        }

        if (matchNothing) {
          $and.push({ [Utils.getPrimaryKeyHash(primaryKeys)]: { $in: [] } });
        }

        if ($and.length === 1) {
          return $and[0];
        }

        return { $and };
      }

      alias = this.autoJoin(qb, ownerAlias, options);
    }

    if (this.prop && nestedAlias) {
      const toOneProperty = [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(this.prop.kind);

      // if the property is nullable and the filter is strict, we need to use left join, so we mimic the inner join behaviour
      // with an exclusive condition on the join columns:
      // - if the owning column is null, the row is missing, we don't apply the filter
      // - if the target column is not null, the row is matched, we apply the filter
      if (toOneProperty && this.prop.nullable && this.isStrict() && !this.isPolymorphicBranch()) {
        const key = this.prop.owner ? this.prop.name : this.prop.referencedPKs;

        qb.andWhere({
          $or: [
            { [ownerAlias + '.' + key]: null },
            { [nestedAlias + '.' + Utils.getPrimaryKeyHash(this.prop.referencedPKs)]: { $ne: null } },
          ],
        });
      }
    }

    const ret = keys.reduce((o, field) => {
      const childNode = this.payload[field] as CriteriaNode<T>;
      const payload = childNode.process(qb, { ...options, alias: this.prop ? alias : ownerAlias });
      const operator = Utils.isOperator(field);
      const isRawField = RawQueryFragment.isKnownFragmentSymbol(field);
      // we need to keep the prefixing for formulas otherwise we would lose aliasing context when nesting inside group operators
      const virtual = childNode.prop?.persist === false && !childNode.prop?.formula && !!options?.type;
      // inside group operator we need to prefix with alias
      const primaryKey =
        !this.isInsideGroup() && this.metadata.find(this.entityName)?.primaryKeys.includes(field as EntityKey);
      const isToOne =
        childNode.prop && [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(childNode.prop.kind);

      if (childNode.shouldInline(payload)) {
        const childAlias = qb.getAliasForJoinPath(childNode.getPath(), { preferNoBranch: isToOne, ...options });
        const a = qb.helper.isTableNameAliasRequired(qb.type) ? alias : undefined;
        this.inlineChildPayload(o, payload, field as EntityKey, a, childAlias);
      } else if (childNode.shouldRename(payload)) {
        this.inlineCondition(childNode.renameFieldToPK(qb, alias, options), o, payload);
      } else if (isRawField) {
        const rawField = RawQueryFragment.getKnownFragment(field)!;
        qb.ensureTPTJoins();
        o[raw(qb.helper.replaceAliases(rawField.sql, alias!), rawField.params) as any] = payload;
      } else if (!childNode.validate && !childNode.prop && !field.includes('.') && !operator) {
        // wrap unknown fields in raw() to prevent alias prefixing (e.g. raw SQL aliases in HAVING)
        // use '??' placeholder to properly quote the identifier
        o[raw('??', [field]) as any] = payload;
      } else if (
        primaryKey ||
        virtual ||
        operator ||
        field.includes('.') ||
        ![QueryType.SELECT, QueryType.COUNT].includes(qb.type)
      ) {
        this.inlineCondition(field.replaceAll(ALIAS_REPLACEMENT, alias!), o, payload);
      } else {
        this.inlineCondition(`${alias ?? qb.alias}.${field}`, o, payload);
      }

      return o;
    }, {} as Dictionary);

    // the target is left joined, so its condition must only match rows that point to it
    if (this.isPolymorphicBranch() && alias && options?.type !== 'orderBy') {
      const pk = this.metadata.find(this.entityName)!.primaryKeys[0];
      this.inlineCondition(`${alias}.${pk}`, ret, { $ne: null });
    }

    return ret;
  }

  /** Orders by the first non-null value of the property across the joined polymorphic targets. */
  private processPolymorphicOrderBy(
    qb: IQueryBuilder<T>,
    targets: EntityMetadata[],
    options: ICriteriaNodeProcessOptions,
  ): Dictionary {
    const ownerAlias = options.alias || qb.alias;
    const aliases = targets.map(target => {
      const path = `${this.parent!.getPath()}.${this.prop!.name}[${target.className}]`;
      const alias = qb.getAliasForJoinPath(path, { ...options, matchPopulateJoins: true });

      if (alias) {
        return alias;
      }

      const newAlias = qb.getNextAlias(target.class);
      qb.addPolymorphicJoin(this.prop!, target, ownerAlias, newAlias, JoinType.leftJoin, path);

      return newAlias;
    });

    return Utils.getObjectQueryKeys(this.payload).reduce((o, field) => {
      const columns = targets.map(
        (target, i) => `${aliases[i]}.${target.properties[field as EntityKey].fieldNames[0]}`,
      );
      o[raw(`coalesce(${columns.map(() => '??').join(', ')})`, columns) as any] = (
        this.payload[field] as CriteriaNode<T>
      ).payload;
      return o;
    }, {} as Dictionary);
  }

  override isStrict(): boolean {
    return (
      this.strict ||
      Utils.getObjectQueryKeys(this.payload).some(key => {
        return this.payload[key].isStrict();
      })
    );
  }

  override unwrap(): any {
    return Utils.getObjectQueryKeys(this.payload).reduce((o, field) => {
      o[field as string] = this.payload[field].unwrap();
      return o;
    }, {} as Dictionary);
  }

  override willAutoJoin(qb: IQueryBuilder<T>, alias?: string, options?: ICriteriaNodeProcessOptions): boolean {
    const nestedAlias = qb.getAliasForJoinPath(this.getPath(options), options);
    const ownerAlias = alias || qb.alias;
    const keys = Utils.getObjectQueryKeys(this.payload);

    if (nestedAlias) {
      alias = nestedAlias;
    }

    if (this.shouldAutoJoin(qb, nestedAlias)) {
      return !keys.some(k => this.isCollectionOperator(k));
    }

    return keys.some(field => {
      const childNode = this.payload[field] as CriteriaNode<T>;
      return childNode.willAutoJoin(qb, this.prop ? alias : ownerAlias, options);
    });
  }

  override shouldInline(payload: any): boolean {
    const rawField = RawQueryFragment.isKnownFragmentSymbol(this.key);
    const scalar =
      Utils.isPrimaryKey(payload) ||
      (payload as unknown) instanceof RegExp ||
      (payload as unknown) instanceof Date ||
      rawField;
    const operator =
      Utils.isObject(payload) &&
      Utils.getObjectQueryKeys(payload).every(k => {
        if (k === '$not' && Utils.isPlainObject(payload[k])) {
          // $not wrapping non-operator conditions (entity props) or an empty one should be inlined
          const inner = Utils.getObjectQueryKeys(payload[k]);
          return inner.length > 0 && inner.every(ik => Utils.isOperator(ik, false));
        }

        return Utils.isOperator(k, false);
      });

    return !!this.prop && this.prop.kind !== ReferenceKind.SCALAR && !scalar && !operator;
  }

  /** Items of group operators have no key, `$not` belongs to the same context as the node it negates. */
  private isInsideGroup(): boolean {
    return this.key === '$not' ? (this.parent as ObjectCriteriaNode<T>).isInsideGroup() : !this.key;
  }

  private getChildKey(k: EntityKey, prop: EntityProperty, childAlias?: string, alias?: string): string {
    const idx = prop.referencedPKs.indexOf(k);
    return idx !== -1 && !childAlias && ![ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(prop.kind)
      ? this.aliased(prop.joinColumns[idx], alias)
      : k;
  }

  private inlineArrayChildPayload(
    obj: Dictionary,
    payload: Dictionary[],
    k: string,
    prop: EntityProperty,
    childAlias?: string,
    alias?: string,
  ) {
    const key = this.getChildKey(k as EntityKey, prop, childAlias);
    const value = payload.map((child: Dictionary) =>
      Utils.getObjectQueryKeys(child).reduce((inner, childKey) => {
        const key =
          RawQueryFragment.isKnownFragmentSymbol(childKey) || this.isPrefixed(childKey) || Utils.isOperator(childKey)
            ? childKey
            : this.aliased(childKey, childAlias);
        inner[key as string] = child[childKey as string];

        return inner;
      }, {} as Dictionary),
    );

    this.inlineCondition(key, obj, value);
  }

  private inlineChildPayload(
    o: Dictionary,
    payload: Dictionary,
    field: EntityKey<T>,
    alias?: string,
    childAlias?: string,
  ) {
    const prop = (this.payload[field] as CriteriaNode<T>).prop!;

    for (const k of Utils.getObjectQueryKeys(payload)) {
      if (RawQueryFragment.isKnownFragmentSymbol(k)) {
        o[k as unknown as string] = payload[k as unknown as string];
      } else if (
        k === '$not' &&
        Utils.isPlainObject(payload[k]) &&
        (!Utils.hasObjectKeys(payload[k]) ||
          Utils.getObjectQueryKeys(payload[k]).some(ik => !Utils.isOperator(ik, false)))
      ) {
        // $not wraps entity conditions (from auto-join) or an empty one, inline at current level with the same key mapping
        const inner: Dictionary = {};
        this.inlineChildPayload(inner, payload[k], field, alias, childAlias);
        this.inlineCondition(k, o, inner);
      } else if (Utils.isOperator(k, false)) {
        const tmp = payload[k];
        delete payload[k];
        o[this.aliased(field, alias)] = { [k]: tmp, ...o[this.aliased(field, alias)] };
      } else if (k in GroupOperator && Array.isArray(payload[k])) {
        this.inlineArrayChildPayload(o, payload[k], k, prop, childAlias, alias);
      } else if (this.isPrefixed(k) || Utils.isOperator(k) || !childAlias) {
        const key = this.getChildKey(k as EntityKey, prop, childAlias, alias);
        this.inlineCondition(key, o, payload[k]);
      } else {
        this.inlineCondition(this.aliased(k, childAlias), o, payload[k]);
      }
    }
  }

  private inlineCondition(key: string, o: Dictionary, value: unknown) {
    if (!(key in o)) {
      o[key] = value;
      return;
    }

    /* v8 ignore next */
    if (key === '$and') {
      o.$and.push({ [key]: value });
      return;
    }

    const $and = o.$and ?? [];
    $and.push({ [key]: o[key] }, { [key]: value });
    delete o[key];
    o.$and = $and;
  }

  private isCollectionOperator(key: unknown): boolean {
    if (typeof key !== 'string' || !COLLECTION_OPERATORS.includes(key)) {
      return false;
    }

    // `$all` is primarily a mongo array operator, in SQL it is supported only on collections
    return (
      key !== '$all' ||
      (!!this.prop && [ReferenceKind.MANY_TO_MANY, ReferenceKind.ONE_TO_MANY].includes(this.prop.kind))
    );
  }

  private shouldAutoJoin(qb: IQueryBuilder<T>, nestedAlias: string | undefined): boolean {
    if (!this.prop || !this.parent) {
      return false;
    }

    const keys = Utils.getObjectQueryKeys(this.payload) as EntityKey<T>[];

    if (keys.every(k => typeof k === 'string' && k.includes('.') && k.startsWith(`${qb.alias}.`))) {
      return false;
    }

    if (keys.some(k => this.isCollectionOperator(k))) {
      return true;
    }

    // the target's discriminator is checked in the join condition, so it is needed even for PK conditions
    if (this.isPolymorphicBranch()) {
      return !nestedAlias;
    }

    const meta = this.metadata.find(this.entityName)!;
    const embeddable = this.prop.kind === ReferenceKind.EMBEDDED;
    const knownKey =
      [ReferenceKind.SCALAR, ReferenceKind.MANY_TO_ONE, ReferenceKind.EMBEDDED].includes(this.prop.kind) ||
      (this.prop.kind === ReferenceKind.ONE_TO_ONE && this.prop.owner);
    const operatorKeys = knownKey && this.isOperatorPayload(this.payload);
    const primaryKeys =
      knownKey &&
      keys.every(key => {
        if (key === '$not') {
          // e.g. `{ author: { $not: { id: 1 } } }` compares the FK column, relation PKs still need the join
          const childPayload = (this.payload[key] as CriteriaNode<T>).payload;
          return (
            Utils.isPlainObject(childPayload) &&
            Utils.getObjectQueryKeys(childPayload).every(
              k =>
                meta.primaryKeys.includes(k as EntityKey<T>) &&
                meta.properties[k as EntityKey<T>].kind === ReferenceKind.SCALAR,
            )
          );
        }

        if (typeof key !== 'string' || !meta.primaryKeys.includes(key)) {
          return false;
        }

        if (
          !Utils.isPlainObject(this.payload[key].payload) ||
          ![ReferenceKind.ONE_TO_ONE, ReferenceKind.MANY_TO_ONE].includes(meta.properties[key].kind)
        ) {
          return true;
        }

        return Utils.getObjectQueryKeys(this.payload[key].payload).every(
          k => typeof k === 'string' && meta.properties[key].targetMeta!.primaryKeys.includes(k),
        );
      });

    return !primaryKeys && !nestedAlias && !operatorKeys && !embeddable;
  }

  private autoJoin(qb: IQueryBuilder<T>, alias: string, options?: ICriteriaNodeProcessOptions): string {
    const nestedAlias = qb.getNextAlias(this.prop?.pivotEntity ?? this.entityName);
    const rawField = RawQueryFragment.isKnownFragmentSymbol(this.key);
    const scalar =
      Utils.isPrimaryKey(this.payload) ||
      (this.payload as unknown) instanceof RegExp ||
      (this.payload as unknown) instanceof Date ||
      rawField;
    const operator = Utils.isPlainObject(this.payload) && this.isOperatorPayload(this.payload);
    const field = `${alias}.${this.prop!.name}`;
    const method = qb.hasFlag(QueryFlag.INFER_POPULATE) ? 'joinAndSelect' : 'join';
    const path = this.getPath();

    if (this.prop!.kind === ReferenceKind.MANY_TO_MANY && (scalar || operator)) {
      qb.join(field, nestedAlias, undefined, JoinType.pivotJoin, path);
    } else if (this.isPolymorphicBranch()) {
      const targetMeta = this.metadata.find(this.entityName)!;
      qb.addPolymorphicJoin(this.prop!, targetMeta, alias, nestedAlias, JoinType.leftJoin, path);
    } else {
      const prev = qb.state.fields?.slice();
      const toOneProperty = [ReferenceKind.MANY_TO_ONE, ReferenceKind.ONE_TO_ONE].includes(this.prop!.kind);
      // ordering must not drop rows whose polymorphic relation points to another target
      const orderByPolymorphic = this.prop!.polymorphic && options?.type === 'orderBy';
      const joinType =
        toOneProperty && !this.prop!.nullable && !orderByPolymorphic ? JoinType.innerJoin : JoinType.leftJoin;
      qb[method](field, nestedAlias, undefined, joinType, path);

      if (!qb.hasFlag(QueryFlag.INFER_POPULATE)) {
        qb.state.fields = prev;
      }
    }

    if (options?.type !== 'orderBy') {
      qb.scheduleFilterCheck(path);
    }

    return nestedAlias;
  }

  private isPrefixed(field: string): boolean {
    return !!/\w+\./.exec(field);
  }
}
