import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    published: p.boolean(),
    author: () => p.manyToOne(Author).ref(),
  },
  filters: {
    published: { name: 'published', cond: { published: true }, default: false },
  },
});

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('author'),
    publishedBooks: () => p.oneToMany(Book).mappedBy('author').filters(['published']),
    favouriteBooks: () => p.manyToMany(Book).filters(['published']),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Author, Book],
    dbName: ':memory:',
  });
  await orm.schema.create();

  const author = orm.em.create(Author, { id: 1 });
  const b1 = orm.em.create(Book, { id: 1, title: 'b1', published: true, author });
  const b2 = orm.em.create(Book, { id: 2, title: 'b2', published: false, author });
  author.favouriteBooks.add(b1, b2);
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());

afterAll(() => orm.close(true));

test('Collection.matching() on 1:m applies the filters declared on the relation', async () => {
  const author = await orm.em.findOneOrFail(Author, 1);
  const loaded = await author.publishedBooks.loadItems();
  expect(loaded.map(b => b.title)).toEqual(['b1']);
  await expect(author.publishedBooks.loadCount()).resolves.toBe(1);

  const items = await author.publishedBooks.matching({ where: {}, orderBy: { id: 'asc' } });
  expect(items.map(b => b.title)).toEqual(['b1']);

  // the query-level option still overrides it, without being modified
  const options = { where: {}, orderBy: { id: 'asc' } as const, filters: { published: false } };
  const all = await author.publishedBooks.matching(options);
  expect(all.map(b => b.title)).toEqual(['b1', 'b2']);
  expect(options.filters).toEqual({ published: false });
});

test('Collection.matching() on m:n applies the filters declared on the relation', async () => {
  const author = await orm.em.findOneOrFail(Author, 1);
  const loaded = await author.favouriteBooks.loadItems();
  expect(loaded.map(b => b.title)).toEqual(['b1']);

  const items = await author.favouriteBooks.matching({ where: {}, orderBy: { id: 'asc' } });
  expect(items.map(b => b.title)).toEqual(['b1']);

  const all = await author.favouriteBooks.matching({ where: {}, orderBy: { id: 'asc' }, filters: false });
  expect(all.map(b => b.title)).toEqual(['b1', 'b2']);
});
