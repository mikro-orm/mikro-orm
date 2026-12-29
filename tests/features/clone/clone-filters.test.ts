import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Doc = defineEntity({
  name: 'Doc',
  filters: {
    tenant: { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true },
  },
  properties: {
    id: p.integer().primary(),
    tenant: p.integer(),
    title: p.string(),
  },
});

describe('em.clone() applies filters', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({ entities: [Doc], dbName: ':memory:' });
    await orm.schema.create();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    await orm.em.insert(Doc, { id: 1, tenant: 1, title: 'one' });
    await orm.em.insert(Doc, { id: 2, tenant: 2, title: 'two' });
  });

  afterAll(() => orm.close(true));

  test('row hidden by an enabled filter is not cloned', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(Doc, { id: 1 })).rejects.toThrow('Doc not found');
    await expect(em.clone(Doc, { id: 1 }, { tenant: 2 })).rejects.toThrow('Doc not found');
    await expect(em.count(Doc, {}, { filters: false })).resolves.toBe(2);
  });

  test('row matching the filter is cloned', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    const cloned = await em.clone(Doc, { id: 2 }, { title: 'copy' });
    expect(cloned).toMatchObject({ tenant: 2, title: 'copy' });
    await expect(em.count(Doc)).resolves.toBe(2);
  });

  test('filters option is respected', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    const cloned = await em.clone(Doc, { id: 1 }, { tenant: 2 }, { filters: false });
    expect(cloned).toMatchObject({ tenant: 2, title: 'one' });

    await expect(em.clone(Doc, { id: 2 }, {}, { filters: { tenant: { tenant: 1 } } })).rejects.toThrow('Doc not found');
    await expect(em.count(Doc, {}, { filters: false })).resolves.toBe(3);
  });

  test('clone is returned even when the filter hides it', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    const hidden = await em.clone(Doc, { id: 1 }, {}, { filters: false });
    expect(hidden).toMatchObject({ tenant: 1, title: 'one' });

    const moved = await em.clone(Doc, { id: 2 }, { tenant: 3 });
    expect(moved).toMatchObject({ tenant: 3, title: 'two' });
  });

  test('entity instance hidden by the filter is not cloned', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 1 });
    const doc = await em.findOneOrFail(Doc, 1);
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(doc)).rejects.toThrow('Doc not found');
    await expect(em.count(Doc, {}, { filters: false })).resolves.toBe(2);
  });
});

const Author = defineEntity({
  name: 'Author',
  filters: {
    tenant: { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true },
  },
  properties: {
    id: p.integer().primary(),
    tenant: p.integer(),
    name: p.string(),
    articles: () => p.oneToMany(Article).mappedBy('author'),
  },
});

const Article = defineEntity({
  name: 'Article',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
    comments: () => p.oneToMany(Comment).mappedBy('article'),
  },
});

const Comment = defineEntity({
  name: 'Comment',
  filters: {
    visible: { name: 'visible', cond: { hidden: false }, default: true },
  },
  properties: {
    id: p.integer().primary(),
    text: p.string(),
    hidden: p.boolean(),
    article: () => p.manyToOne(Article),
  },
});

const Media = defineEntity({
  name: 'Media',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

const Video = defineEntity({
  name: 'Video',
  extends: Media,
  properties: {
    length: p.integer(),
    author: () => p.manyToOne(Author),
  },
});

describe('em.clone() applies filters of joined relations', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({ entities: [Author, Article, Comment, Media, Video], dbName: ':memory:' });
    await orm.schema.create();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    em.create(Author, { id: 1, tenant: 1, name: 'foo' });
    em.create(Author, { id: 2, tenant: 2, name: 'foo' });
    em.create(Author, { id: 3, tenant: 1, name: 'bar' });
    em.create(Article, { id: 1, title: 'a1', author: 1 });
    em.create(Article, { id: 2, title: 'a2', author: 2 });
    em.create(Article, { id: 3, title: 'a3', author: 3 });
    em.create(Comment, { id: 1, text: 'hey', hidden: true, article: 1 });
    em.create(Comment, { id: 2, text: 'hey', hidden: false, article: 2 });
    em.create(Video, { id: 1, title: 'v1', length: 10, author: 1 });
    em.create(Video, { id: 2, title: 'v2', length: 20, author: 2 });
    em.create(Video, { id: 3, title: 'v3', length: 30, author: 3 });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test.each([
    ['to-one relation', { author: { name: 'foo' } }],
    ['to-many relation', { comments: { text: 'hey' } }],
    ['collection operator', { comments: { $some: { text: 'hey' } } }],
  ])('%s', async (_, where) => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(Article, where)).resolves.toMatchObject({ title: 'a2' });
    await expect(em.count(Article, {}, { filters: false })).resolves.toBe(4);
  });

  test('no visible related row', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(Article, { author: { name: 'bar' } })).rejects.toThrow('Article not found');
    await expect(em.count(Article, {}, { filters: false })).resolves.toBe(3);

    const cloned = await em.clone(Article, { author: { name: 'bar' } }, {}, { filters: false });
    expect(cloned).toMatchObject({ title: 'a3' });
  });

  test('TPT entity', async () => {
    const em = orm.em.fork();
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(Video, { author: { name: 'bar' } })).rejects.toThrow('Video not found');
    await expect(em.count(Media, {}, { filters: false })).resolves.toBe(3);

    const cloned = await em.clone(Video, { author: { name: 'foo' } });
    expect(cloned).toMatchObject({ title: 'v2', length: 20 });
    await expect(em.count(Video, {}, { filters: false })).resolves.toBe(4);
  });
});

