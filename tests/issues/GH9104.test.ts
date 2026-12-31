import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  filters: {
    not11: { name: 'not11', cond: { $not: { id: 11 } }, default: false },
    notAuthor2: { name: 'notAuthor2', cond: { author: { $not: { id: 2 } } }, default: false },
  },
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ dbName: ':memory:', entities: [Author, Book] });
  await orm.schema.create();
  await orm.em.fork().insertMany(Author, [{ id: 1 }, { id: 2 }, { id: 11 }]);
  await orm.em.fork().insertMany(Book, [
    { id: 10, title: 'a', author: 1 },
    { id: 11, title: 'b', author: 2 },
    { id: 12, title: 'c', author: 11 },
  ]);
});

afterAll(() => orm.close(true));

test.each([
  [{ $not: { id: 11 } }, [1, 11]],
  [{ $and: [{ $not: { id: 11 } }] }, [1, 11]],
  [{ $and: [{ $not: { id: 11 } }, { $not: { id: 12 } }] }, [1]],
  [{ $or: [{ $not: { id: 11 } }, { title: 'zzz' }] }, [1, 11]],
  [{ $and: [{ $or: [{ $not: { id: 11 } }] }] }, [1, 11]],
  [{ $not: { $and: [{ $not: { id: 11 } }] } }, [2]],
  [{ $and: [{ $not: { $not: { id: 11 } } }] }, [2]],
  [{ $some: { $and: [{ $not: { id: 11 } }] } }, [1, 11]],
  [{ $none: { $or: [{ $not: { id: 11 } }] } }, [2]],
  [{ $every: { $and: [{ $not: { id: 11 } }] } }, [1, 11]],
])('negated primary key of a to-many relation: %j', async (books, expected) => {
  const authors = await orm.em.fork().find(Author, { books }, { orderBy: { id: 1 } });
  expect(authors.map(a => a.id)).toEqual(expected);
});

test.each([
  [{ $not: { id: 2 } }, false],
  [{ $and: [{ $not: { id: 2 } }] }, false],
  [{ $or: [{ $not: { id: 2 } }] }, false],
  [{ $and: [{ $not: { $not: { $not: { id: 2 } } } }] }, true],
])('negated primary key of a to-one relation: %j', async (author, joined) => {
  const mock = mockLogger(orm);
  const books = await orm.em.fork().find(Book, { author }, { orderBy: { id: 1 } });
  expect(books.map(b => b.id)).toEqual([10, 12]);
  expect(mock.mock.calls[0][0].includes('join')).toBe(joined);

  const populated = await orm.em
    .fork()
    .find(Book, { author }, { orderBy: { id: 1 }, populate: ['author'], strategy: 'joined' });
  expect(populated.map(b => b.id)).toEqual([10, 12]);
});

test('negated primary key in a filter of a joined relation', async () => {
  for (const filter of ['not11', 'notAuthor2']) {
    const authors = await orm.em
      .fork()
      .find(Author, {}, { populate: ['books'], strategy: 'joined', orderBy: { id: 1 }, filters: { [filter]: true } });
    expect(authors.map(a => a.books.getIdentifiers())).toEqual([[10], [], [12]]);
  }
});
