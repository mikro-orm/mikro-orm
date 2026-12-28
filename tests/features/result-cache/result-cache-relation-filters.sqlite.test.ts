import { MikroORM, defineEntity, p, type EntityManager } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const tenant = { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true };

const Author = defineEntity({
  name: 'Author',
  filters: { tenant },
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tenant: p.integer(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
    category: () => p.manyToOne(Category).nullable(),
  },
});

const Category = defineEntity({
  name: 'Category',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    products: () => p.oneToMany(Product).mappedBy('category'),
  },
});

const Product = defineEntity({
  name: 'Product',
  filters: { tenant },
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tenant: p.integer(),
    category: () => p.manyToOne(Category),
  },
});

const ProductView = defineEntity({
  name: 'ProductView',
  expression: async (em: EntityManager) => {
    const products = await em.find(Product, {}, { orderBy: { id: 1 } });
    return products.map(({ id, name }) => ({ id, name }));
  },
  properties: {
    id: p.integer(),
    name: p.string(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book, Category, Product, ProductView], dbName: ':memory:' });
  await orm.schema.create();
  const em = orm.em.fork();
  const a1 = em.create(Author, { id: 1, name: 'a1', tenant: 1 });
  const a2 = em.create(Author, { id: 2, name: 'a2', tenant: 2 });
  em.create(Book, { id: 1, title: 'b1', author: a1 });
  em.create(Book, { id: 2, title: 'b2', author: a2 });
  em.create(Book, { id: 3, title: 'b3', author: a2 });
  const category = em.create(Category, { id: 1, name: 'c1' });
  em.create(Product, { id: 1, name: 'p1', tenant: 1, category });
  em.create(Product, { id: 2, name: 'p2', tenant: 2, category });
  const category2 = em.create(Category, { id: 2, name: 'c2' });
  em.create(Product, { id: 3, name: 'p3', tenant: 1, category: category2 });
  await em.flush();
});

beforeEach(() => orm.config.getResultCacheAdapter().clear());
afterAll(() => orm.close(true));

function fork(tenant: number) {
  const em = orm.em.fork();
  em.setFilterParams('tenant', { tenant });

  return em;
}

describe.each(['select-in', 'joined'] as const)('populated relation filter params (%s)', strategy => {
  const options = { cache: true, populate: ['products'], strategy } as const;

  test('em.find', async () => {
    const [c1] = await fork(1).find(Category, {}, options);
    const [c2] = await fork(2).find(Category, {}, options);
    expect(c1.products.getItems().map(i => i.name)).toEqual(['p1']);
    expect(c2.products.getItems().map(i => i.name)).toEqual(['p2']);
  });

  test('em.findOne', async () => {
    const c1 = await fork(1).findOneOrFail(Category, { name: 'c1' }, options);
    const c2 = await fork(2).findOneOrFail(Category, { name: 'c1' }, options);
    expect(c1.products.getItems().map(i => i.name)).toEqual(['p1']);
    expect(c2.products.getItems().map(i => i.name)).toEqual(['p2']);
  });

  test('em.findAndCount', async () => {
    const [b1, count1] = await fork(1).findAndCount(Book, {}, { cache: true, populate: ['author'], strategy });
    const [b2, count2] = await fork(2).findAndCount(Book, {}, { cache: true, populate: ['author'], strategy });
    expect([b1.map(b => b.author.name), count1]).toEqual([['a1'], 1]);
    expect([b2.map(b => b.author.name), count2]).toEqual([['a2', 'a2'], 2]);
  });
});

test('to-one relation filter params without a populate hint', async () => {
  const b1 = await fork(1).find(Book, {}, { cache: true });
  const b2 = await fork(2).find(Book, {}, { cache: true });
  expect(b1.map(b => b.title)).toEqual(['b1']);
  expect(b2.map(b => b.title)).toEqual(['b2', 'b3']);
});

test('same filter params share the cache entry', async () => {
  const mock = mockLogger(orm, ['query']);
  await fork(1).find(Category, {}, { cache: true, populate: ['products'] });
  const queries = mock.mock.calls.length;
  await fork(1).find(Category, {}, { cache: true, populate: ['products'] });
  expect(mock.mock.calls).toHaveLength(queries);
});

