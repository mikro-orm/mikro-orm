import {
  Collection,
  Entity,
  EntityManager,
  Filter,
  ManyToOne,
  MikroORM,
  OneToMany,
  PrimaryKey,
  Property,
  Rel,
  RequestContext,
} from '@mikro-orm/better-sqlite';
import { mockLogger } from '../../helpers';

@Entity()
@Filter({ name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true })
class Author {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property()
  tenant!: number;

}

@Entity()
class Book {

  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @ManyToOne(() => Author)
  author!: Author;

  @ManyToOne(() => Category, { nullable: true })
  category?: Rel<Category>;

}

@Entity()
class Category {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @OneToMany(() => Product, product => product.category)
  products = new Collection<Product>(this);

}

@Entity()
@Filter({ name: 'tenant', cond: (args: { tenant: number }) => ({ tenant: args.tenant }), default: true })
class Product {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property()
  tenant!: number;

  @ManyToOne(() => Category)
  category!: Category;

}

@Entity({
  expression: async (em: EntityManager) => {
    const products = await em.find(Product, {}, { orderBy: { id: 1 } });
    return products.map(({ id, name }) => ({ id, name }));
  },
})
class ProductView {

  @Property()
  id!: number;

  @Property()
  name!: string;

}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book, Category, Product, ProductView], dbName: ':memory:' });
  await orm.schema.createSchema();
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
  // `em.find()` and others modify the passed options, so always pass a copy
  const cache = { cache: true } as const;
  const p1 = { name: 'p1' };

  test.each([
    ['nested condition', { products: p1 }, ['c1'], []],
    ['$some', { products: { $some: p1 } }, ['c1'], []],
    ['$none', { products: { $none: p1 } }, ['c2'], ['c1', 'c2']],
    ['$every', { products: { $every: p1 } }, ['c1'], ['c2']],
  ])('to-many condition: %s', async (_, where, expected1, expected2) => {
    const options = { ...cache, orderBy: { id: 1 } } as const;
    const r1 = await fork(1).find(Category, where, { ...options });
    const r2 = await fork(2).find(Category, where, { ...options });
    expect(r1.map(c => c.name)).toEqual(expected1);
    expect(r2.map(c => c.name)).toEqual(expected2);

    const f1 = await fork(1).findOne(Category, where, { ...options });
    const f2 = await fork(2).findOne(Category, where, { ...options });
    expect(f1?.name).toBe(expected1[0]);
    expect(f2?.name).toBe(expected2[0]);

    await expect(fork(1).count(Category, where, { ...cache })).resolves.toBe(expected1.length);
    await expect(fork(2).count(Category, where, { ...cache })).resolves.toBe(expected2.length);
  });

  test('em.findAndCount and em.findByCursor', async () => {
    const where = { products: p1 };
    const [, count1] = await fork(1).findAndCount(Category, where, { ...cache });
    const [items2, count2] = await fork(2).findAndCount(Category, where, { ...cache });
    expect(count1).toBe(1);
    expect([items2, count2]).toEqual([[], 0]);

    const cursor1 = await fork(1).findByCursor(Category, where, { first: 5, orderBy: { id: 1 }, ...cache });
    const cursor2 = await fork(2).findByCursor(Category, where, { first: 5, orderBy: { id: 1 }, ...cache });
    expect([cursor1.items.length, cursor1.totalCount]).toEqual([1, 1]);
    expect([cursor2.items.length, cursor2.totalCount]).toEqual([0, 0]);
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
    const r1 = await fork(1).find(Category, where, { ...options });
    const r2 = await fork(2).find(Category, where, { ...options });
    expect(r1.map(c => c.products.getItems().map(i => i.name))).toEqual([['p1'], ['p3']]);
    expect(r2.map(c => c.products.getItems().map(i => i.name))).toEqual([['p2']]);
  });

  test('virtual entity with a callback expression', async () => {
    // the callback gets the global EM, which sees the filter params only via the request context
    const find = (tenant: number) => RequestContext.create(fork(tenant), () => orm.em.find(ProductView, {}, { ...cache }));
    const r1 = await find(1);
    const r2 = await find(2);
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

describe.each(['value', 'callback', 'callback with args: false'])('filters registered via em.addFilter() (%s)', type => {
  const cache = { cache: true } as const;
  const p1 = { name: 'p1' };

  function forkWithFilter(tenant: number) {
    const em = orm.em.fork();
    const entity: [typeof Author, typeof Product] = [Author, Product];

    if (type === 'value') {
      em.addFilter('tenant', { tenant }, entity);
    } else if (type === 'callback') {
      em.addFilter('tenant', () => ({ tenant }), entity);
    } else {
      em.addFilter('tenant', _ => ({ tenant }), entity, { args: false });
    }

    return em;
  }

  test.each(['select-in', 'joined'] as const)('populated relation (%s)', async strategy => {
    const options = { ...cache, populate: ['products'], strategy } as const;
    const [c1] = await forkWithFilter(1).find(Category, { name: 'c1' }, { ...options });
    const [c2] = await forkWithFilter(2).find(Category, { name: 'c1' }, { ...options });
    expect(c1.products.getItems().map(i => i.name)).toEqual(['p1']);
    expect(c2.products.getItems().map(i => i.name)).toEqual(['p2']);
  });

  test('to-one relation without a populate hint', async () => {
    const b1 = await forkWithFilter(1).find(Book, {}, { ...cache });
    const b2 = await forkWithFilter(2).find(Book, {}, { ...cache });
    expect(b1.map(b => b.title)).toEqual(['b1']);
    expect(b2.map(b => b.title)).toEqual(['b2', 'b3']);

    await expect(forkWithFilter(2).findOne(Book, 2, { ...cache })).resolves.toMatchObject({ title: 'b2' });
    await expect(forkWithFilter(1).findOne(Book, 2, { ...cache })).resolves.toBeNull();
  });

  test('relation used only in the condition', async () => {
    const where = { products: p1 };
    await expect(forkWithFilter(1).find(Category, where, { ...cache })).resolves.toHaveLength(1);
    await expect(forkWithFilter(2).find(Category, where, { ...cache })).resolves.toHaveLength(0);
    await expect(forkWithFilter(1).count(Category, where, { ...cache })).resolves.toBe(1);
    await expect(forkWithFilter(2).count(Category, where, { ...cache })).resolves.toBe(0);
  });

  test('disabled filters share the cache entry', async () => {
    const mock = mockLogger(orm, ['query']);
    const options = { ...cache, populate: ['products'], filters: false } as const;
    const [c1] = await forkWithFilter(1).find(Category, { name: 'c1' }, { ...options });
    const queries = mock.mock.calls.length;
    const [c2] = await forkWithFilter(2).find(Category, { name: 'c1' }, { ...options });
    expect(mock.mock.calls).toHaveLength(queries);
    expect(c1.products.getItems().map(i => i.name)).toEqual(['p1', 'p2']);
    expect(c2.products.getItems().map(i => i.name)).toEqual(['p1', 'p2']);
  });
});

describe('cache entries with filters registered via em.addFilter()', () => {
  const options = { cache: true, populate: ['products'] } as const;
  const names = (categories: { products: { getItems(): { name: string }[] } }[]) =>
    categories.map(c => c.products.getItems().map(i => i.name));

  test('same value shares the cache entry', async () => {
    const find = (tenant: number) => {
      const em = orm.em.fork();
      em.addFilter('tenant', { tenant }, Product);
      return em.find(Category, {}, { ...options });
    };
    const mock = mockLogger(orm, ['query']);
    await find(1);
    const queries = mock.mock.calls.length;
    await find(1);
    expect(mock.mock.calls).toHaveLength(queries);
  });

  test('same callback shares the cache entry', async () => {
    const cond = () => ({ tenant: 1 });
    const find = () => {
      const em = orm.em.fork();
      em.addFilter('tenant', cond, Product);
      return em.find(Category, {}, { ...options });
    };
    const mock = mockLogger(orm, ['query']);
    await find();
    const queries = mock.mock.calls.length;
    await find();
    expect(mock.mock.calls).toHaveLength(queries);
  });

  test('callback with params shares the cache entry for the same params', async () => {
    const find = (tenant: number) => {
      const em = orm.em.fork();
      em.addFilter('tenant', args => ({ tenant: args.tenant }), Product);
      em.setFilterParams('tenant', { tenant });
      return em.find(Category, { name: 'c1' }, { ...options });
    };
    const mock = mockLogger(orm, ['query']);
    expect(names(await find(1))).toEqual([['p1']]);
    const queries = mock.mock.calls.length;
    expect(names(await find(1))).toEqual([['p1']]);
    expect(mock.mock.calls).toHaveLength(queries);
    expect(names(await find(2))).toEqual([['p2']]);
  });

  test('filter not enabled by default', async () => {
    const find = (name: string, filters: Record<string, boolean>) => {
      const em = orm.em.fork();
      em.addFilter('byName', { name }, Product, false);
      return em.find(Category, { name: 'c1' }, { ...options, filters: { tenant: false, ...filters } });
    };
    expect(names(await find('p1', {}))).toEqual([['p1', 'p2']]);
    expect(names(await find('p2', {}))).toEqual([['p1', 'p2']]);
    expect(names(await find('p1', { byName: true }))).toEqual([['p1']]);
    expect(names(await find('p2', { byName: true }))).toEqual([['p2']]);
    expect(names(await find('p2', { byName: false }))).toEqual([['p1', 'p2']]);
  });

  test('same filter registered for different entities', async () => {
    const find = (entity: typeof Author | typeof Product) => {
      const em = orm.em.fork();
      em.addFilter('byName', { name: 'p1' }, entity.name);
      return em.find(Category, { name: 'c1' }, { ...options, filters: { tenant: false } });
    };
    expect(names(await find(Author))).toEqual([['p1', 'p2']]);
    expect(names(await find(Product))).toEqual([['p1']]);
  });

  test('bigint value', async () => {
    const find = (tenant: bigint) => {
      const em = orm.em.fork();
      em.addFilter('tenant', { tenant }, Product);
      return em.find(Category, { name: 'c1' }, { ...options });
    };
    expect(names(await find(1n))).toEqual([['p1']]);
    expect(names(await find(2n))).toEqual([['p2']]);
  });

  test('cache key without registered filters and params', () => {
    expect(orm.em.fork().cacheKey('Category', {}, 'em.find', {})).toHaveLength(4);
  });
});
