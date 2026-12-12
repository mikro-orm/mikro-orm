import { EntitySchema } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const ItemV0 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    id: { type: 'integer', primary: true, autoincrement: false },
  },
});

const ItemV1 = new EntitySchema({
  name: 'Item',
  tableName: 'items',
  properties: {
    uuid: { type: 'text', primary: true },
    qty: { type: 'integer', default: 5 },
  },
});

test('sqlite table rebuild copies no rows when the old and new table share no columns', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [ItemV0] });
  await orm.schema.create();

  orm.discoverEntity(ItemV1, ItemV0);
  const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(sql).not.toContain('insert into');
  await orm.schema.update();

  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await orm.close(true);
});
