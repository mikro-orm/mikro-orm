import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Order1 = defineEntity({
  name: 'Order',
  properties: {
    id: p.integer().primary(),
  },
});

const Order2 = defineEntity({
  name: 'Order',
  properties: {
    id: p.integer().primary(),
    status: p.enum(['new', 'paid']).default('new'),
    price: p.integer().default(1).check('price > 0'),
  },
});

test('adding a column with a check constraint keeps the constraint [sqlite]', async () => {
  const orm = await MikroORM.init({ entities: [Order1], dbName: ':memory:' });
  await orm.schema.create();
  await orm.schema.execute('insert into `order` (`id`) values (1)');

  orm.discoverEntity(Order2, Order1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff).toContain("`status` text check (`status` in ('new', 'paid')) not null default 'new'");
  expect(diff).toContain('`price` integer check (price > 0) not null default 1');
  await orm.schema.execute(diff);

  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await expect(orm.em.getConnection().execute('select * from `order`')).resolves.toEqual([
    { id: 1, status: 'new', price: 1 },
  ]);
  await expect(orm.schema.execute("update `order` set `status` = 'foo'")).rejects.toThrow(/CHECK constraint failed/);
  await expect(orm.schema.execute('update `order` set `price` = 0')).rejects.toThrow(/CHECK constraint failed/);
  await orm.close(true);
});
