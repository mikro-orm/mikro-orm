import { Collection, Entity, ManyToOne, MikroORM, OneToMany, PrimaryKey, Property, RequestContext, SqlEntityManager } from '@mikro-orm/sqlite';

@Entity()
class Author {

  @PrimaryKey()
  id!: number;

  @Property()
  tenant!: number;

  @OneToMany(() => Book, book => book.author)
  books = new Collection<Book>(this);

}

@Entity()
class Book {

  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Author)
  author!: Author;

}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
  await orm.schema.createSchema();
  const em = orm.em.fork();
  await em.insertMany(Author, [{ id: 1, tenant: 1 }, { id: 2, tenant: 2 }]);
  await em.insertMany(Book, [{ id: 1, author: 1 }, { id: 2, author: 2 }]);
});

afterAll(() => orm.close(true));

describe.each([
  ['global', () => orm.em],
  ['contextual', () => RequestContext.getEntityManager() as SqlEntityManager],
])('filter registered in a request context is applied to relations via the %s EntityManager', (_, getEm) => {
  async function run<T>(cb: (em: SqlEntityManager) => Promise<T>): Promise<T> {
    return RequestContext.create(orm.em, () => {
      orm.em.addFilter('tenant', { tenant: 1 }, Author);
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

  test('qb.applyFilters', async () => {
    const authors = await run(async em => {
      const qb = em.createQueryBuilder(Author);
      await qb.applyFilters();
      return qb.getResultList();
    });
    expect(authors.map(author => author.id)).toEqual([1]);
  });
});

test('filter registered in a request context does not affect other contexts', async () => {
  await RequestContext.create(orm.em, async () => {
    orm.em.addFilter('tenant', { tenant: 1 }, Author);
    await expect(orm.em.count(Book)).resolves.toBe(1);
  });
  await RequestContext.create(orm.em, async () => {
    await expect(orm.em.count(Book)).resolves.toBe(2);
  });
});
