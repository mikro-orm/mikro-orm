import { EntitySchema } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const ItemV0 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: { type: 'integer', primary: true, autoincrement: false },
    qty: { type: 'integer', default: 1 },
  },
});

const ItemV1 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: { type: 'integer', primary: true, autoincrement: false },
    qty: { type: 'integer', default: 50 },
    tier: { type: 'integer', default: 3, nullable: true },
    level: { type: 'integer', default: 3 },
  },
});

test('sqlite table rebuild fills new columns with their defaults', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [ItemV0] });
  await orm.schema.create();
  await orm.em.getConnection().execute('insert into items (id, qty) values (1, 10)');

  orm.discoverEntity(ItemV1, ItemV0);
  await orm.schema.update();

  const rows = await orm.em.getConnection().execute('select id, qty, tier, level from items');
  expect(rows).toEqual([{ id: 1, qty: 10, tier: 3, level: 3 }]);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await orm.close(true);
});