const Base = defineEntity({
  name: 'Base',
  inheritance: 'tpt',
  filters: {
    tenant: { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true },
  },
  properties: {
    id: p.integer().primary(),
    tenant: p.integer(),
  },
});

const Child = defineEntity({
  name: 'Child',
  extends: Base,
  properties: {
    note: p.string(),
  },
});

const Vehicle = defineEntity({
  name: 'Vehicle',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    brand: p.string(),
  },
});

const Car = defineEntity({
  name: 'Car',
  extends: Vehicle,
  filters: {
    active: { name: 'active', cond: { archived: false }, default: true },
  },
  properties: {
    archived: p.boolean(),
  },
});

const Animal = defineEntity({
  name: 'Animal',
  abstract: true,
  discriminatorColumn: 'type',
  properties: {
    id: p.integer().primary(),
    type: p.string(),
    name: p.string(),
  },
});

const Cat = defineEntity({
  name: 'Cat',
  extends: Animal,
  discriminatorValue: 'cat',
  properties: { lives: p.integer().nullable() },
});

const Dog = defineEntity({
  name: 'Dog',
  extends: Animal,
  discriminatorValue: 'dog',
  properties: { legs: p.integer().nullable() },
});

describe('em.clone() with inheritance', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({ entities: [Base, Child, Vehicle, Car, Animal, Cat, Dog], dbName: ':memory:' });
    await orm.schema.create();
  });

  afterAll(() => orm.close(true));

  test('TPT row hidden by a filter is not cloned', async () => {
    const em = orm.em.fork();
    em.create(Child, { id: 1, tenant: 1, note: 'one' });
    em.create(Child, { id: 2, tenant: 2, note: 'two' });
    await em.flush();
    em.clear();
    em.setFilterParams('tenant', { tenant: 2 });

    await expect(em.clone(Child, { id: 1 })).rejects.toThrow('Child not found');
    await expect(em.count(Child, {}, { filters: false })).resolves.toBe(2);

    const cloned = await em.clone(Child, { id: 2 }, { note: 'copy' });
    expect(cloned).toMatchObject({ tenant: 2, note: 'copy' });
    await expect(em.count(Child, {}, { filters: false })).resolves.toBe(3);
  });

  test('TPT filter on a child table column is applied', async () => {
    const em = orm.em.fork();
    em.create(Car, { id: 1, brand: 'one', archived: false });
    em.create(Car, { id: 2, brand: 'two', archived: true });
    await em.flush();
    em.clear();

    await expect(em.clone(Car, { id: 2 })).rejects.toThrow('Car not found');
    await expect(em.count(Vehicle)).resolves.toBe(2);

    const cloned = await em.clone(Car, { id: 1 }, { brand: 'copy' });
    expect(cloned).toMatchObject({ brand: 'copy', archived: false });
    await expect(em.count(Car)).resolves.toBe(2);
  });

  test('STI row of a sibling type is not cloned', async () => {
    const em = orm.em.fork();
    em.create(Cat, { id: 1, type: 'cat', name: 'cat' });
    em.create(Dog, { id: 2, type: 'dog', name: 'dog' });
    await em.flush();
    em.clear();

    await expect(em.clone(Dog, { id: 1 })).rejects.toThrow('Dog not found');
    await expect(em.count(Animal)).resolves.toBe(2);

    const cloned = await em.clone(Dog, { id: 2 }, { name: 'copy' });
    expect(cloned).toBeInstanceOf(Dog.class);
  });
});
