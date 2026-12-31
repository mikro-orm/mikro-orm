import { defineEntity, MikroORM, p, raw } from '@mikro-orm/sqlite';

const Shelf = defineEntity({
  name: 'Shelf',
  properties: { id: p.integer().primary(), name: p.string() },
});

const Slot = defineEntity({
  name: 'Slot',
  properties: {
    shelf: () => p.manyToOne(Shelf).primary(),
    position: p.integer().primary(),
    label: p.string(),
    code: p.integer().unique(),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: { slot: () => p.manyToOne(Slot).primary(), name: p.string().primary() },
});

const Badge = defineEntity({
  name: 'Badge',
  properties: { slot: () => p.manyToOne(Slot).targetKey('code').primary(), kind: p.string().primary() },
});

const Deep = defineEntity({
  name: 'Deep',
  properties: { tag: () => p.manyToOne(Tag).primary(), n: p.integer().primary() },
});

const Detail = defineEntity({
  name: 'Detail',
  properties: { slot: () => p.oneToOne(Slot).primary(), note: p.string() },
});

const Inner = defineEntity({
  name: 'Inner',
  embeddable: true,
  properties: { slot: () => p.manyToOne(Slot) },
});

const Place = defineEntity({
  name: 'Place',
  embeddable: true,
  properties: { slot: () => p.manyToOne(Slot), inner: () => p.embedded(Inner) },
});

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    slot: () => p.manyToOne(Slot),
    tag: () => p.manyToOne(Tag),
    deep: () => p.manyToOne(Deep),
    detail: () => p.manyToOne(Detail),
    place: () => p.embedded(Place),
  },
});

const PlainSlot = defineEntity({
  name: 'PlainSlot',
  properties: { a: p.integer().primary(), b: p.integer().primary() },
});

const TaggedSlot = defineEntity({
  name: 'TaggedSlot',
  properties: { a: p.integer().primary(), b: p.integer().primary(), tag: () => p.manyToOne(Tag) },
});

const Like = defineEntity({
  name: 'Like',
  properties: { id: p.integer().primary(), target: () => p.manyToOne([PlainSlot, TaggedSlot]) },
});

const entities = [Shelf, Slot, Tag, Badge, Deep, Detail, Inner, Place, Item, PlainSlot, TaggedSlot, Like];
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities, dbName: ':memory:' });
  await orm.schema.create();

  const em = orm.em.fork();
  const shelf = em.create(Shelf, { id: 1, name: 'main' });

  for (const position of [1, 2]) {
    const slot = em.create(Slot, { shelf, position, label: `s${position}`, code: 10 + position });
    const tag = em.create(Tag, { slot, name: 'a' });
    em.create(Item, {
      id: position,
      slot,
      tag,
      deep: em.create(Deep, { tag, n: 7 }),
      detail: em.create(Detail, { slot, note: 'x' }),
      place: { slot, inner: { slot } },
    });
    em.create(Badge, { slot, kind: 'k' });
    em.create(Like, { id: position, target: em.create(TaggedSlot, { a: 5, b: position, tag }) as any });
  }

  await em.flush();
});

afterAll(() => orm.close(true));

const ids = async (where: any) => {
  const items = await orm.em.fork().find(Item, where, { orderBy: { id: 'asc' } });
  return items.map(i => i.id);
};

test.each([
  ['relation in the key', (name: string) => ({ slot: { shelf: { id: 1, name }, position: 2 } }), 'main'],
  ['nested key', (label: string) => ({ tag: { slot: { shelf: 1, position: 2, label }, name: 'a' } }), 's2'],
  [
    'group operator',
    (name: string) => ({ slot: { shelf: { id: 1, $or: [{ name }, { name: 'nope' }] }, position: 2 } }),
    'main',
  ],
  ['raw key', (name: string) => ({ slot: { shelf: 1, position: 2, [raw('?', [name])]: 'main' } }), 'main'],
])('conditions next to the key are kept: %s', async (_, where, match) => {
  await expect(ids(where(match))).resolves.toEqual([2]);
  await expect(ids(where('other'))).resolves.toEqual([]);
});

