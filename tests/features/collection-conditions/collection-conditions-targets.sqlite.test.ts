import { Collection, defineEntity, MikroORM, p, Type } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

class PrefixedId extends Type<string, number> {
  override convertToDatabaseValue(value: string) {
    return typeof value === 'string' ? +value.replace('id-', '') : value;
  }

  override convertToJSValue(value: number) {
    return typeof value === 'number' ? `id-${value}` : value;
  }

  override getColumnType() {
    return 'integer';
  }
}

// single table inheritance
const Person = defineEntity({
  name: 'Person',
  discriminatorColumn: 'type',
  discriminatorValue: 'person',
  properties: { id: p.integer().primary(), name: p.string() },
});
const Employee = defineEntity({
  name: 'Employee',
  discriminatorValue: 'employee',
  extends: Person,
  properties: { boss: () => p.manyToOne(Company).nullable() },
});
const Manager = defineEntity({
  name: 'Manager',
  discriminatorValue: 'manager',
  extends: Employee,
  properties: { level: p.integer().nullable() },
});

// table per type
const Asset = defineEntity({
  name: 'Asset',
  inheritance: 'tpt',
  properties: { id: p.integer().primary(), name: p.string(), company: () => p.manyToOne(Company).nullable() },
});
const Car = defineEntity({
  name: 'Car',
  extends: Asset,
  properties: { plate: p.string(), garage: () => p.manyToOne(Company).nullable() },
});

const Company = defineEntity({
  name: 'Company',
  properties: {
    id: p.integer().primary(),
    employees: () => p.oneToMany(Employee).mappedBy('boss'),
    people: () => p.manyToMany(Person),
    managers: () => p.manyToMany(Manager),
    assets: () => p.oneToMany(Asset).mappedBy('company'),
    cars: () => p.oneToMany(Car).mappedBy('garage'),
    pool: () => p.manyToMany(Car),
    comments: () => p.oneToMany(Comment).mappedBy('subject'),
  },
});

// polymorphic 1:m
const Comment = defineEntity({
  name: 'Comment',
  properties: { id: p.integer().primary(), subject: () => p.manyToOne([Company, Post]).nullable() },
});

// polymorphic m:n, both with multiple owners and multiple targets
const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    posts: () => p.manyToMany(Post).mappedBy('tags'),
    videos: () => p.manyToMany(Video).mappedBy('tags'),
    owners: () => p.manyToMany([Post, Video] as any).mappedBy('tags' as never),
  },
});
const Post = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    tags: () => p.manyToMany(Tag).owner().inversedBy('posts').pivotTable('taggables').discriminator('taggable'),
    attachments: () =>
      p
        .manyToMany([Image, Video] as any)
        .owner()
        .pivotTable('attachables')
        .discriminator('attachable'),
    comments: () => p.oneToMany(Comment).mappedBy('subject'),
  },
});
const Video = defineEntity({
  name: 'Video',
  properties: {
    id: p.integer().primary(),
    tags: () => p.manyToMany(Tag).owner().inversedBy('videos').pivotTable('taggables').discriminator('taggable'),
    posts: () => p.manyToMany(Post).mappedBy('attachments'),
  },
});
const Image = defineEntity({
  name: 'Image',
  properties: { id: p.integer().primary(), posts: () => p.manyToMany(Post).mappedBy('attachments') },
});

