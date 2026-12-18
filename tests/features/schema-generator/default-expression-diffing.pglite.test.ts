import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

type Column = [type: string, columnType: string, defaultRaw: string];

const createEntity = (columns: Column[]) =>
  new EntitySchema({
    name: 'DefaultExpressionEntity',
    properties: {
      id: { type: 'number', primary: true },
      ...Object.fromEntries(
        columns.map(([type, columnType, defaultRaw], idx) => [`c${idx}`, { type, columnType, defaultRaw }]),
      ),
    },
  });

async function diffAfterCreate(from: Column, to?: Column) {
  const entity = createEntity([from]);
  const orm = await MikroORM.init({ entities: [entity], dbName: 'memory://' });

  try {
    await orm.schema.create();

    if (to) {
      orm.discoverEntity(createEntity([to]), entity);
    }

    return (await orm.schema.getUpdateSchemaSQL({ wrap: false })).trim();
  } finally {
    await orm.close(true);
  }
}

test.each<Column>([
  ['string', 'text', `upper('x')`],
  ['string', 'varchar(4)', `to_char(now(), 'YYYY')`],
  ['string', 'text', `'a' || 'b'`],
  ['string', 'text', `coalesce(current_setting('app.tenant', true), 'none')`],
  ['string', 'text', `upper('x'::varchar)`],
  ['string', 'text', `to_char(now() at time zone 'utc', 'YYYY')`],
  ['string', 'text[]', `array['a', 'b']`],
  ['number', 'int', `length('abc')`],
  ['Date', 'timestamptz', `date_trunc('day', now())`],
  ['Date', 'timestamptz', `now() + interval '1 day'`],
  ['Date', 'timestamp', `timezone('utc', now())`],
])('default expression of a %s (%s) column does not produce a diff after create: %s', async (...column) => {
  await expect(diffAfterCreate(column)).resolves.toBe('');
});

test.each<[from: Column, to: Column]>([
  [
    ['string', 'text', `upper('x')`],
    ['string', 'text', `upper('y')`],
  ],
  [
    ['string', 'text', `upper('a b')`],
    ['string', 'text', `upper('ab')`],
  ],
  [
    ['string', 'text', `concat('a', '::text')`],
    ['string', 'text', `concat('a', '::int')`],
  ],
  [
    ['string', 'text', `upper('x')`],
    ['string', 'text', `lower('x')`],
  ],
  [
    ['Date', 'timestamptz', `date_trunc('day', now())`],
    ['Date', 'timestamptz', `date_trunc('hour', now())`],
  ],
])('changing a default expression is detected: %j -> %j', async (from, to) => {
  await expect(diffAfterCreate(from, to)).resolves.toBe(
    `alter table "default_expression_entity" alter column "c0" set default ${to[2]};`,
  );
});