test('conditions next to the key are kept with `targetKey`', async () => {
  const em = orm.em.fork();
  await expect(em.count(Badge, { slot: { code: 12, label: 's2' }, kind: 'k' })).resolves.toBe(1);
  await expect(em.count(Badge, { slot: { code: 12, label: 'other' }, kind: 'k' })).resolves.toBe(0);
  const eq = (label: string) => ({ $and: [{ slot: { code: 12, label }, kind: 'k' }] });
  await expect(em.count(Badge, eq('s2'))).resolves.toBe(1);
  await expect(em.count(Badge, eq('other'))).resolves.toBe(0);
});

test('conditions next to the key are kept in native queries', async () => {
  const em = orm.em.fork();
  const where = { slot: { shelf: { id: 1, name: 'other' }, position: 2 } };
  await em.transactional(async tx => {
    await expect(tx.nativeUpdate(Item, where, { id: 2 })).resolves.toBe(0);
    await expect(tx.nativeDelete(Item, where)).resolves.toBe(0);
  });
});

test('order by parts of a composite key', async () => {
  const em = orm.em.fork();
  const tags = await em.find(Tag, {}, { orderBy: { slot: { shelf: 'asc', position: 'desc' }, name: 'asc' } });
  expect(tags.map(t => t.slot.position)).toEqual([2, 1]);
  const items = await em.find(Item, {}, { orderBy: { detail: { slot: { shelf: 'asc', position: 'desc' } } } });
  expect(items.map(i => i.id)).toEqual([2, 1]);
  const direct = await em.find(Item, {}, { orderBy: { slot: { shelf: 'asc', position: 'desc' } } });
  expect(direct.map(i => i.id)).toEqual([2, 1]);
});

test.each([
  ['object', { shelf: 1, position: 2 }],
  ['list', [{ shelf: 1, position: 2 }]],
  ['$in', { $in: [{ shelf: 1, position: 2 }] }],
  ['$ne', { $ne: { shelf: 1, position: 1 } }],
])('composite FK in an embeddable: %s', async (_, slot) => {
  await expect(ids({ place: { slot } })).resolves.toEqual([2]);
  await expect(ids({ place: { inner: { slot } } })).resolves.toEqual([2]);
});

test('PK object with a list of values for one part of the key', async () => {
  await expect(ids({ slot: { shelf: [1, 5], position: 2 } })).resolves.toEqual([2]);
  await expect(ids({ slot: { shelf: [5, 6], position: 2 } })).resolves.toEqual([]);
});

test('PK object with a flat tuple of a nested key', async () => {
  await expect(ids({ deep: { $in: [{ tag: [1, 2, 'a'], n: 7 }] } })).resolves.toEqual([2]);
  await expect(ids({ deep: { $ne: { tag: [1, 1, 'a'], n: 7 } } })).resolves.toEqual([2]);
});

test('relation of a polymorphic target other than the first one', async () => {
  const where = { target: { tag: { slot: { shelf: 1, position: 2 }, name: 'a' } } };
  const likes = await orm.em.fork().find(Like, where as any);
  expect(likes.map(l => l.id)).toEqual([2]);
});

test('lists of entities with entity classes shared by more ORM instances', async () => {
  const other = await MikroORM.init({ entities, dbName: ':memory:' });
  const em = orm.em.fork();
  const slot = await em.findOneOrFail(Slot, { position: 2 });
  await expect(ids({ slot: [slot, { shelf: 1, position: 1 }] })).resolves.toEqual([1, 2]);
  const details = await em.find(Detail, {}, { populate: ['slot'] });
  await expect(ids({ detail: details })).resolves.toEqual([1, 2]);
  await other.close(true);
});