// custom types and composite keys
const Shelf = defineEntity({
  name: 'Shelf',
  properties: {
    id: p.integer().primary(),
    slots: () => p.oneToMany(Slot).mappedBy('shelf'),
    featured: () => p.manyToMany(Slot),
    linked: () => p.manyToMany(Shelf),
    boxes: () => p.manyToMany(Box),
    cells: () => p.manyToMany(Cell),
  },
});
const Box = defineEntity({
  name: 'Box',
  properties: {
    id: p.type(PrefixedId).primary().$type<string>(),
    linked: () => p.manyToMany(Box),
    shelves: () => p.manyToMany(Shelf).mappedBy('boxes'),
    children: () => p.oneToMany(Box).mappedBy('parent'),
    parent: () => p.manyToOne(Box).nullable(),
  },
});
const Slot = defineEntity({
  name: 'Slot',
  properties: {
    shelf: () => p.manyToOne(Shelf).primary(),
    position: p.integer().primary(),
    label: p.string(),
    items: () => p.oneToMany(Item).mappedBy('slot'),
    shelves: () => p.manyToMany(Shelf).mappedBy('featured'),
  },
});
const Item = defineEntity({
  name: 'Item',
  properties: { id: p.integer().primary(), slot: () => p.manyToOne(Slot).nullable() },
});

// nested composite keys with custom types
const Drawer = defineEntity({
  name: 'Drawer',
  properties: {
    box: () => p.manyToOne(Box).primary(),
    no: p.integer().primary(),
    label: p.string(),
    cells: () => p.oneToMany(Cell).mappedBy('drawer'),
  },
});
const Cell = defineEntity({
  name: 'Cell',
  properties: {
    drawer: () => p.manyToOne(Drawer).primary(),
    no: p.integer().primary(),
    label: p.string(),
    parts: () => p.oneToMany(Part).mappedBy('cell'),
  },
});
const Part = defineEntity({
  name: 'Part',
  properties: { id: p.integer().primary(), cell: () => p.manyToOne(Cell).nullable() },
});

const all = [
  Person,
  Employee,
  Manager,
  Asset,
  Car,
  Company,
  Comment,
  Tag,
  Post,
  Video,
  Image,
  Shelf,
  Box,
  Slot,
  Item,
  Drawer,
  Cell,
  Part,
];
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: all as any[], dbName: ':memory:', colors: false });
  await orm.schema.create();
  const em = orm.em.fork();
  const c1 = em.create(Company, { id: 1 });
  const c2 = em.create(Company, { id: 2 });
  const p1 = em.create(Person, { id: 1, name: 'p1' });
  const e2 = em.create(Employee, { id: 2, name: 'e2', boss: c1 });
  const m3 = em.create(Manager, { id: 3, name: 'm3', boss: c1 });
  const m4 = em.create(Manager, { id: 4, name: 'm4', boss: c2 });
  c1.people.add(p1, e2, m3);
  c1.managers.add(m3, m4);
  em.create(Asset, { id: 1, name: 'a1', company: c1 });
  const car2 = em.create(Car, { id: 2, name: 'c2', plate: 'x', company: c1, garage: c2 });
  const car3 = em.create(Car, { id: 3, name: 'c3', plate: 'y', company: c2, garage: c1 });
  c1.pool.add(car2, car3);
  const tags = [1, 2, 3, 4].map(id => em.create(Tag, { id }));
  const post = em.create(Post, { id: 1, tags: [tags[0], tags[1]] });
  em.create(Post, { id: 2, tags: [tags[3]] });
  const video = em.create(Video, { id: 1, tags: [tags[1], tags[2]] });
  const images = [1, 2].map(id => em.create(Image, { id }));
  (post.attachments as Collection<any>).add(images[1], video);
  em.create(Comment, { id: 1, subject: c1 });
  em.create(Comment, { id: 2, subject: post });
  em.create(Comment, { id: 3 });
  const s1 = em.create(Shelf, { id: 1 });
  const s2 = em.create(Shelf, { id: 2 });
  const b1 = em.create(Box, { id: 'id-1' });
  const b2 = em.create(Box, { id: 'id-2', parent: b1 });
  b1.linked.add(b2);
  s1.boxes.add(b2);
  const slots = [s1, s1, s2].map((shelf, idx) => em.create(Slot, { shelf, position: idx + 1, label: `s${idx + 1}` }));
  s1.featured.add(slots[1], slots[2]);
  s1.linked.add(s2);
  [...slots, null].forEach((slot, idx) => em.create(Item, { id: idx + 1, slot }));
  const d1 = em.create(Drawer, { box: b1, no: 1, label: 'd1' });
  const d2 = em.create(Drawer, { box: b2, no: 1, label: 'd2' });
  const cells = [d1, d1, d2].map((drawer, i) => em.create(Cell, { drawer, no: i + 1, label: `c${i + 1}` }));
  s1.cells.add(cells[1], cells[2]);
  [...cells, null].forEach((cell, idx) => em.create(Part, { id: idx + 1, cell }));
  await em.flush();
});

