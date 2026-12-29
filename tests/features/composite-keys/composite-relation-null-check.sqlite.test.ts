import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Publisher = defineEntity({
  name: 'Publisher',
  properties: {
    country: p.string().primary(),
    code: p.integer().primary(),
  },
});

const Edition = defineEntity({
  name: 'Edition',
  properties: {
    publisher: () => p.manyToOne(Publisher).primary(),
    no: p.integer().primary(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string().nullable(),
    publisher: () => p.manyToOne(Publisher).nullable(),
    edition: () => p.manyToOne(Edition).nullable(),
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
  orm = await MikroORM.init({ entities: [Publisher, Edition, Book, Shelf], dbName: ':memory:' });
});

beforeEach(async () => {
  await orm.schema.refresh();
  const em = orm.em.fork();
  await em.insert(Publisher, { country: 'cz', code: 1 });
  await em.insert(Edition, { publisher: ['cz', 1], no: 5 });
  await em.insertMany(Shelf, [{ id: 1 }, { id: 2 }]);
  await em.insert(Book, { id: 1, publisher: ['cz', 1], edition: [['cz', 1], 5], shelf: 1 });
  await em.insert(Book, { id: 2, shelf: 2 });
  // a foreign key with only some columns set
  await em.getConnection().execute(`insert into book (id, publisher_country, edition_no) values (3, 'cz', 5)`);
});

afterAll(() => orm.close(true));

describe.each(['publisher', 'edition'] as const)('null check of a composite key relation (%s)', relation => {
  test.each([
    ['null', { [relation]: null }, [2]],
    ['$eq', { [relation]: { $eq: null } }, [2]],
    ['$ne', { [relation]: { $ne: null } }, [1]],
    ['$exists: true', { [relation]: { $exists: true } }, [1]],
    ['$exists: false', { [relation]: { $exists: false } }, [2]],
    ['$not', { $not: { [relation]: null } }, [1, 3]],
    ['nested $not', { [relation]: { $not: null } }, [1, 3]],
    ['$not with $ne', { $not: { [relation]: { $ne: null } } }, [2, 3]],
    ['$or', { $or: [{ [relation]: null }, { id: 1 }] }, [1, 2]],
  ])('%s', async (_, where, ids) => {
    const em = orm.em.fork();
    const books = await em.find(Book, where, { orderBy: { id: 1 } });
    expect(books.map(b => b.id)).toEqual(ids);
    await expect(em.count(Book, where)).resolves.toBe(ids.length);
    await expect(em.nativeUpdate(Book, where, { title: 'x' })).resolves.toBe(ids.length);
    await expect(em.nativeDelete(Book, where)).resolves.toBe(ids.length);
  });

  test('via joined relation', async () => {
    const em = orm.em.fork();
    const without = await em.find(Shelf, { books: { [relation]: null } });
    expect(without.map(s => s.id)).toEqual([2]);
    const some = await em.find(Shelf, { books: { [relation]: { $ne: null } } });
    expect(some.map(s => s.id)).toEqual([1]);
  });
});
