import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Publisher = defineEntity({
  name: 'Publisher',
  properties: {
    country: p.string().primary(),
    code: p.integer().primary(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    publisher: () => p.manyToOne(Publisher).nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Publisher, Book],
    dbName: ':memory:',
  });
  await orm.schema.create();

  orm.em.create(Publisher, { country: 'cz', code: 1 });
  orm.em.create(Book, { id: 1, title: 'one', publisher: ['cz', 1] });
  orm.em.create(Book, { id: 2, title: 'two' });
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

test.each([
  ['null', { publisher: null }, [2]],
  ['$eq', { publisher: { $eq: null } }, [2]],
  ['$ne', { publisher: { $ne: null } }, [1]],
  ['$not', { $not: { publisher: null } }, [1]],
  ['$or', { $or: [{ publisher: null }, { id: 1 }] }, [1, 2]],
])('relation to an entity with composite key can be compared with null (%s)', async (_, where, ids) => {
  const books = await orm.em.find(Book, where, { orderBy: { id: 'asc' } });
  expect(books.map(b => b.id)).toEqual(ids);
});

test('native update can filter by a missing relation to an entity with composite key', async () => {
  await expect(orm.em.nativeUpdate(Book, { publisher: null }, { title: 'none' })).resolves.toBe(1);
  await expect(orm.em.findOneOrFail(Book, 2)).resolves.toMatchObject({ title: 'none' });
});
