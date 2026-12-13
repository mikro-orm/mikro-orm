import { defineEntity, MikroORM, p } from '@mikro-orm/core';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { LibSqlDriver } from '@mikro-orm/libsql';

const Item = defineEntity({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: p.integer().primary(),
    price: p.integer(),
  },
});

const drivers = {
  sqlite: SqliteDriver,
  libsql: LibSqlDriver,
};

describe.each(['sqlite', 'libsql'] as const)('failed table rebuild (GH #8915, %s)', driver => {
  let orm: MikroORM;

  async function init(disableForeignKeys: boolean) {
    orm = await MikroORM.init<any>({
      entities: [Item],
      driver: drivers[driver],
      dbName: ':memory:',
      schemaGenerator: { disableForeignKeys },
    });
    await orm.em.getConnection().execute('create table items (id integer primary key, price integer)');
    await orm.em.getConnection().execute('insert into items values (1, null)');
  }

  afterEach(() => orm.close(true));

  test.each([false, true])('leaves the connection usable (disableForeignKeys: %s)', async disableForeignKeys => {
    await init(disableForeignKeys);
    await expect(orm.schema.update()).rejects.toThrow(/NOT NULL constraint failed/);

    await expect(orm.em.getConnection().execute('pragma foreign_keys')).resolves.toEqual([{ foreign_keys: 1 }]);
    const tables = await orm.em
      .getConnection()
      .execute(`select name from sqlite_master where type = 'table' and name like 'items%'`);
    expect(tables).toEqual([{ name: 'items' }]);

    await orm.em.getConnection().execute('update items set price = 42 where price is null');
    await orm.schema.update();
    await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
  });
});
