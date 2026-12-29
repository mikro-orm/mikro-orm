import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Geo = defineEntity({
  embeddable: true,
  name: 'Geo',
  properties: {
    lat: p.double(),
    secret: p.string().lazy(),
  },
});

const Stats = defineEntity({
  embeddable: true,
  name: 'Stats',
  properties: {
    short: p
      .integer()
      .formula(cols => `(select 1 + length(${cols.name}))`)
      .lazy(),
    long: p
      .integer()
      .formula(cols => `(select 2 + length(${cols.name}))`)
      .lazy(),
    note: p.string().nullable(),
    geo: () => p.embedded(Geo),
  },
});

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    stats: () => p.embedded(Stats),
    home: () => p.embedded(Geo).object(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Author, Book, Stats, Geo],
  });
  await orm.schema.create();
  orm.em.create(Author, {
    id: 1,
    name: 'Austen',
    stats: { note: 'classic', geo: { lat: 51.5, secret: 'x' } },
    home: { lat: 48.2, secret: 'y' },
  });
  orm.em.create(Book, { id: 10, author: 1 });
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());

afterAll(() => orm.close(true));

test('a field of an inlined embeddable on a joined relation is loaded by the find query alone', async () => {
  const mock = mockLogger(orm);
  const [book] = await orm.em.find(Book, {}, { fields: ['author.stats.note'], strategy: 'joined' });

  expect(book.author.stats.note).toBe('classic');
  expect(mock.mock.calls).toHaveLength(1);
});

test('a nested field of an inlined embeddable on a joined relation is loaded by the find query alone', async () => {
  const mock = mockLogger(orm);
  const [book] = await orm.em.find(Book, {}, { fields: ['author.stats.geo.lat'], strategy: 'joined' });

  expect(book.author.stats.geo.lat).toBe(51.5);
  expect(mock.mock.calls).toHaveLength(1);
});

test('a field of an object embeddable on a joined relation is loaded by the find query alone', async () => {
  const mock = mockLogger(orm);
  const [book] = await orm.em.find(Book, {}, { fields: ['author.home.lat'], strategy: 'joined' });

  expect(book.author.home.lat).toBe(48.2);
  expect(mock.mock.calls).toHaveLength(1);
});

test('lazy fields of an inlined embeddable named on a joined relation are loaded', async () => {
  const [book] = await orm.em.find(
    Book,
    {},
    { fields: ['author.stats.long', 'author.stats.geo.secret'], strategy: 'joined' },
  );

  expect(book.author.stats.long).toBe(8);
  expect(book.author.stats.geo.secret).toBe('x');
});

test('an inlined embeddable selected whole on a joined relation loads its lazy fields', async () => {
  const [book] = await orm.em.find(Book, {}, { fields: ['author.stats'], strategy: 'joined' });

  expect(book.author.stats).toMatchObject({ short: 7, long: 8, note: 'classic', geo: { lat: 51.5, secret: 'x' } });
});

test('an inlined embeddable selected whole in a query builder join loads its lazy fields', async () => {
  const book = await orm.em
    .createQueryBuilder(Book, 'b')
    .select('*')
    .leftJoinAndSelect('b.author', 'a', {}, ['id', 'stats'])
    .getSingleResult();

  expect(book!.author.stats).toMatchObject({ short: 7, long: 8, note: 'classic', geo: { lat: 51.5, secret: 'x' } });
});

test('lazy fields of an inlined embeddable stay unloaded when not asked for', async () => {
  const [book] = await orm.em.find(Book, {}, { populate: ['author'], strategy: 'joined' });

  expect(book.author.stats.note).toBe('classic');
  expect(book.author.stats.long).toBeUndefined();
});
