import { EntitySchema } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const ItemV0 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: { type: 'integer', primary: true, autoincrement: false },
    qty: { type: 'integer', default: 2 },
    total: { type: 'integer', generated: '(qty * 2) virtual', nullable: true },
  },
});

const ItemV1 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: { type: 'integer', primary: true, autoincrement: false },
    qty: { type: 'integer', default: 50 },
    total: { type: 'integer', generated: '(qty * 2) virtual', nullable: true },
  },
});

test('sqlite table rebuild skips generated columns when copying rows', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [ItemV0] });
  await orm.schema.create();
  await orm.em.getConnection().execute('insert into items (id, qty) values (1, 10)');

  orm.discoverEntity(ItemV1, ItemV0);
  await orm.schema.update();

  const rows = await orm.em.getConnection().execute('select id, qty, total from items');
  expect(rows).toEqual([{ id: 1, qty: 10, total: 20 }]);
  await orm.close(true);
});
