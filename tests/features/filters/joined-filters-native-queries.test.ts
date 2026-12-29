import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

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
  filters: {
    tenant: { name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true },
  },
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tenant: p.integer(),
    category: () => p.manyToOne(Category).deleteRule('cascade'),
  },
});

const Note = defineEntity({
  name: 'Note',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    product: () => p.manyToOne(Product).deleteRule('cascade'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Category, Product, Note], dbName: ':memory:' });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  await em.insertMany(Category, [
    { id: 1, name: 'c1' },
    { id: 2, name: 'c2' },
  ]);
  await em.insertMany(Product, [
    { id: 1, name: 'foo', tenant: 1, category: 1 },
    { id: 2, name: 'foo', tenant: 2, category: 2 },
  ]);
  await em.insertMany(Note, [
    { id: 1, name: 'n1', product: 1 },
    { id: 2, name: 'n2', product: 2 },
  ]);
});

afterAll(() => orm.close(true));

function fork() {
  const em = orm.em.fork();
  em.setFilterParams('tenant', { tenant: 2 });

  return em;
}

const toMany = [
  ['nested condition', { products: { name: 'foo' } }],
  ['collection operator', { products: { $some: { name: 'foo' } } }],
] as const;

describe.each(toMany)('to-many relation, %s', (_, where) => {
  test('nativeUpdate', async () => {
    const em = fork();
    await expect(em.nativeUpdate(Category, where, { name: 'new' })).resolves.toBe(1);
    const names = await em.find(Category, {}, { orderBy: { id: 1 } });
    expect(names.map(c => c.name)).toEqual(['c1', 'new']);
  });

  test('nativeDelete', async () => {
    const em = fork();
    await expect(em.nativeDelete(Category, where)).resolves.toBe(1);
    const left = await em.find(Category, {});
    expect(left.map(c => c.id)).toEqual([1]);
  });

  test('countBy', async () => {
    await expect(fork().countBy(Category, 'id', { where })).resolves.toEqual({ 2: 1 });
  });

  test('filters option is respected', async () => {
    const em = fork();
    await expect(em.countBy(Category, 'id', { where, filters: false })).resolves.toEqual({ 1: 1, 2: 1 });
    await expect(em.countBy(Category, 'id', { where, filters: { tenant: { tenant: 1 } } })).resolves.toEqual({ 1: 1 });
    await expect(em.nativeUpdate(Category, where, { name: 'new' }, { filters: false })).resolves.toBe(2);
    await expect(em.nativeDelete(Category, where, { filters: false })).resolves.toBe(2);
  });
});

test('to-one relation', async () => {
  const em = fork();
  const where = { product: { name: 'foo' } };
  await expect(em.countBy(Note, 'name', { where })).resolves.toEqual({ n2: 1 });
  await expect(em.nativeUpdate(Note, where, { name: 'new' })).resolves.toBe(1);
  await expect(em.nativeDelete(Note, where)).resolves.toBe(1);
  const left = await em.find(Note, {}, { filters: false });
  expect(left.map(n => n.name)).toEqual(['n1']);
});