describe('relations used without a populate hint', () => {
  const cache = { cache: true } as const;
  const p1 = { name: 'p1' };

  test.each([
    ['nested condition', { products: p1 }, ['c1'], []],
    ['$some', { products: { $some: p1 } }, ['c1'], []],
    ['$none', { products: { $none: p1 } }, ['c2'], ['c1', 'c2']],
    ['$every', { products: { $every: p1 } }, ['c1'], ['c2']],
    ['$all', { products: { $all: [p1] } }, ['c1'], []],
    ['$size', { products: { $size: 1 } }, ['c1', 'c2'], ['c1']],
  ])('to-many condition: %s', async (_, where, expected1, expected2) => {
    const options = { ...cache, orderBy: { id: 1 } } as const;
    const r1 = await fork(1).find(Category, where, options);
    const r2 = await fork(2).find(Category, where, options);
    expect(r1.map(c => c.name)).toEqual(expected1);
    expect(r2.map(c => c.name)).toEqual(expected2);

    const f1 = await fork(1).findOne(Category, where, options);
    const f2 = await fork(2).findOne(Category, where, options);
    expect(f1?.name).toBe(expected1[0]);
    expect(f2?.name).toBe(expected2[0]);

    await expect(fork(1).count(Category, where, cache)).resolves.toBe(expected1.length);
    await expect(fork(2).count(Category, where, cache)).resolves.toBe(expected2.length);
  });

  test('em.findAndCount and em.findByCursor', async () => {
    const where = { products: p1 };
    const [, count1] = await fork(1).findAndCount(Category, where, cache);
    const [items2, count2] = await fork(2).findAndCount(Category, where, cache);
    expect(count1).toBe(1);
    expect([items2, count2]).toEqual([[], 0]);

    const cursor1 = await fork(1).findByCursor(Category, { where, first: 5, orderBy: { id: 1 }, ...cache });
    const cursor2 = await fork(2).findByCursor(Category, { where, first: 5, orderBy: { id: 1 }, ...cache });
    expect([cursor1.items.length, cursor1.totalCount]).toEqual([1, 1]);
    expect([cursor2.items.length, cursor2.totalCount]).toEqual([0, 0]);
  });

  test('unionWhere', async () => {
    const options = { ...cache, unionWhere: [{ products: p1 }] };
    await expect(fork(1).find(Category, {}, options)).resolves.toHaveLength(1);
    await expect(fork(2).find(Category, {}, options)).resolves.toHaveLength(0);
    await expect(fork(1).count(Category, {}, options)).resolves.toBe(1);
    await expect(fork(2).count(Category, {}, options)).resolves.toBe(0);
  });

  test.each([
    ['populate: false', { populate: false }],
    ['fields with another to-one relation only', { fields: ['category'] }],
  ] as const)('to-one condition with %s', async (_, options) => {
    const where = { author: { name: { $like: 'a%' } } };
    const b1 = await fork(1).find(Book, where, { ...cache, ...options });
    const b2 = await fork(2).find(Book, where, { ...cache, ...options });
    expect(b1.map(b => b.id)).toEqual([1]);
    expect(b2.map(b => b.id)).toEqual([2, 3]);
  });

  test('populate: $infer', async () => {
    const where = { products: { name: { $like: 'p%' } } };
    const options = { ...cache, populate: ['$infer'], orderBy: { id: 1 } } as const;
    const r1 = await fork(1).find(Category, where, options);
    const r2 = await fork(2).find(Category, where, options);
    expect(r1.map(c => c.products.getItems().map(i => i.name))).toEqual([['p1'], ['p3']]);
    expect(r2.map(c => c.products.getItems().map(i => i.name))).toEqual([['p2']]);
  });

  test('virtual entity with a callback expression', async () => {
    const r1 = await fork(1).find(ProductView, {}, cache);
    const r2 = await fork(2).find(ProductView, {}, cache);
    expect(r1.map(i => i.name)).toEqual(['p1', 'p3']);
    expect(r2.map(i => i.name)).toEqual(['p2']);
  });
});

test('queries with disabled filters share the cache entry across filter params', async () => {
  const mock = mockLogger(orm, ['query']);
  await fork(1).find(Category, {}, { cache: true, filters: false });
  expect(mock.mock.calls).toHaveLength(1);
  await fork(2).find(Category, {}, { cache: true, filters: false });
  expect(mock.mock.calls).toHaveLength(1);
});
