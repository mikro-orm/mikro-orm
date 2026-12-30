import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    books: () => p.oneToMany(Book).mappedBy('author').orphanRemoval(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author).nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
});

beforeEach(async () => {
  await orm.schema.refresh();
  await orm.em.fork().insert(Author, { id: 1, name: 'a1' });
  await orm.em.fork().insertMany(Book, [
    { id: 1, title: 'b1', author: 1 },
    { id: 2, title: 'b2', author: 1 },
  ]);
});

afterAll(() => orm.close(true));

test('fork without clearing flushes the entities persisted in the parent', async () => {
  const em = orm.em.fork();
  // no PK, so it is known only to the persist stack and not to the identity map
  em.persist(em.create(Author, { name: 'a2' }));
  await em.fork({ clear: false }).flush();
  await expect(orm.em.fork().count(Author)).resolves.toBe(2);
});

test('fork without clearing flushes the orphans removed in the parent', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1, { populate: ['books'] });
  const [orphan] = author.books;
  author.books.remove(orphan);
  const fork = em.fork({ clear: false });
  expect([...fork.getUnitOfWork().getOrphanRemoveStack()]).toEqual([orphan]);
  await fork.flush();
  await expect(orm.em.fork().find(Book, {})).resolves.toMatchObject([{ id: 2 }]);
});
