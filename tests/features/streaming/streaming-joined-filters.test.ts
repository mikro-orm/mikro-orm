import { defineEntity, MikroORM, p, type EntityManager, type Options } from '@mikro-orm/sqlite';

const tenantFilter = {
  tenant: { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true },
};

const Category = defineEntity({
  name: 'Category',
  properties: {
    id: p.integer().primary(),
    products: () => p.oneToMany(Product).mappedBy('category'),
    tags: () => p.manyToMany(Tag),
  },
});

const Product = defineEntity({
  name: 'Product',
  filters: tenantFilter,
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tenant: p.integer(),
    category: () => p.manyToOne(Category),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  filters: tenantFilter,
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tenant: p.integer(),
  },
});

const Note = defineEntity({
  name: 'Note',
  properties: {
    id: p.integer().primary(),
    product: () => p.manyToOne(Product),
  },
});

const TenantProduct = defineEntity({
  name: 'TenantProduct',
  virtual: true,
  expression: (em: EntityManager) => {
    const params = em.getFilterParams<{ tenant: number }>('tenant');
    return em
      .createQueryBuilder(Product, 'p')
      .select(['p.id', 'p.name'])
      .where(params ? { tenant: params.tenant } : {});
  },
  properties: {
    id: p.integer(),
    name: p.string(),
  },
});

async function init(options?: Options) {
  const orm = await MikroORM.init({
    entities: [Category, Product, Tag, Note, TenantProduct],
    dbName: ':memory:',
    ...options,
  });
  await orm.schema.create();
  const em = orm.em.fork();
  await em.insertMany(Tag, [
    { id: 1, name: 'foo', tenant: 1 },
    { id: 2, name: 'foo', tenant: 2 },
  ]);
  await em.insertMany(Category, [
    { id: 1, tags: [1] },
    { id: 2, tags: [2] },
  ]);
  await em.insertMany(Product, [
    { id: 1, name: 'foo', tenant: 1, category: 1 },
    { id: 2, name: 'foo', tenant: 2, category: 2 },
  ]);
  await em.insertMany(Note, [
    { id: 1, product: 1 },
    { id: 2, product: 2 },
  ]);

  return orm;
}

async function ids(stream: AsyncIterable<{ id: number }>) {
  const ret: number[] = [];

  for await (const item of stream) {
    ret.push(item.id);
  }

  return ret.sort();
}

function fork(orm: MikroORM) {
  const em = orm.em.fork();
  em.setFilterParams('tenant', { tenant: 2 });

  return em;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await init();
});

afterAll(() => orm.close(true));

test.each([
  ['1:m', { products: { name: 'foo' } }, [2], [1, 2]],
  ['1:m $some', { products: { $some: { name: 'foo' } } }, [2], [1, 2]],
  ['1:m $none', { products: { $none: { name: 'foo' } } }, [1], []],
  ['m:n', { tags: { name: 'foo' } }, [2], [1, 2]],
  ['m:n $some', { tags: { $some: { name: 'foo' } } }, [2], [1, 2]],
  ['m:n $none', { tags: { $none: { name: 'foo' } } }, [1], []],
])('stream applies filters of joined relations, %s', async (_, where, filtered, unfiltered) => {
  const em = fork(orm);
  const found = await em.find(Category, where);
  expect(found.map(c => c.id).sort()).toEqual(filtered);
  await expect(ids(em.stream(Category, { where }))).resolves.toEqual(filtered);
  await expect(ids(em.stream(Category, { where, filters: false }))).resolves.toEqual(unfiltered);
});

test('stream applies filters of a to-one relation without autoJoinRefsForFilters', async () => {
  const orm = await init({ autoJoinRefsForFilters: false });
  const where = { product: { name: 'foo' } };

  try {
    await expect(ids(fork(orm).stream(Note, { where }))).resolves.toEqual([2]);
    await expect(ids(fork(orm).stream(Note, { where, filters: false }))).resolves.toEqual([1, 2]);
  } finally {
    await orm.close(true);
  }
});

test('expression of a streamed virtual entity gets filter params of the caller', async () => {
  await expect(ids(fork(orm).stream(TenantProduct))).resolves.toEqual([2]);
});
