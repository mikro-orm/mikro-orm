import { defineEntity, MikroORM, p, QueryFlag, ScalarReference, sql } from '@mikro-orm/sqlite';

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    data: p.json<any>().nullable(),
    extra: p.json<Record<string, unknown>>().fieldName('custom_data').nullable(),
  },
});

const Referenced = defineEntity({
  name: 'Referenced',
  properties: {
    id: p.integer().primary(),
    data: p.json<{ a: number; b?: number }>().ref(),
  },
});

const Details = defineEntity({
  name: 'Details',
  embeddable: true,
  properties: {
    jsonProp: p.json<Record<string, unknown>>().fieldName('payload'),
    label: p.string().nullable(),
  },
});

const Document = defineEntity({
  name: 'Document',
  properties: {
    id: p.integer().primary(),
    inline: p.embedded(Details),
    details: p.embedded(Details).object(),
    history: p.embedded(Details).array(),
  },
});

const Entry = defineEntity({
  name: 'Entry',
  embeddable: true,
  abstract: true,
  discriminatorColumn: 'kind',
  properties: { kind: p.string().fieldName('type') },
});

const Link = defineEntity({
  name: 'Link',
  embeddable: true,
  extends: Entry,
  discriminatorValue: 'link',
  properties: { value: () => p.manyToOne(Item) },
});

const Payload = defineEntity({
  name: 'Payload',
  embeddable: true,
  extends: Entry,
  discriminatorValue: 'payload',
  properties: { value: p.json<Record<string, unknown>>() },
});

