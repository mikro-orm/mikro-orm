import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Details = defineEntity({
  name: 'Details',
  embeddable: true,
  properties: {
    label: p.string().nullable(),
    data: p.json<{ a: number; b?: string }>().nullable(),
  },
});

const Thing = defineEntity({
  name: 'Thing',
  properties: {
    id: p.integer().primary(),
    data: p.json<{ a: number; b?: string; c?: { d?: string }; e?: unknown[] }>().nullable(),
    inline: () => p.embedded(Details).nullable(),
    object: () => p.embedded(Details).object().nullable(),
    list: () => p.embedded(Details).array().nullable(),
  },
});

// both variants declare `value`, once as JSON and once as a relation
const Base = defineEntity({
  name: 'Base',
  embeddable: true,
  abstract: true,
  discriminatorColumn: 'kind',
  properties: { kind: p.string() },
});

const Payload = defineEntity({
  name: 'Payload',
  embeddable: true,
  extends: Base,
  discriminatorValue: 'payload',
  properties: { value: p.json<unknown>() },
});

const Link = defineEntity({
  name: 'Link',
  embeddable: true,
  extends: Base,
  discriminatorValue: 'link',
  properties: { value: () => p.manyToOne(Thing) },
});

const Body = defineEntity({
  name: 'Body',
  embeddable: true,
  abstract: true,
  discriminatorColumn: 'kind',
  properties: { kind: p.string() },
});

const TextBody = defineEntity({
  name: 'TextBody',
  embeddable: true,
  extends: Body,
  discriminatorValue: 'text',
  properties: { value: p.string() },
});

const JsonBody = defineEntity({
  name: 'JsonBody',
  embeddable: true,
  extends: Body,
  discriminatorValue: 'json',
  properties: { value: p.json<unknown>() },
});

const Log = defineEntity({
  name: 'Log',
  properties: {
    id: p.integer().primary(),
    entry: () => p.embedded([Payload, Link]).object().nullable(),
    body: () => p.embedded([JsonBody, TextBody]).object().nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Thing, Details, Base, Payload, Link, Body, JsonBody, TextBody, Log],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));
beforeEach(() => orm.schema.clear());

const payload = () => ({
  data: { a: 1, b: undefined, c: { d: undefined }, e: [undefined, { f: undefined }] },
  inline: { label: 'x', data: { a: 1, b: undefined } },
  object: { label: undefined, data: { a: 1, b: undefined } },
  list: [{ label: undefined, data: { a: 1, b: undefined } }],
});

const seed = async () => {
  await orm.em.getConnection().execute('insert into thing (id) values (1)');
};

test.each<[string, () => Promise<unknown>]>([
  [
    'create + flush',
    async () => {
      const em = orm.em.fork();
      em.create(Thing, { id: 1, ...payload() });
      await em.flush();
    },
  ],
  ['insert', () => orm.em.fork().insert(Thing, { id: 1, ...payload() })],
  [
    'nativeUpdate',
    async () => {
      await seed();
      await orm.em.fork().nativeUpdate(Thing, { id: 1 }, payload());
    },
  ],
  ['upsert', () => orm.em.fork().upsert(Thing, { id: 1, ...payload() })],
  [
    'upsert of a managed entity',
    async () => {
      await seed();
      const em = orm.em.fork();
      await em.findOneOrFail(Thing, 1);
      await em.upsert(Thing, { id: 1, ...payload() });
      await em.flush();
    },
  ],
  [
    'upsertMany',
    () =>
      orm.em.fork().upsertMany(Thing, [
        { id: 1, ...payload() },
        { id: 2, ...payload() },
      ]),
  ],
  [
    'upsertMany of a managed entity',
    async () => {
      await seed();
      const em = orm.em.fork();
      await em.findOneOrFail(Thing, 1);
      await em.upsertMany(Thing, [{ id: 1, ...payload() }]);
      await em.flush();
    },
  ],
  [
    'qb.insert',
    () =>
      orm.em
        .fork()
        .createQueryBuilder(Thing)
        .insert({ id: 1, ...payload() })
        .execute(),
  ],
  [
    'qb.update',
    async () => {
      await seed();
      await orm.em.fork().createQueryBuilder(Thing).update(payload()).where({ id: 1 }).execute();
    },
  ],
])('%s omits undefined keys inside JSON values', async (_, write) => {
  await write();
  const [row] = await orm.em.getConnection().execute('select * from thing where id = 1');
  expect(row).toEqual({
    id: 1,
    data: '{"a":1,"c":{},"e":[null,{}]}',
    inline_label: 'x',
    inline_data: '{"a":1}',
    object: '{"data":{"a":1}}',
    list: '[{"data":{"a":1}}]',
  });
});

test('insertMany omits undefined keys inside JSON values', async () => {
  await orm.em.fork().insertMany(Thing, [
    {
      id: 1,
      data: payload().data,
      object: { label: undefined },
      list: [{ label: undefined }, { label: 'x' }],
    },
  ]);
  const [row] = await orm.em.getConnection().execute('select data, object, list from thing where id = 1');
  expect(row).toEqual({
    data: '{"a":1,"c":{},"e":[null,{}]}',
    object: '{}',
    list: '[{},{"label":"x"}]',
  });
});

test('undefined still means null for the columns', async () => {
  const em = orm.em.fork();
  await em.insert(Thing, { id: 1, ...payload() });
  await em.nativeUpdate(
    Thing,
    { id: 1 },
    { data: undefined, inline: { label: undefined, data: undefined }, object: undefined, list: undefined },
  );
  const [row] = await orm.em.getConnection().execute('select * from thing where id = 1');
  expect(row).toEqual({ id: 1, data: null, inline_label: null, inline_data: null, object: null, list: null });
});

test('relation sharing its name with a JSON property of another embeddable variant', async () => {
  const em = orm.em.fork();
  await em.insert(Thing, { id: 1 });
  const thing = await em.findOneOrFail(Thing, 1);
  await em.insert(Log, { id: 1, entry: { kind: 'link', value: thing } as never });
  await em.insert(Log, { id: 2, entry: { kind: 'payload', value: [{ a: 1, b: undefined }] } as never });
  const rows = await orm.em.getConnection().execute('select entry from log order by id');
  expect(rows.map((row: any) => JSON.parse(row.entry))).toEqual([
    { kind: 'link', value_id: 1 },
    { kind: 'payload', value: [{ a: 1 }] },
  ]);
});

test('JSON property sharing its name with a string property of another embeddable variant', async () => {
  await orm.em.fork().insert(Log, { id: 1, body: { kind: 'json', value: { a: 1, b: undefined } } as never });
  const [row] = await orm.em.getConnection().execute('select body from log');
  expect(JSON.parse(row.body)).toEqual({ kind: 'json', value: { a: 1 } });
});

test('entities inside JSON values are still replaced with their primary keys', async () => {
  const em = orm.em.fork();
  await em.insert(Thing, { id: 1 });
  const thing = await em.findOneOrFail(Thing, 1);
  await em.insert(Thing, { id: 2, data: { a: 1, b: undefined, e: [thing] } });
  const [row] = await orm.em.getConnection().execute('select data from thing where id = 2');
  expect(row.data).toBe('{"a":1,"e":[1]}');
});
