import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Order = defineEntity({
  name: 'Order',
  properties: {
    id: p.integer().primary(),
    status: p.enum(['paid', 'cancelled (refunded)', `it's (odd)`]).default('paid'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Order], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('enum items containing a closing parenthesis do not diff', async () => {
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
