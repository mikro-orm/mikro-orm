import { MikroORM, defineEntity, p } from '@mikro-orm/sql-js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
  await orm.schema.create();
  const em = orm.em.fork();
  const author = em.create(Author, { id: 1 });
  em.create(Book, { id: 1, title: 'Keep', author });
  em.create(Book, { id: 2, title: 'Drop', author });
  await em.flush();
});

afterAll(() => orm.close(true));

test('a dataloader refresh removes numeric indexes for items no longer in the collection', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1);
  const books = await author.books.load({ dataloader: true, orderBy: { id: 'asc' } });
  expect(books[1].title).toBe('Drop');

  await books.load({ refresh: true, dataloader: true, where: { title: 'Keep' } });
  expect(books.getItems().map(book => book.title)).toEqual(['Keep']);
  expect(books[0].title).toBe('Keep');
  expect(books[1]).toBeUndefined();

  await books.load({ refresh: true, dataloader: true, where: { title: 'Missing' } });
  expect(books.getItems()).toEqual([]);
  expect(books[0]).toBeUndefined();
});
