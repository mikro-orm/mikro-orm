import { defineEntity, MikroORM, p, raw } from '@mikro-orm/sqlite';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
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
    price: p.integer(),
    author: () => p.manyToOne(Author),
    tags: () => p.manyToMany(Tag),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Author, Tag, Book],
    dbName: ':memory:',
    loadStrategy: 'joined',
  });
  await orm.schema.create();

  orm.em.create(Author, { id: 1, name: 'a' });
  orm.em.create(Author, { id: 2, name: 'b' });
  orm.em.create(Author, { id: 3, name: 'c' });
  orm.em.create(Tag, { id: 1 });
  orm.em.create(Tag, { id: 2 });
  orm.em.create(Author, { id: 4, name: 'd' });
  orm.em.create(Tag, { id: 3 });
  orm.em.create(Tag, { id: 4 });
  orm.em.create(Tag, { id: 5 });
  orm.em.create(Book, { id: 1, price: 10, author: 3, tags: [1, 2] });
  orm.em.create(Book, { id: 2, price: 20, author: 2, tags: [1, 2] });
  orm.em.create(Book, { id: 3, price: 20, author: 1, tags: [1, 2] });
  orm.em.create(Book, { id: 4, price: 30, author: 4, tags: [3, 5] });
  orm.em.create(Book, { id: 5, price: 30, author: 4, tags: [4] });
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

test('paginated query keeps rows matched by another `$or` branch than the ordered relation', async () => {
  const [books, total] = await orm.em.findAndCount(
    Book,
    { $or: [{ author: { name: 'a' } }, { price: 10 }] },
    { populate: ['tags'], orderBy: { author: { name: 'asc' } }, limit: 10 },
  );

  expect(total).toBe(2);
  expect(books.map(b => b.id)).toEqual([3, 1]);
});

test('paginated query keeps rows matched by any `$or` branch on the ordered relation', async () => {
  const [books, total] = await orm.em.findAndCount(
    Book,
    { $or: [{ author: { name: 'a' } }, { author: { name: 'b' } }] },
    { populate: ['tags'], orderBy: { author: { name: 'asc' } }, limit: 10 },
  );

  expect(total).toBe(2);
  expect(books.map(b => b.id)).toEqual([3, 2]);
});

test('paginated query keeps rows matched by a raw `$or` branch on another relation', async () => {
  const [books, total] = await orm.em.findAndCount(
    Book,
    { $or: [{ author: { name: 'a' } }, { tags: { [raw(a => `${a}.id`)]: 1 } }] },
    { populate: ['tags'], orderBy: { author: { name: 'asc' } }, limit: 10 },
  );

  expect(total).toBe(3);
  expect(books.map(b => b.id)).toEqual([3, 2, 1]);
});

test('paginated query orders only by rows matching the conditions inside `$and`', async () => {
  const books = await orm.em
    .createQueryBuilder(Book, 'b')
    .leftJoin('b.tags', 't')
    .where({ $and: [{ 't.id': { $in: [3, 4] } }, { 'b.author': 4 }] })
    .orderBy({ 't.id': 'desc' })
    .limit(10)
    .getResult();

  expect(books.map(b => b.id)).toEqual([5, 4]);
});