const Log = defineEntity({
  name: 'Log',
  properties: {
    id: p.integer().primary(),
    current: () => p.embedded([Link, Payload]).object(),
    entries: () => p.embedded([Link, Payload]).array(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Item, Referenced, Details, Document, Entry, Link, Payload, Log],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  orm.em.clear();
  await orm.schema.clear();
});

afterAll(() => orm.close(true));

function values(a: number) {
  return { data: { a, b: undefined }, extra: { a, b: undefined } };
}

async function checkRows(...values: number[]) {
  const rows = await orm.em.execute('select data, custom_data from item order by id');
  expect(rows).toEqual(values.map(a => ({ data: JSON.stringify({ a }), custom_data: JSON.stringify({ a }) })));
}

test('nativeUpdate stores the same JSON as create and assign followed by flush', async () => {
  const em = orm.em.fork();
  const item = em.create(Item, { id: 1, ...values(1) });
  await em.flush();
  await checkRows(1);

  em.assign(item, values(2));
  await em.flush();
  await checkRows(2);

  await em.nativeUpdate(Item, 1, values(3));
  await checkRows(3);
});

test.each([true, false])(
  'insert and insertMany omit undefined keys (convertCustomTypes = %s)',
  async convertCustomTypes => {
    await orm.em.insert(Item, { id: 1, ...values(1) }, { convertCustomTypes });
    await orm.em.insertMany(
      Item,
      [
        { id: 2, ...values(2) },
        { id: 3, ...values(3) },
      ],
      { convertCustomTypes },
    );
    await checkRows(1, 2, 3);
  },
);

test.each([true, false])(
  'upsert inserts and updates detached copies (convertCustomTypes = %s)',
  async convertCustomTypes => {
    const em = orm.em.fork();
    const row = { id: 1, ...values(1) };
    const inserted = await em.upsert(Item, row, { convertCustomTypes });
    await checkRows(1);
    expect(inserted.data).toStrictEqual(row.data);
    expect(inserted.data).not.toBe(row.data);
    em.clear();

    const updated = await em.upsert(Item, { id: 1, ...values(2) }, { convertCustomTypes });
    await checkRows(2);
    expect(updated.data).toStrictEqual(values(2).data);
    em.clear();

    const [first, second] = await em.upsertMany(
      Item,
      [
        { id: 1, ...values(3) },
        { id: 2, ...values(4) },
      ],
      { convertCustomTypes },
    );
    await checkRows(3, 4);
    expect(first.data).toStrictEqual(values(3).data);
    expect(second.data).toStrictEqual(values(4).data);
  },
);

test.each([true, false])('upsert and upsertMany with a managed row (upsertManaged = %s)', async upsertManaged => {
  const em = orm.em.fork();
  const managed = em.create(Item, { id: 1, ...values(1) });
  await em.flush();

  orm.config.set('upsertManaged', upsertManaged);
  try {
    const updated = await em.upsert(Item, { id: 1, ...values(2) });
    expect(updated).toBe(managed);
    expect(updated.data).toStrictEqual(values(2).data);
    await checkRows(upsertManaged ? 2 : 1);
    await em.flush();
    await checkRows(2);

    const rows = [
      { id: 1, ...values(3) },
      { id: 2, ...values(4) },
    ];
    const [first, second] = await em.upsertMany(Item, rows);
    expect(first).toBe(managed);
    expect(first.data).toStrictEqual(values(3).data);
    expect(second.data).toStrictEqual(values(4).data);
    expect(first.data).not.toBe(rows[0].data);
    expect(second.data).not.toBe(rows[1].data);
    await checkRows(upsertManaged ? 3 : 2, 4);
    await em.flush();
    await checkRows(3, 4);
  } finally {
    orm.config.set('upsertManaged', true);
  }
});

test.each([true, false])('query builder insert and update (convertCustomTypes = %s)', async convert => {
  const qb = () => {
    const builder = orm.em.createQueryBuilder(Item);
    return convert ? builder : builder.unsetFlag(QueryFlag.CONVERT_CUSTOM_TYPES);
  };
  await qb()
    .insert([
      { id: 1, ...values(1) },
      { id: 2, ...values(2) },
    ])
    .execute();
  await checkRows(1, 2);
  await qb().update(values(3)).where({ id: 2 }).execute();
  await checkRows(1, 3);
});

test('JSON object keys, array elements and explicit nulls follow JSON.stringify', async () => {
  const data = { a: 1, nested: { x: 2, y: undefined }, list: [{ k: 1, u: undefined }] };
  await orm.em.insert(Item, { id: 1, data });
  await orm.em.insertMany(Item, [
    { id: 2, data: [{ a: 1, b: undefined }] },
    { id: 3, data: [1, undefined, 2] },
    { id: 4, data: { a: 1, b: null } },
  ]);
  expect(await orm.em.execute('select data from item order by id')).toEqual([
    { data: '{"a":1,"nested":{"x":2},"list":[{"k":1}]}' },
    { data: '[{"a":1}]' },
    { data: '[1,null,2]' },
    { data: '{"a":1,"b":null}' },
  ]);
  expect(data.nested).toHaveProperty('y', undefined);
});

test('where and having still normalize undefined inside JSON conditions', () => {
  const condition = { data: { $eq: { a: 1, b: undefined } } };
  const qb = orm.em.createQueryBuilder(Item).where(condition).groupBy('id').having(condition);
  expect(qb.getParams()).toStrictEqual([
    { a: 1, b: null },
    { a: 1, b: null },
  ]);
  expect(condition.data.$eq).toHaveProperty('b', undefined);
});

test.each([null, undefined])('top-level %s writes SQL NULL', async data => {
  await orm.em.insert(Item, { id: 1, data });
  await orm.em.insert(Item, { id: 2, data: { a: 1 } });
  await orm.em.nativeUpdate(Item, 2, { data });
  expect(await orm.em.execute('select data from item')).toEqual([{ data: null }, { data: null }]);
});

test('raw JSON expressions are passed through', async () => {
  await orm.em.insert(Item, { id: 1, data: sql`json_object('a', 1)` });
  await orm.em.insertMany(Item, [{ id: 2, data: sql`json_object('a', 2)` }]);
  expect(await orm.em.execute('select data from item order by id')).toEqual([{ data: '{"a":1}' }, { data: '{"a":2}' }]);
});

test('JSON arrays are a single value when custom type conversion is disabled', async () => {
  const data = [{ a: 1, b: undefined }, undefined, 2];
  await orm.em.createQueryBuilder(Item).unsetFlag(QueryFlag.CONVERT_CUSTOM_TYPES).insert({ id: 1, data }).execute();
  await orm.em.insertMany(Item, [{ id: 2, data }], { convertCustomTypes: false });
  expect(await orm.em.execute('select data from item order by id')).toEqual([
    { data: '[{"a":1},null,2]' },
    { data: '[{"a":1},null,2]' },
  ]);
});

test('JSON scalar references are unwrapped before serialization', async () => {
  const data = new ScalarReference({ a: 1, b: undefined });
  await orm.em.insert(Referenced, { id: 1, data });
  await orm.em.createQueryBuilder(Referenced).insert({ id: 2, data }).execute();
  expect(await orm.em.execute('select data from referenced order by id')).toEqual([
    { data: '{"a":1}' },
    { data: '{"a":1}' },
  ]);
});

test.each(['flush', 'insert', 'nativeUpdate', 'insertMany'] as const)('JSON in embeddables with %s', async method => {
  const details = { jsonProp: { a: 1, b: undefined }, label: undefined };
  const row = { id: 1, inline: details, details, history: [details] };
  const em = orm.em.fork();
  if (method === 'flush') {
    em.create(Document, row);
    await em.flush();
  } else if (method === 'nativeUpdate') {
    const initial = { jsonProp: {} };
    await em.insert(Document, { id: 1, inline: initial, details: initial, history: [] });
    await em.nativeUpdate(Document, 1, row);
  } else if (method === 'insertMany') {
    await em.insertMany(Document, [row]);
  } else {
    await em.insert(Document, row);
  }
  expect(await em.execute('select inline_payload, details, history from document')).toEqual([
    {
      inline_payload: '{"a":1}',
      details: '{"payload":{"a":1}}',
      history: '[{"payload":{"a":1}}]',
    },
  ]);
});

test('polymorphic embeddables distinguish a relation from a JSON property of the same name', async () => {
  const em = orm.em.fork();
  await em.insert(Item, { id: 1 });
  const item = em.getReference(Item, 1);
  const payload = { kind: 'payload' as const, value: { a: 1, b: undefined } };
  await em.insert(Log, {
    id: 1,
    current: payload,
    entries: [{ kind: 'link', value: item }, payload],
  });
  const [row] = await em.execute('select current, entries from log');
  expect(JSON.parse(row.current)).toEqual({ type: 'payload', value: { a: 1 } });
  expect(JSON.parse(row.entries)).toEqual([
    { type: 'link', value_id: 1 },
    { type: 'payload', value: { a: 1 } },
  ]);
});
