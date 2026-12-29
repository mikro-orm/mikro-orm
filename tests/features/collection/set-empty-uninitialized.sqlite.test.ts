import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    author: () => p.manyToOne(Author).nullable(),
    tags: () => p.manyToMany(Tag),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book, Tag], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  em.create(Author, { id: 1, books: [{ id: 1, tags: [{ id: 1 }, { id: 2 }] }] });
  await em.flush();
});

test('set([]) removes the items of a M:N collection that is not loaded', async () => {
  const em = orm.em.fork();
  const book = await em.findOneOrFail(Book, 1);
  book.tags.set([]);
  await em.flush();

  await expect(orm.em.fork().count(Book, { tags: { $some: {} } })).resolves.toBe(0);
});

test('assigning an empty array disconnects the items of a 1:M collection that is not loaded', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1);
  em.assign(author, { books: [] });
  await em.flush();

  await expect(orm.em.fork().findOneOrFail(Book, 1)).resolves.toMatchObject({ author: null });
});

test('set([]) runs no query for a loaded collection that is already empty', async () => {
  await orm.em.fork().insert(Author, { id: 2 });
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 2, { populate: ['books'] });
  const mock = mockLogger(orm);
  author.books.set([]);
  await em.flush();

  expect(mock).not.toHaveBeenCalled();
});
