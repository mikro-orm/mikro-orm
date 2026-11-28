import { defineEntity, type MikroORM, p } from '@mikro-orm/core';
import { MikroORM as SqliteORM } from '@mikro-orm/sqlite';
import { MikroORM as MySqlORM } from '@mikro-orm/mysql';
import { MikroORM as MariaDbORM } from '@mikro-orm/mariadb';

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

const dbName = 'offset_without_limit';

describe.each([
  ['sqlite', () => SqliteORM.init({ entities: [Book], dbName: ':memory:' })],
  ['mysql', () => MySqlORM.init({ entities: [Book], dbName, port: 3308 })],
  ['mariadb', () => MariaDbORM.init({ entities: [Book], dbName, port: 3309 })],
] as const)('offset without limit (%s)', (_, init) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await init();
    await orm.schema.refresh();
    await orm.em.insertMany(Book, [
      { id: 1, title: 'a' },
      { id: 2, title: 'b' },
      { id: 3, title: 'c' },
    ]);
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  test('em.find()', async () => {
    const books = await orm.em.fork().find(Book, {}, { orderBy: { id: 'asc' }, offset: 1 });
    expect(books.map(b => b.id)).toEqual([2, 3]);
  });

  test('em.find() with explicit limit', async () => {
    const books = await orm.em.fork().find(Book, {}, { orderBy: { id: 'asc' }, offset: 1, limit: 1 });
    expect(books.map(b => b.id)).toEqual([2]);
  });
});
