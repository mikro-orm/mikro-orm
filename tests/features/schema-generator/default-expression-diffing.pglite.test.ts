import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

type Column = [type: string, columnType: string, defaultRaw: string];

const createEntity = ([type, columnType, defaultRaw]: Column) =>
  new EntitySchema({
    name: 'DefaultExpressionEntity',
    properties: {
      id: { type: 'number', primary: true },
      val: { type, columnType, defaultRaw },
    },
  });

async function diffAfterCreate(from: Column, to?: Column) {
  const entity = createEntity(from);
  const orm = await MikroORM.init({ entities: [entity], dbName: 'memory://' });

  try {
    await orm.schema.execute(`
      create schema a;
      create schema b;
      create function a.gen() returns text language sql as 'select 1';
      create function b.gen() returns text language sql as 'select 2';
      create type a.mood as enum ('ok');
      create function a.label(val varchar) returns text language sql as 'select val';
      create function a.mood_label(val a.mood) returns text language sql as 'select val';
      create function a.ts(val text) returns timestamptz language sql as 'select now()';
      create function a."😀"(val int) returns int language sql as 'select val';
    `);
    await orm.schema.create();

    if (to) {
      orm.discoverEntity(createEntity(to), entity);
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
  ['string', 'text', `to_char(now() at time zone 'utc', 'YYYY')`],
  ['string', 'text', `now()::date`],
  ['string', 'text', `a.gen()`],
  ['string', 'text', `a.label('x')`],
  ['string', 'text', `a.mood_label('ok')`],
  ['string', 'text', `a.mood_label('ok'::a.mood)`],
  ['string', 'text[]', `array['a', 'b']`],
  ['number', 'int', `length('abc')`],
  ['number', 'int', `(1 + 2) * 3`],
  ['number', 'int', `1 + 2 * 3`],
  ['number', 'float8', `random() * 100::double precision`],
  ['string', 'text', `'a' || 'b' || 'c'`],
  ['Date', 'timestamptz', `date_trunc('day', now())`],
  ['Date', 'timestamptz', `now() + interval '1 day'`],
  ['Date', 'timestamptz', `now() + interval '1 minute'`],
  ['Date', 'timestamptz', `now()::date`],
  ['Date', 'timestamp', `timezone('utc', now())`],
  ['Date', 'date', `to_date('2020', 'YYYY')`],
  ['Date', 'timestamptz', `to_timestamp(0)`],
  ['Date', 'timestamptz', `'2024-01-01 10:00:00'`],
  ['Date', 'timestamptz', `'2024-01-01T10:00:00.500Z'`],
  ['Date', 'timestamptz', `'2024-01-01 10:00:00+0230'`],
  ['Date', 'timestamp(3)', `'2024-01-01'`],
  ['string', 'time(3)', `'10:00:00.50'`],
  ['string', 'interval', `'90 minutes'`],
  ['number', 'int', `'-5'`],
  ['number', 'float8', `-0.1`],
  ['number', 'float8', `1e+21`],
  ['number', 'float8', `random() * 10`],
  ['number', 'float4', `-1.50`],
  ['number', 'numeric(10,2)', `-1.5`],
])('default expression of a %s (%s) column does not produce a diff after create: %s', async (...column) => {
  await expect(diffAfterCreate(column)).resolves.toBe('');
});

test.each<[type: string, columnType: string, from: string, to: string]>([
  ['string', 'text', `upper('x')`, `upper('y')`],
  ['string', 'text', `upper('a b')`, `upper('ab')`],
  ['string', 'text', `upper('x')`, `lower('x')`],
  ['string', 'text', `'Draft'`, `'draft'`],
  ['string', 'text', `'2024-01-01'`, `'2024-01-01 00:00:00'`],
  ['string', 'text', `upper('x')`, `concat('x', 'y')`],
  ['string', 'text', `concat('a', '::text')`, `concat('a', '::int')`],
  ['string', 'text', `a.gen()`, `b.gen()`],
  ['string', 'text', `concat('a , b', 'c')`, `concat('a, b', 'c')`],
  ['string', 'text', `upper('(a)')`, `upper('a')`],
  ['number', 'int', `a."😀"(1 + 2)`, `a."😀"((3 + 2))`],
  ['string', 'text', `now()::date`, `now()::time`],
  ['number', 'int', `1000`, `1000000`],
  ['number', 'int', `123`, `123123`],
  ['number', 'float8', `1000`, `1000000`],
  ['number', 'float8', `-0.1`, `0.1`],
  ['number', 'float8', `random() * 10`, `random() * 100`],
  ['number', 'int', `2 * 3`, `23`],
  ['Date', 'timestamptz', `date_trunc('day', now())`, `date_trunc('hour', now())`],
  ['Date', 'timestamptz', `now()::date`, `now()::timestamp`],
  ['Date', 'timestamptz', `a.ts('A')`, `a.ts('a')`],
  ['Date', 'timestamptz', `'2024-01-01 10:00:00'`, `'2024-01-01 10:00:00.001'`],
  ['Date', 'timestamptz', `'2024-01-01 10:00:00Z'`, `'2024-01-01 10:00:00+01'`],
  ['string', 'interval', `'90 minutes'`, `'90 seconds'`],
])('changing the default expression of a %s (%s) column is detected: %s -> %s', async (type, columnType, from, to) => {
  await expect(diffAfterCreate([type, columnType, from], [type, columnType, to])).resolves.toBe(
    `alter table "default_expression_entity" alter column "val" set default ${to};`,
  );
});

test('removing the parentheses of a call does not make two default expressions the same', async () => {
  const orm = await MikroORM.init({ entities: [createEntity(['string', 'text', 'f(x)'])], dbName: 'memory://' });

  try {
    expect(orm.em.getPlatform().getSchemaHelper()!.isSameDefaultExpression('f(x)', 'fx')).toBe(false);
  } finally {
    await orm.close(true);
  }
});
