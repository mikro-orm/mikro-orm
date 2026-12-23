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
  '(60 * 60)',
  `('web' || '-session')`,
  `('a' || 'b''c')`,
  '((60 * 60) * 24)',
  '1000',
  '-1.5',
  '1e3',
  '0x1F',
  `'it''s'`,
  `x'ab'`,
  `"web"`,
])('raw default %s does not produce a diff', async defaultRaw => {
  const entity = new EntitySchema({
    name: 'RawDefaultEntity',
    properties: {
      id: { type: 'number', primary: true },
      val: { type: 'string', defaultRaw },
    },
  });
  const orm = await MikroORM.init({ entities: [entity], dbName: ':memory:' });

  try {
    await orm.schema.create();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  } finally {
    await orm.close(true);
  }
});
