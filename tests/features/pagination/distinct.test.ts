import { defineEntity, type MikroORM, p, QueryFlag } from '@mikro-orm/core';
import type { AbstractSqlDriver } from '@mikro-orm/sql';
import { MikroORM as SqliteORM } from '@mikro-orm/sqlite';
import { MikroORM as MySqlORM } from '@mikro-orm/mysql';
import { MikroORM as MariaDbORM } from '@mikro-orm/mariadb';
import { MikroORM as PostgresORM } from '@mikro-orm/postgresql';
import { MikroORM as MsSqlORM } from '@mikro-orm/mssql';
import { mockLogger } from '../../helpers.js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary().autoincrement(false),
    name: p.string(),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary().autoincrement(false),
    title: p.string(),
    author: () => p.manyToOne(Author),
  },
});

const entities = [Author, Book];
const dbName = 'mikro_orm_test_paginate_distinct';

describe.each([
  ['sqlite', () => SqliteORM.init({ entities, dbName: ':memory:' })],
  ['mysql', () => MySqlORM.init({ entities, dbName, port: 3308 })],
  ['mariadb', () => MariaDbORM.init({ entities, dbName, port: 3309 })],
  ['postgresql', () => PostgresORM.init({ entities, dbName })],
  ['mssql', () => MsSqlORM.init({ entities, dbName, password: 'Root.Root' })],
] as const)('paginating a distinct query with to-many joins (%s)', (dialect, init) => {
  let orm: MikroORM<AbstractSqlDriver>;

  beforeAll(async () => {
    orm = (await init()) as unknown as MikroORM<AbstractSqlDriver>;
    await orm.schema.refresh();
    // names are in the opposite order than the ids, and every author but the last has two matching books
    await orm.em.insertMany(Author, [
      { id: 1, name: 'd' },
      { id: 2, name: 'c' },
      { id: 3, name: 'b' },
      { id: 4, name: 'a' },
    ]);
    await orm.em.insertMany(Book, [
      { id: 1, title: 'match 1', author: 1 },
      { id: 2, title: 'match 2', author: 1 },
      { id: 3, title: 'match 3', author: 2 },
      { id: 4, title: 'match 4', author: 2 },
      { id: 5, title: 'match 5', author: 3 },
      { id: 6, title: 'match 6', author: 3 },
      { id: 7, title: 'other', author: 4 },
    ]);
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  test('em.find()', async () => {
    const find = async (limit: number, offset?: number) => {
      const authors = await orm.em
        .fork()
        .find(
          Author,
          { books: { title: { $like: 'match%' } } },
          { flags: [QueryFlag.DISTINCT], orderBy: { name: 'asc' }, limit, offset },
        );
      return authors.map(a => a.id);
    };

    await expect(find(2)).resolves.toEqual([3, 2]);
    await expect(find(2, 2)).resolves.toEqual([1]);
  });

  test('qb.distinct()', async () => {
    const mock = mockLogger(orm);
    const authors = await orm.em
      .fork()
      .createQueryBuilder(Author, 'a')
      .select('a.*')
      .distinct()
      .leftJoin('a.books', 'b')
      .where({ 'b.title': { $like: 'match%' } })
      .orderBy({ 'a.name': 'asc' })
      .limit(2)
      .getResultList();
    expect(authors.map(a => a.id)).toEqual([3, 2]);
    // only the outer query is distinct, the rows of the sub-query are already unique thanks to its `group by`
    expect(mock.mock.calls).toHaveLength(1);
    expect(mock.mock.calls[0][0].match(/select distinct/g)).toHaveLength(1);
  });

  test('qb.distinct() without joins', async () => {
    const authors = await orm.em
      .fork()
      .createQueryBuilder(Author, 'a')
      .select('a.*')
      .distinct()
      .orderBy({ 'a.name': 'asc' })
      .limit(2)
      .getResultList();
    expect(authors.map(a => a.id)).toEqual([4, 3]);
  });

  test.runIf(dialect === 'postgresql')('qb.distinctOn()', async () => {
    const authors = await orm.em
      .fork()
      .createQueryBuilder(Author, 'a')
      .select('a.*')
      .distinctOn('a.name')
      .leftJoin('a.books', 'b')
      .where({ 'b.title': { $like: 'match%' } })
      .orderBy({ 'a.name': 'asc' })
      .limit(2)
      .getResultList();
    expect(authors.map(a => a.id)).toEqual([3, 2]);
  });
});
