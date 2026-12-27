import { EntitySchema, MikroORM } from '@mikro-orm/sqlite';

const createEntity = (columnType: string, defaultValue: number) =>
  new EntitySchema({
    name: 'DefaultExpressionEntity',
    properties: {
      id: { type: 'number', primary: true },
      val: { type: 'number', columnType, default: defaultValue },
    },
  });

test.each([
  ['integer', 1000, 1000000],
  ['integer', 123, 123123],
  ['real', 1000, 1000000],
])('changing the numeric default of a %s column is detected: %s -> %s', async (columnType, from, to) => {
  const entity = createEntity(columnType, from);
  const orm = await MikroORM.init({ entities: [entity], dbName: ':memory:' });

  try {
    await orm.schema.create();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    orm.discoverEntity(createEntity(columnType, to), entity);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toContain(`default ${to}`);
  } finally {
    await orm.close(true);
  }
});

test.each([
  ['integer', '(1)', '(2)'],
  ['text', `('Draft')`, `('draft')`],
  ['text', `(lower('A'))`, `(lower('B'))`],
  ['datetime', '(current_timestamp)', `(datetime('now', 'localtime'))`],
])('parentheses around the default of a %s column are ignored: %s', async (columnType, from, to) => {
  const createEntity = (defaultRaw: string) =>
    new EntitySchema({
      name: 'DefaultExpressionEntity',
      properties: {
        id: { type: 'number', primary: true },
        val: { type: 'any', columnType, defaultRaw },
      },
    });
  const entity = createEntity(from);
  const orm = await MikroORM.init({ entities: [entity], dbName: ':memory:' });

  try {
    await orm.schema.create();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    orm.discoverEntity(createEntity(to), entity);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toContain(`default ${to}`);
  } finally {
    await orm.close(true);
  }
});