afterAll(() => orm.close(true));

const cases: [string, any, any, any, (owner: any) => any, unknown[]][] = [
  ['STI 1:m', Employee, Company, 1, c => ({ id: c.employees }), [2, 3]],
  ['STI 1:m, child entity', Manager, Company, 1, c => ({ id: c.employees }), [3]],
  ['STI 1:m, root entity', Person, Company, 1, c => ({ id: c.employees }), [2, 3]],
  ['STI 1:m, root entity $nin', Person, Company, 1, c => ({ id: { $nin: c.employees } }), [1, 4]],
  ['STI m:n', Person, Company, 1, c => ({ id: c.people }), [1, 2, 3]],
  ['STI m:n, child entity', Employee, Company, 1, c => ({ id: c.people }), [2, 3]],
  ['STI m:n, child target', Person, Company, 1, c => ({ id: c.managers }), [3, 4]],
  ['TPT 1:m', Asset, Company, 1, c => ({ id: c.assets }), [1, 2]],
  ['TPT 1:m, child entity', Car, Company, 1, c => ({ id: c.assets }), [2]],
  ['TPT 1:m, child entity $nin', Car, Company, 1, c => ({ id: { $nin: c.assets } }), [3]],
  ['TPT 1:m, child target', Car, Company, 1, c => ({ id: c.cars }), [3]],
  ['TPT 1:m, root entity', Asset, Company, 1, c => ({ id: c.cars }), [3]],
  ['TPT m:n', Car, Company, 1, c => ({ id: c.pool }), [2, 3]],
  ['TPT m:n, root entity', Asset, Company, 1, c => ({ id: { $nin: c.pool } }), [1]],
  ['polymorphic 1:m', Comment, Company, 1, c => ({ id: c.comments }), [1]],
  ['polymorphic 1:m, other owner', Comment, Post, 1, c => ({ id: c.comments }), [2]],
  ['polymorphic 1:m $nin', Comment, Post, 1, c => ({ id: { $nin: c.comments } }), [1, 3]],
  ['polymorphic m:n owner', Tag, Post, 1, c => ({ id: c.tags }), [1, 2]],
  ['polymorphic m:n owner, other type', Tag, Video, 1, c => ({ id: c.tags }), [2, 3]],
  ['polymorphic m:n owner $nin', Tag, Post, 1, c => ({ id: { $nin: c.tags } }), [3, 4]],
  ['polymorphic m:n inverse', Post, Tag, 2, c => ({ id: c.posts }), [1]],
  ['polymorphic m:n inverse, other type', Video, Tag, 4, c => ({ id: c.videos }), []],
  ['polymorphic m:n relation', Post, Video, 1, c => ({ tags: c.tags }), [1]],
  ['polymorphic m:n merged inverse', Post, Tag, 2, c => ({ id: c.owners }), [1]],
  ['polymorphic m:n merged inverse, other type', Video, Tag, 3, c => ({ id: c.owners }), [1]],
  ['polymorphic m:n merged inverse, no items', Post, Tag, 3, c => ({ id: c.owners }), []],
  ['union target m:n', Image, Post, 1, c => ({ id: c.attachments }), [2]],
  ['union target m:n, other type', Video, Post, 1, c => ({ id: c.attachments }), [1]],
  ['union target m:n inverse', Post, Image, 2, c => ({ id: c.posts }), [1]],
  ['custom type pk m:n', Box, Box, 'id-1', c => ({ id: c.linked }), ['id-2']],
  ['custom type pk m:n $nin', Box, Box, 'id-1', c => ({ id: { $nin: c.linked } }), ['id-1']],
  ['custom type pk m:n inverse', Shelf, Box, 'id-2', c => ({ id: c.shelves }), [1]],
  ['custom type pk m:n, other owner', Box, Shelf, 1, c => ({ id: c.boxes }), ['id-2']],
  ['custom type pk 1:m', Box, Box, 'id-1', c => ({ id: c.children }), ['id-2']],
  ['custom type pk 1:m $nin', Box, Box, 'id-1', c => ({ id: { $nin: c.children } }), ['id-1']],
  ['custom type pk relation', Box, Box, 'id-1', c => ({ parent: { linked: c.children } }), ['id-2']],
  ['composite pk 1:m', Slot, Shelf, 1, c => ({ $in: c.slots }), ['s1', 's2']],
  ['composite pk 1:m $nin', Slot, Shelf, 1, c => ({ $nin: c.slots }), ['s3']],
  ['composite pk m:n', Slot, Shelf, 1, c => ({ $in: c.featured }), ['s2', 's3']],
  ['composite pk m:n $or', Slot, Shelf, 1, c => ({ $or: [{ $in: c.featured }, { label: 's1' }] }), ['s1', 's2', 's3']],
  ['composite pk part', Slot, Shelf, 1, c => ({ shelf: c.linked }), ['s3']],
  ['composite pk owner', Item, Slot, [1, 2], c => ({ id: c.items }), [2]],
  ['composite pk owner m:n', Shelf, Slot, [1, 2], c => ({ id: c.shelves }), [1]],
  ['composite pk relation', Item, Shelf, 1, c => ({ slot: c.featured }), [2, 3]],
  ['composite pk relation $nin', Item, Shelf, 1, c => ({ slot: { $nin: c.slots } }), [3]],
  ['nested pk 1:m', Cell, Drawer, ['id-1', 1], c => ({ $in: c.cells }), ['c1', 'c2']],
  ['nested pk 1:m $nin', Cell, Drawer, ['id-1', 1], c => ({ $nin: c.cells }), ['c3']],
  ['nested pk m:n', Cell, Shelf, 1, c => ({ $in: c.cells }), ['c2', 'c3']],
  ['nested pk owner', Part, Cell, [['id-1', 1], 2], c => ({ id: c.parts }), [2]],
  ['nested pk owner $nin', Part, Cell, [['id-1', 1], 2], c => ({ id: { $nin: c.parts } }), [1, 3, 4]],
  ['nested pk relation', Part, Shelf, 1, c => ({ cell: c.cells }), [2, 3]],
  ['nested pk relation $nin', Part, Drawer, ['id-1', 1], c => ({ cell: { $nin: c.cells } }), [3]],
];

