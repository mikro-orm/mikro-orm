import { EntitySchema, MikroORM } from '@mikro-orm/mysql';

type Column = [type: string, columnType: string, defaultRaw: string];

const createEntity = ([type, columnType, defaultRaw]: Column) =>
  new EntitySchema({
    name: 'DefaultExpressionEntity',
    properties: {
      id: { type: 'number', primary: true },
      val: { type, columnType, defaultRaw },
    },
  });

async function withSchema<T>(column: Column, cb: (orm: MikroORM, change: (to: Column) => void) => Promise<T>) {
  const entity = createEntity(column);
  const orm = await MikroORM.init({
    entities: [entity],
    dbName: 'mikro_orm_test_default_expression',
    port: 3308,
  });

  try {
    await orm.schema.refresh();
    return await cb(orm, to => orm.discoverEntity(createEntity(to), entity));
  } finally {
    await orm.close(true);
  }
}

test.each<Column>([
  ['string', 'varchar(36)', `(uuid())`],
  ['string', 'varchar(36)', `(replace(uuid(), '-', ''))`],
  ['string', 'varchar(36)', `(UUID())`],
  ['string', 'varchar(20)', `(concat('it''s', ' ', "a \\"b\\""))`],
  ['string', 'varchar(20)', `('x')`],
  ['string', 'varchar(20)', `(current_date)`],
  ['string', 'varchar(20)', `''`],
  ['string', 'varchar(20)', `'uuid()'`],
  ['string', 'text', `(uuid())`],
  ['string', 'text', `uuid()`],
  ['string', 'binary(16)', `(uuid_to_bin(uuid(), 1))`],
  ['json', 'json', `(json_object())`],
  ['json', 'json', `(json_object('a', 1, 'b', json_array()))`],
  ['json', 'json', `('{"a": "it''s"}')`],
  ['json', 'json', `(cast('[]' as json))`],
  ['number', 'int', `(1 + 2)`],
  ['number', 'int', `(5)`],
  ['number', 'int', `'5'`],
  ['number', 'double', `1.50`],
  ['number', 'double', `-0.1`],
  ['number', 'double', `1e+21`],
  ['number', 'double', `(rand() * 10)`],
  ['string', 'date', `'2024-01-01'`],
  ['string', 'date', `(current_date + interval 1 day)`],
  ['string', 'time', `'10:00:00'`],
  ['string', 'time(3)', `'10:00:00'`],
  ['string', 'time', `(current_time)`],
  ['Date', 'datetime', `'2024-01-01'`],
  ['Date', 'datetime', `'2024-01-01 10:00:00'`],
  ['Date', 'datetime(3)', `'2024-01-01T10:00:00.5'`],
  ['Date', 'timestamp', `'2024-01-01 10:00:00'`],
  ['Date', 'datetime', `(now() + interval 1 day)`],
  ['Date', 'datetime', `(current_timestamp() + INTERVAL 1 DAY)`],
  ['unknown', `set('a','b')`, `'a,b'`],
])('default of a %s (%s) column does not produce a diff after create: %s', async (...column) => {
  await withSchema(column, async orm => {
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });
});

test.each<[type: string, columnType: string, from: string, to: string]>([
  ['string', 'varchar(36)', `(uuid())`, `'uuid()'`],
  ['string', 'varchar(36)', `'uuid()'`, `(uuid())`],
  ['string', 'varchar(36)', `(lower('a b'))`, `(lower('ab'))`],
  ['string', 'varchar(36)', `(concat('a', 'b'))`, `(concat('a', 'B'))`],
  ['string', 'varchar(36)', `(concat('(a)', 'b'))`, `(concat('a', 'b'))`],
  ['string', 'varchar(36)', `'Draft'`, `'draft'`],
  ['string', 'varchar(36)', `''`, `'draft'`],
  ['string', 'varchar(36)', `'2024-01-01'`, `'2024-01-01 00:00:00'`],
  ['json', 'json', `('{"a": "x"}')`, `(json_object('a', 'x'))`],
  ['json', 'json', `(json_object('a', 1))`, `(json_object('a', 2))`],
  ['number', 'int', `(2 * 3)`, `(23)`],
  ['number', 'double', `1.5`, `1.51`],
  ['string', 'date', `'2024-01-01'`, `'2024-01-02'`],
  ['string', 'time', `'10:00:00'`, `'10:00:01'`],
  ['Date', 'datetime(3)', `'2024-01-01 10:00:00.5'`, `'2024-01-01 10:00:00.05'`],
  ['Date', 'datetime', `'2024-01-01 10:00:00'`, `'2024-01-01 22:00:00'`],
  ['Date', 'datetime', `(now() + interval 1 day)`, `(now() + interval 2 day)`],
])('changing the default of a %s (%s) column is detected: %s -> %s', async (type, columnType, from, to) => {
  await withSchema([type, columnType, from], async (orm, change) => {
    change([type, columnType, to]);
    const diff = await orm.schema.getUpdateSchemaMigrationSQL({ wrap: false });
    expect(diff.up).toBe(
      `alter table \`default_expression_entity\` modify \`val\` ${columnType} not null default ${to};\n`,
    );

    // the introspected default used in the down migration is a valid one
    await orm.schema.execute(diff.up);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    await orm.schema.execute(diff.down);
    change([type, columnType, from]);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });
});
