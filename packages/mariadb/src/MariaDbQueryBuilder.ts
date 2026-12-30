import {
  type AnyEntity,
  type EntityKey,
  type EntityMetadata,
  isRaw,
  raw,
  RawQueryFragment,
  Utils,
} from '@mikro-orm/core';
import { QueryBuilder } from '@mikro-orm/mysql';

/**
 * @inheritDoc
 */
export class MariaDbQueryBuilder<
  Entity extends object = AnyEntity,
  RootAlias extends string = never,
  Hint extends string = never,
  Context extends object = never,
> extends QueryBuilder<Entity, RootAlias, Hint, Context> {
  protected override wrapPaginateSubQuery(meta: EntityMetadata): void {
    const pks = this.prepareFields(meta.primaryKeys, 'sub-query') as string[];
    const quotedPKs = pks.map(pk => this.platform.quoteIdentifier(pk));
    const subQuery = this.clone(['orderBy', 'fields'])
      .select(pks as any)
      .groupBy(pks as any)
      .limit(this.state.limit);
    // revert the on conditions added via populateWhere, we want to apply those only once
    Object.values(subQuery.state.joins).forEach(join => (join.cond = join.cond_ ?? {}));

    if (this.state.offset) {
      subQuery.offset(this.state.offset);
    }

    if (this.state.orderBy.length > 0) {
      const orderBy = [];

      for (const orderMap of this.state.orderBy) {
        for (const field of Utils.getObjectQueryKeys(orderMap)) {
          const direction = orderMap[field as EntityKey<Entity>];

          if (RawQueryFragment.isKnownFragmentSymbol(field)) {
            orderBy.push({ [field]: direction });
            continue;
          }

          const [a, f] = this.helper.splitField(field as EntityKey<Entity>);
          const prop = this.helper.getProperty(f, a);
          const fieldName = this.helper.mapper(field, this.type, prop?.nullable ? null : undefined, null);

          // virtual fields (e.g. `qb.as(...)`) have no column to reference inside `min()`; inline their expression
          const virtual =
            (!prop || prop.persist === false) && !prop?.embedded && !prop?.formula && !pks.includes(fieldName)
              ? this.resolveVirtualField(f, fieldName)
              : undefined;
          const expr = virtual ? virtual.expr : this.platform.quoteIdentifier(fieldName);
          orderBy.push({ [raw(this.getPaginateOrderExpression(expr, direction, prop)) as any]: direction });
        }
      }

      subQuery.orderBy(orderBy);
    }

    subQuery.state.finalized = true;
    // the rows are already unique thanks to the `group by`, and some dialects can't order a distinct query by `min()`
    const innerQuery = subQuery
      .as(this.helper.getTPTAliasForProperty(meta.primaryKeys[0], this.mainAlias.aliasName))
      .clear('select')
      .clear('distinct')
      .select(pks);

    // multiple sub-queries are needed to get around mysql limitations with order by + limit + where in + group by (o.O)
    // https://stackoverflow.com/questions/17892762/mysql-this-version-of-mysql-doesnt-yet-support-limit-in-all-any-some-subqu
    const subSubQuery = this.platform.createNativeQueryBuilder();
    subSubQuery.select(raw(`json_arrayagg(${quotedPKs.join(', ')})`)).from(innerQuery);
    this.state.limit = undefined;
    this.state.offset = undefined;

    // Save the original WHERE conditions before pruning joins
    const originalCond = this.state.cond;
    const populatePaths = this.getPopulatePaths();

    // Remove joins that are not used for population or ordering
    if (!this.state.fields!.some(field => isRaw(field))) {
      this.pruneJoinsForPagination();
    }

    // Transfer WHERE conditions to ORDER BY joins (GH #6160)
    this.transferConditionsForOrderByJoins(meta, originalCond, populatePaths);

    const subquerySql = this.platform.quoteIdentifier(subSubQuery.toRaw());
    const key =
      meta.getPrimaryProps()[0].runtimeType === 'string'
        ? `concat('"', ${quotedPKs.join(', ')}, '"')`
        : quotedPKs.join(', ');
    const sql = `json_contains((${subquerySql}), ${key})`;
    this.state.cond = {};
    this.select(this.state.fields as any).where(sql);
  }
}
