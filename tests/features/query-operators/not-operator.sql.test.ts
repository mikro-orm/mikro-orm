import {
  defineEntity,
  type FilterQuery,
  type IDatabaseDriver,
  type InferEntity,
  MikroORM,
  p,
  raw,
  Utils,
} from '@mikro-orm/core';
import { PLATFORMS } from '../../bootstrap.js';

const Tag = defineEntity({
  name: 'Tag',
  embeddable: true,
  properties: { name: p.string() },
});

const Author = defineEntity({
  name: 'Author',
  properties: { id: p.integer().primary(), name: p.string() },
});

const Shelf = defineEntity({
  name: 'Shelf',
  properties: { room: p.integer().primary(), slot: p.integer().primary() },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string().fieldName('book_title'),
    price: p.integer().nullable(),
    author: () => p.manyToOne(Author),
    shelf: () => p.manyToOne(Shelf),
    meta: p.json<{ pages: number }>(),
    tags: p.embedded(Tag).array(),
    labels: p.json<{ name: string; rank: number }[]>(),
  },
});

const options = {
  sqlite: { dbName: ':memory:' },
  pglite: { dbName: 'memory://' },
};

describe.each(Utils.keys(options))('$not on a property [%s]', type => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<IDatabaseDriver>({
      entities: [Tag, Author, Shelf, Book],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.create();

    const em = orm.em.fork();
    em.create(Author, { id: 1, name: 'Tolkien' });
    em.create(Author, { id: 2, name: 'Herbert' });
    em.create(Shelf, { room: 1, slot: 1 });
    em.create(Shelf, { room: 1, slot: 2 });
    em.create(Shelf, { room: 2, slot: 1 });
    em.create(Book, {
      id: 1,
      title: 'The Hobbit',
      price: 10,
      author: 1,
      shelf: [1, 1],
      meta: { pages: 300 },
      tags: [{ name: 'fantasy' }],
      labels: [{ name: 'classic', rank: 9 }],
    });
    em.create(Book, {
      id: 2,
      title: 'Dune',
      price: 20,
      author: 2,
      shelf: [1, 2],
      meta: { pages: 600 },
      tags: [{ name: 'scifi' }],
      labels: [{ name: 'epic', rank: 1000 }],
    });
    em.create(Book, {
      id: 3,
      title: 'The Road',
      price: null,
      author: 2,
      shelf: [2, 1],
      meta: { pages: 250 },
      tags: [{ name: 'drama' }, { name: 'fantasy' }],
      labels: [
        { name: 'cozy', rank: 50 },
        { name: 'award', rank: 2000 },
      ],
    });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test.each<[string, FilterQuery<InferEntity<typeof Book>>, number[]]>([
    ['$like', { title: { $not: { $like: 'The%' } } }, [2]],
    ['regular expression', { title: { $not: /^The/ } }, [2]],
    ['$in', { id: { $not: { $in: [1, 2] } } }, [3]],
    ['list', { id: { $not: [1, 2] } }, [3]],
    ['$gt', { price: { $not: { $gt: 10 } } }, [1]],
    ['next to another operator', { price: { $not: { $gt: 15 }, $gte: 10 } }, [1]],
    ['empty', { price: { $not: {} } }, []],
    ['relation', { author: { $not: { $in: [1] } } }, [2, 3]],
    ['composite key', { shelf: { $not: [1, 2] } }, [1, 3]],
    [
      'list of composite keys',
      {
        shelf: {
          $not: [
            [1, 2],
            [2, 1],
          ],
        },
      },
      [1],
    ],
    ['JSON property', { meta: { pages: { $not: { $gt: 280 } } } }, [3]],
    ['array of embeddables', { tags: { name: { $not: { $in: ['fantasy', 'scifi'] } } } }, [3]],
    ['value in array of embeddables', { tags: { name: { $not: 'fantasy' } } }, [2, 3]],
    ['empty in array of embeddables', { tags: { name: { $not: {} } } }, []],
    ['$elemMatch', { labels: { $elemMatch: { name: { $not: { $like: 'c%' } } } } }, [2, 3]],
    ['number in $elemMatch', { labels: { $elemMatch: { rank: { $not: { $gt: 100 } } } } }, [1, 3]],
    ['list of numbers in $elemMatch', { labels: { $elemMatch: { rank: { $not: { $in: [9, 50] } } } } }, [2, 3]],
  ])('%s', async (_, where, ids) => {
    const books = await orm.em.fork().find(Book, where, { orderBy: { id: 'asc' } });
    expect(books.map(b => b.id)).toEqual(ids);
  });

  test('raw key', async () => {
    const em = orm.em.fork();
    const list = await em.find(Book, { [raw('lower(book_title)')]: { $not: ['dune', 'the road'] } });
    expect(list.map(b => b.id)).toEqual([1]);

    // an empty list keeps the fragment as the whole condition, like `{ $not: { [raw(...)]: [] } }`
    const empty = await em.find(Book, { [raw('book_title = ?', ['Dune'])]: { $not: [] } }, { orderBy: { id: 'asc' } });
    expect(empty.map(b => b.id)).toEqual([1, 3]);
    const empty2 = await em.find(Book, { [raw(`book_title = 'Dune'`)]: { $not: [] } }, { orderBy: { id: 'asc' } });
    expect(empty2.map(b => b.id)).toEqual([1, 3]);
  });
});
