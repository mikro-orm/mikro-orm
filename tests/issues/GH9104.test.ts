import { MikroORM, defineEntity, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string().nullable(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string().nullable(),
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Author, Book],
  });
  await orm.schema.create();
  const em = orm.em.fork();
  await em.insertMany(Author, [
    { id: 1, name: 'a1' },
    { id: 2, name: 'a2' },
  ]);
  await em.insertMany(Book, [
    { id: 10, title: 'b10', author: 1 },
    { id: 11, title: 'b11', author: 2 },
  ]);
});

afterAll(async () => {
  await orm.close(true);
});

test('GH 9104: $not on relation PK inside $and/$or/$some uses relation alias', async () => {
  const em = orm.em.fork();
  const mock = mockLogger(orm, ['query']);

  const r1 = await em.find(Author, { books: { $and: [{ $not: { id: 11 } }] } });
  expect(r1.map(a => a.id)).toEqual([1]);
  expect(mock.mock.calls[0][0]).toContain('not (`b1`.`id` = ?)');

  mock.mockClear();
  const r2 = await em.find(Author, { books: { $or: [{ $not: { id: 11 } }, { title: 'zzz' }] } });
  expect(r2.map(a => a.id)).toEqual([1]);
  expect(mock.mock.calls[0][0]).toContain('(not (`b1`.`id` = ?) or `b1`.`title` = ?)');

  mock.mockClear();
  const r3 = await em.find(Author, { books: { $some: { $and: [{ $not: { id: 11 } }] } } });
  expect(r3.map(a => a.id)).toEqual([1]);
  expect(mock.mock.calls[0][0]).toContain('not (`b1`.`id` = ?)');

  mock.mockClear();
  const r4 = await em.find(Author, { books: { $none: { $and: [{ $not: { id: 11 } }] } } });
  expect(r4.map(a => a.id)).toEqual([2]);
  expect(mock.mock.calls[0][0]).toContain('not (`b1`.`id` = ?)');

  mock.mockClear();
  const r5 = await em.find(Author, { books: { $and: [{ $not: { $not: { id: 11 } } }] } });
  expect(r5.map(a => a.id)).toEqual([2]);
  expect(mock.mock.calls[0][0]).toContain('not (not (`b1`.`id` = ?))');
});

test('GH 9104: m:1 direct $not and $and/$not on relation PK', async () => {
  const em = orm.em.fork();
  const mock = mockLogger(orm, ['query']);

  // Direct m:1 $not still uses FK column on root without join
  const b1 = await em.find(Book, { author: { $not: { id: 2 } } });
  expect(b1.map(b => b.id)).toEqual([10]);
  expect(mock.mock.calls[0][0]).toContain('not (`b0`.`author_id` = ?)');

  // m:1 $and + $not alone is lifted to FK column on root without join
  mock.mockClear();
  const b2 = await em.find(Book, { author: { $and: [{ $not: { id: 2 } }] } });
  expect(b2.map(b => b.id)).toEqual([10]);
  expect(mock.mock.calls[0][0]).toContain('not (`b0`.`author_id` = ?)');

  // m:1 $and + $not with non-PK property joins author and uses relation alias
  mock.mockClear();
  const b3 = await em.find(Book, { author: { $and: [{ $not: { id: 2 } }, { name: 'a1' }] } });
  expect(b3.map(b => b.id)).toEqual([10]);
  expect(mock.mock.calls[0][0]).toContain('not (`a1`.`id` = ?)');
});
