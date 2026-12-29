import { type EntityManager, MikroORM, RequestContext, defineEntity, p } from '@mikro-orm/sqlite';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    tenant: p.integer(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
  await orm.schema.create();
  const em = orm.em.fork();
  await em.insertMany(Author, [
    { id: 1, tenant: 1 },
    { id: 2, tenant: 2 },
  ]);
  await em.insertMany(Book, [
    { id: 1, author: 1 },
    { id: 2, author: 2 },
  ]);
});

afterAll(() => orm.close(true));

describe.each([
  ['global', () => orm.em],
  ['contextual', () => RequestContext.getEntityManager() as EntityManager],
])('filter registered in a request context is applied to relations via the %s EntityManager', (_, getEm) => {
  async function run<T>(cb: (em: EntityManager) => Promise<T>): Promise<T> {
    return RequestContext.create(orm.em, () => {
      orm.em.addFilter({ name: 'tenant', cond: { tenant: 1 }, entity: Author });
      return cb(getEm());
    });
  }

  test('find', async () => {
    const books = await run(em => em.find(Book, {}));
    expect(books.map(book => book.id)).toEqual([1]);
  });

  test('findOne', async () => {
    await expect(run(em => em.findOne(Book, 2))).resolves.toBeNull();
  });

  test('count', async () => {
    await expect(run(em => em.count(Book))).resolves.toBe(1);
  });

  test('stream', async () => {
    const ids = await run(async em => {
      const ret: number[] = [];

      for await (const book of em.stream(Book)) {
        ret.push(book.id);
      }

      return ret;
    });
    expect(ids).toEqual([1]);
  });

  test('qb.applyFilters', async () => {
    const authors = await run(async em => {
      const qb = (em as typeof orm.em).createQueryBuilder(Author);
      await qb.applyFilters();
      return qb.getResultList();
    });
    expect(authors.map(author => author.id)).toEqual([1]);
  });
});

test('filter registered in a request context does not affect other contexts', async () => {
  await RequestContext.create(orm.em, async () => {
    orm.em.addFilter({ name: 'tenant', cond: { tenant: 1 }, entity: Author });
    await expect(orm.em.count(Book)).resolves.toBe(1);
  });
  await RequestContext.create(orm.em, async () => {
    await expect(orm.em.count(Book)).resolves.toBe(2);
  });
});