test.each(cases)('%s', async (_, entity, owner, pk, where, expected) => {
  const key = (row: any) => row.label ?? row.id;
  const em = orm.em.fork();
  const cond = where(await em.findOneOrFail(owner, pk));
  expect((await em.fork().find(entity, cond)).map(key).sort()).toEqual(expected);
  expect(await em.fork().count(entity, cond)).toBe(expected.length);

  const em2 = orm.em.fork();
  const loaded = where(await em2.findOneOrFail(owner, pk, { populate: ['*'] as any }));
  expect((await em2.fork().find(entity, loaded)).map(key).sort()).toEqual(expected);

  const owner3 = await orm.em.fork().findOneOrFail<any>(owner, pk, { populate: ['*'] as any });
  const asQuery = new Proxy(owner3, {
    get: (target, prop) => (Collection.isCollection(target[prop]) ? target[prop].asQuery() : target[prop]),
  });
  expect((await orm.em.fork().find(entity, where(asQuery))).map(key).sort()).toEqual(expected);
});

test('polymorphic m:1', async () => {
  const em = orm.em.fork();
  await em.insert(Comment, { id: 4, subject: em.getReference(Post, 2) });
  const tag = await em.findOneOrFail(Tag, 2);
  const find = (where: any) => em.fork().find(Comment, where, { orderBy: { id: 1 } });
  // there is a comment on `Company` with the same PK
  expect((await find({ subject: tag.posts })).map(r => r.id)).toEqual([2]);
  expect((await find({ subject: { id: tag.posts } })).map(r => r.id)).toEqual([2]);
  expect((await find({ 'subject[Post]': { id: tag.posts } })).map(r => r.id)).toEqual([2]);
  expect((await find({ $or: [{ subject: tag.posts }, { subject: null }] })).map(r => r.id)).toEqual([2, 3]);
  await expect(find({ subject: { $nin: tag.posts } })).rejects.toThrow('as a value of Comment.subject');
  await tag.posts.load();
  expect((await find({ subject: tag.posts })).map(r => r.id)).toEqual([2]);
  await em.nativeDelete(Comment, 4);
});

