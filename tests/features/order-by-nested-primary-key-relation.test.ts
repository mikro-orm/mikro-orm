import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const User = defineEntity({
  name: 'User',
  properties: {
    uuid: p.string().primary(),
    name: p.string(),
  },
});

// the primary key is a relation
const Author = defineEntity({
  name: 'Author',
  properties: {
    user: () => p.manyToOne(User).primary(),
    level: p.integer(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
    shelf: () => p.manyToOne(Shelf).nullable(),
  },
});

const Shelf = defineEntity({
  name: 'Shelf',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('shelf'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [User, Author, Book, Shelf],
    dbName: ':memory:',
    colors: false,
  });
  await orm.schema.create();

  await orm.em.insertMany(User, [
    { uuid: 'u1', name: 'Zoe' },
    { uuid: 'u2', name: 'Adam' },
    { uuid: 'u3', name: 'Mia' },
  ]);
  await orm.em.insertMany(Author, [
    { user: 'u1', level: 1 },
    { user: 'u2', level: 2 },
    { user: 'u3', level: 3 },
  ]);
  await orm.em.insert(Shelf, { id: 1 });
  await orm.em.insertMany(Book, [
    { id: 1, title: 'b1', author: 'u1', shelf: 1 },
    { id: 2, title: 'b2', author: 'u2', shelf: 1 },
    { id: 3, title: 'b3', author: 'u3', shelf: 1 },
  ]);
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

describe.each(['joined', 'select-in', 'balanced'] as const)('%s strategy', strategy => {
  test('em.find() sorts by a property of the primary key relation', async () => {
    const mock = mockLogger(orm);
    const books = await orm.em.find(Book, {}, { strategy, orderBy: { author: { user: { name: 'asc' } } } });

    expect(books.map(b => b.id)).toEqual([2, 3, 1]);
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0][0]).toMatch(/ order by `u2`\.`name` asc \[took/);
  });

  test('the nested sort can be combined with other ones', async () => {
    const books = await orm.em.find(
      Book,
      {},
      {
        strategy,
        populate: ['author'],
        orderBy: [{ author: { user: { name: 'desc' }, level: 'asc' } }, { title: 'desc' }],
      },
    );

    expect(books.map(b => b.id)).toEqual([1, 3, 2]);
  });

  test('the primary key of the nested relation is sorted by the local column', async () => {
    const mock = mockLogger(orm);
    const books = await orm.em.find(Book, {}, { strategy, orderBy: { author: { user: { uuid: 'desc' } } } });

    expect(books.map(b => b.id)).toEqual([3, 2, 1]);
    expect(mock.mock.calls[0][0]).not.toContain(' join ');
    expect(mock.mock.calls[0][0]).toContain('order by `b0`.`author_user_uuid` desc');
  });

  test('a populated collection can be sorted by the nested relation', async () => {
    const [shelf] = await orm.em.find(
      Shelf,
      {},
      { strategy, populate: ['books'], orderBy: { books: { author: { user: { name: 'asc' } } } } },
    );

    expect(shelf.books.getIdentifiers()).toEqual([2, 3, 1]);
  });

  test('`populateOrderBy` sorts by the primary key of the nested relation', async () => {
    const [shelf] = await orm.em.find(
      Shelf,
      {},
      { strategy, populate: ['books'], populateOrderBy: { books: { author: { user: { uuid: 'desc' } } } } },
    );

    expect(shelf.books.getIdentifiers()).toEqual([3, 2, 1]);
  });
});
