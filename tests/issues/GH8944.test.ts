import { EntitySchema } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/postgresql';

const ItemV1 = new EntitySchema({
  name: 'Item',
  tableName: 'item',
  properties: {
    id: { type: 'integer', primary: true },
    qty: { type: 'integer', default: 1 },
    total: { type: 'integer', generated: '(qty * 2) stored', comment: 'v1', nullable: true },
  },
});

const ItemV2 = new EntitySchema({
  name: 'Item',
  tableName: 'item',
  properties: {
    id: { type: 'integer', primary: true },
    qty: { type: 'integer', default: 1 },
    total: { type: 'integer', generated: '(qty * 10) stored', comment: 'v2', nullable: true },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [ItemV1],
    dbName: 'mikro_orm_test_gh8944',
  });
  await orm.schema.refresh({ dropDb: true });
});

afterAll(async () => {
  await orm.schema.dropDatabase();
  await orm.close(true);
});

test('GH #8944: a generated column is recreated when its expression changes together with another property', async () => {
  await orm.em.getConnection().execute('insert into item (id, qty) values (1, 5)');

  orm.discoverEntity(ItemV2, ItemV1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff).toBe(
    'alter table "item" drop column "total";\n' +
      'alter table "item" add "total" int generated always as (qty * 10) stored null;\n' +
      `comment on column "item"."total" is 'v2';\n`,
  );
  await orm.schema.update();

  const rows = await orm.em.getConnection().execute('select id, qty, total from item');
  expect(rows).toEqual([{ id: 1, qty: 5, total: 50 }]);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
