import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Order = defineEntity({
  name: 'Order',
  properties: {
    id: p.integer().primary(),
    status: p.enum(['paid', 'cancelled (refunded)', "won't ship :)"]).default('paid'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Order],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

// SQLite: the `in (...)` list of an enum check was cut at the first `)`, even inside a quoted item,
// so the introspected enum was wrong and every schema update rebuilt the table.
test('enum items containing a closing parenthesis do not produce a schema diff', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff).toBe('');
});
