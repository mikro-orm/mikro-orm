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
      create function a."a b"() returns text language sql as 'select 1';
      create function a."a  b"() returns text language sql as 'select 2';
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
  ['string', 'text', `a.label('x'::character varying)`],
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
])('default expression of a %s (%s) column does not produce a diff after create: %s', async (...column) => {
  await expect(diffAfterCreate(column)).resolves.toBe('');
});

test.each<[type: string, columnType: string, from: string, to: string]>([
  ['string', 'text', `upper('x')`, `upper('y')`],
  ['string', 'text', `upper('a b')`, `upper('ab')`],
  ['string', 'text', `upper('x')`, `lower('x')`],
  ['string', 'text', `upper('x')`, `concat('x', 'y')`],
  ['string', 'text', `concat('a', '::text')`, `concat('a', '::int')`],
  ['string', 'text', `to_char('2020-01-01'::date, 'YYYY')`, `to_char('2020-01-01'::timestamp, 'YYYY')`],
  ['string', 'text', `a.gen()`, `b.gen()`],
  ['string', 'text', `a."a b"()`, `a."a  b"()`],
  ['string', 'text', `concat('interval ', 'a')`, `concat('interval  ', 'a')`],
  ['string', 'text', `jsonb_build_object('k', '{}'::jsonb)`, `jsonb_build_object('k', '{}')`],
  ['string', 'text', `concat_ws(',', '2020-01-01'::date)`, `concat_ws(',', '2020-01-01')`],
  ['number', 'int', `length('\\x616263'::bytea)`, `length('\\x616263')`],
  ['number', 'int', `a."😀"(1 + 2)`, `a."😀"((3 + 2))`],
  ['string', 'text', `now()::date`, `now()::time`],
  ['number', 'int', `1000`, `1000000`],
  ['number', 'int', `123`, `123123`],
  ['number', 'float8', `1000`, `1000000`],
  ['number', 'int', `2 * 3`, `23`],
  ['Date', 'timestamptz', `date_trunc('day', now())`, `date_trunc('hour', now())`],
  ['Date', 'timestamptz', `now()::date`, `now()::timestamp`],
  ['Date', 'timestamptz', `a.ts('A')`, `a.ts('a')`],
])('changing the default expression of a %s (%s) column is detected: %s -> %s', async (type, columnType, from, to) => {
  await expect(diffAfterCreate([type, columnType, from], [type, columnType, to])).resolves.toBe(
    `alter table "default_expression_entity" alter column "val" set default ${to};`,
  );
});

test.each([
  ['$$a  b$$', '$$a b$$'],
  ['$tag$a  b$tag$', '$tag$a b$tag$'],
  [`E'it\\'s  x'`, `E'it\\'s x'`],
  ['f(x)', 'fx'],
])('default expressions %s and %s are not the same', async (from, to) => {
  const orm = await MikroORM.init({ entities: [createEntity(['string', 'text', from])], dbName: 'memory://' });

  try {
    expect(orm.em.getPlatform().getSchemaHelper()!.isSameDefaultExpression(from, to)).toBe(false);
  } finally {
    await orm.close(true);
  }
});