test('loadCount of a polymorphic 1:m', async () => {
  const company = await orm.em.fork().findOneOrFail(Company, 1);
  await expect(company.comments.loadCount()).resolves.toBe(1);
});

test('generated queries', async () => {
  const em = orm.em.fork();
  const company = await em.findOneOrFail(Company, 1);
  const post = await em.findOneOrFail(Post, 1);
  const shelf = await em.findOneOrFail(Shelf, 1);
  const mock = mockLogger(orm);
  await em.fork().find(Employee, { id: company.employees });
  await em.fork().find(Employee, { id: { $nin: company.employees } });
  await em.fork().find(Comment, { id: company.comments });
  await em.fork().find(Tag, { id: post.tags });
  await em.fork().find(Slot, { $in: shelf.featured });
  await em.fork().find(Item, { slot: shelf.featured });
  expect(mock.mock.calls.map(c => c[0].replace(/^\[query] | \[took .*$/g, ''))).toMatchInlineSnapshot(`
    [
      "select \`e0\`.* from \`person\` as \`e0\` where \`e0\`.\`boss_id\` = 1 and \`e0\`.\`type\` in ('employee', 'manager')",
      "select \`e0\`.* from \`person\` as \`e0\` where \`e0\`.\`id\` not in (select \`e0\`.\`id\` from \`person\` as \`e0\` where \`e0\`.\`boss_id\` = 1 and \`e0\`.\`type\` in ('employee', 'manager')) and \`e0\`.\`type\` in ('employee', 'manager')",
      "select \`c0\`.* from \`comment\` as \`c0\` where (\`c0\`.\`subject_type\`, \`c0\`.\`subject_id\`) in (('company', 1))",
      "select \`t0\`.* from \`tag\` as \`t0\` where \`t0\`.\`id\` in (select \`t0\`.\`tag_id\` from \`taggables\` as \`t0\` where \`t0\`.\`taggable_type\` = 'post' and \`t0\`.\`taggable_id\` = 1)",
      "select \`s0\`.* from \`slot\` as \`s0\` where (\`s0\`.\`shelf_id\`, \`s0\`.\`position\`) in (select \`s0\`.\`slot_shelf_id\`, \`s0\`.\`slot_position\` from \`shelf_featured\` as \`s0\` where \`s0\`.\`shelf_id\` = 1)",
      "select \`i0\`.* from \`item\` as \`i0\` where (\`i0\`.\`slot_shelf_id\`, \`i0\`.\`slot_position\`) in (select \`s0\`.\`slot_shelf_id\`, \`s0\`.\`slot_position\` from \`shelf_featured\` as \`s0\` where \`s0\`.\`shelf_id\` = 1)",
    ]
  `);
});
