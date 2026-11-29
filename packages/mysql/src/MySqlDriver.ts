import {
  type Configuration,
  type Constructor,
  type Dictionary,
  type EntityDictionary,
  type EntityKey,
  type EntityName,
  type FilterQuery,
  isRaw,
  type NativeInsertUpdateManyOptions,
  type QueryResult,
  type Transaction,
  type UpsertManyOptions,
} from '@mikro-orm/core';
import { AbstractSqlDriver, Utils } from '@mikro-orm/sql';
import { MySqlConnection } from './MySqlConnection.js';
import { MySqlMikroORM } from './MySqlMikroORM.js';
import { MySqlPlatform } from './MySqlPlatform.js';

/** Database driver for MySQL. */
export class MySqlDriver extends AbstractSqlDriver<MySqlConnection, MySqlPlatform> {
  /** @internal drivers shipped with MikroORM mark themselves, queries of other subclasses are never compiled */
  static readonly compilesQueries = true;

  private autoIncrementIncrement?: number;

  constructor(config: Configuration) {
    super(config, new MySqlPlatform(), MySqlConnection, ['kysely', 'mysql2']);
  }

  private async getAutoIncrementIncrement(ctx?: Transaction): Promise<number> {
    if (this.autoIncrementIncrement == null) {
      // the increment step may differ when running a cluster, see https://github.com/mikro-orm/mikro-orm/issues/3828
      const res = await this.connection.execute<{ Value: string }>(
        `show variables like 'auto_increment_increment'`,
        [],
        'get',
        ctx,
        { enabled: false },
      );
      /* v8 ignore next */
      this.autoIncrementIncrement = res?.Value ? +res?.Value : 1;
    }

    return this.autoIncrementIncrement;
  }

  override async nativeInsertMany<T extends object>(
    entityName: EntityName<T>,
    data: EntityDictionary<T>[],
    options: NativeInsertUpdateManyOptions<T> = {},
  ): Promise<QueryResult<T>> {
    options.processCollections ??= true;
    const meta = this.metadata.get(entityName);
    const pk = meta.primaryKeys[0];
    // mysql continues auto_increment from an explicit id, so a generated row after one starts a new insert
    const split = data.findIndex((item, idx) => idx > 0 && item[pk] == null && data[idx - 1][pk] != null);

    if (split > 0) {
      const res = await this.nativeInsertMany(entityName, data.slice(0, split), options);
      const rest = await this.nativeInsertMany(entityName, data.slice(split), options);
      res.rows!.push(...rest.rows!);
      res.affectedRows += rest.affectedRows;
      res.insertedIds = res.insertedIds && rest.insertedIds ? [...res.insertedIds, ...rest.insertedIds] : undefined;

      return res;
    }

    const res = await super.nativeInsertMany(entityName, data, options);
    const pks = this.getPrimaryKeyFields(meta);
    const ctx = options.ctx;
    const autoIncrementIncrement = await this.getAutoIncrementIncrement(ctx);
    data.forEach(
      (item, idx) =>
        (res.rows![idx] = { [pks[0]]: item[pk] ?? (res.insertId as number) + idx * autoIncrementIncrement }),
    );
    res.row = res.rows![0];

    const ids = res.rows!.map(row => row[pks[0]]);

    // without `returning` the value of a raw pk expression is never known
    if (pks.length === 1 && !ids.some(isRaw)) {
      res.insertedIds = ids;
    }

    return res;
  }

  override async nativeUpdateMany<T extends object>(
    entityName: EntityName<T>,
    where: FilterQuery<T>[],
    data: EntityDictionary<T>[],
    options: NativeInsertUpdateManyOptions<T> & UpsertManyOptions<T> = {},
  ): Promise<QueryResult<T>> {
    const res = await super.nativeUpdateMany(entityName, where, data, options);
    const meta = this.metadata.get(entityName);
    const pks = this.getPrimaryKeyFields(meta);
    const ctx = options.ctx;
    const autoIncrementIncrement = await this.getAutoIncrementIncrement(ctx);
    let i = 0;

    const rows = where.map(cond => {
      if (res.insertId != null && Utils.isEmpty(cond)) {
        return { [pks[0]]: (res.insertId as number) + i++ * autoIncrementIncrement };
      }

      if (cond[pks[0] as EntityKey] == null) {
        return undefined;
      }

      return { [pks[0]]: cond[pks[0] as EntityKey] };
    });

    if (rows.every(i => i !== undefined)) {
      res.rows = rows as Dictionary[];
    }

    res.row = res.rows![0];

    return res;
  }

  /** @inheritDoc */
  override getORMClass(): Constructor<MySqlMikroORM> {
    return MySqlMikroORM;
  }
}
