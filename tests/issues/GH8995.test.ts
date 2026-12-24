import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    price: p.integer(),
    doubled: p.integer().generated('(price * 2) stored').nullable(),
    tripled: p.integer().generated('(price * 3) virtual').nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Item], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('nullable generated columns do not diff', async () => {
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
