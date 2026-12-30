import { defineEntity, MikroORM, p, raw, Type } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqliteDriver } from '@mikro-orm/sqlite';

class LowerCaseType extends Type<string, string> {
  override convertToDatabaseValue(value: string): string {
    return value.toLowerCase();
  }

  override convertToJSValue(value: string): string {
    return value.toUpperCase();
  }

  override getColumnType(): string {
    return 'varchar(255)';
  }
}

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary().autoincrement(false),
    code: p.integer().unsigned().unique().nullable(),
    notes: () => p.oneToMany(Note).mappedBy('author').orphanRemoval(),
    drafts: () => p.oneToMany(Note).mappedBy('author').where({ status: 'DRAFT' }).orphanRemoval(),
    favorites: () => p.oneToMany(Note).mappedBy('author').where({ favorite: true }),
    either: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ $or: [{ favorite: false }, { id: 21 }] })
        .orphanRemoval(),
    rawEither: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ [raw(`status = 'draft' or id = 21`)]: [] })
        .orphanRemoval(),
    grouped: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ group: { name: 'a' } })
        .orphanRemoval(),
    groupedNoOrphans: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ group: { name: 'a' } }),
  },
});

const Group = defineEntity({
  name: 'Group',
  tableName: 'note_group',
  properties: {
    id: p.integer().primary().autoincrement(false),
    name: p.string(),
    // shares the column name with `Note.author`
    author: () => p.manyToOne(Author).nullable(),
  },
});

const Note = defineEntity({
  name: 'Note',
  properties: {
    id: p.integer().primary().autoincrement(false),
    favorite: p.boolean(),
    status: p.type(LowerCaseType),
    author: () => p.manyToOne(Author).targetKey('code').nullable(),
    group: () => p.manyToOne(Group).nullable(),
  },
});

const dbName = 'mikro_orm_replace_unloaded_1m';

describe.each([
  ['sqlite', SqliteDriver, { dbName: ':memory:' }],
  ['postgresql', PostgreSqlDriver, { dbName }],
  ['mysql', MySqlDriver, { dbName, port: 3308 }],
] as const)('replacing an unloaded 1:M collection [%s]', (_, driver, options) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<any>({ entities: [Author, Note, Group], driver, ...options });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    // the code of each author is the primary key of the other one
    const author = em.create(Author, { id: 1, code: 2 });
    const other = em.create(Author, { id: 2, code: 1 });
    em.create(Author, { id: 3, code: null });
    const group = em.create(Group, { id: 1, name: 'a', author: other });
    em.create(Note, { id: 11, favorite: true, status: 'DRAFT', author, group });
    em.create(Note, { id: 12, favorite: true, status: 'FINAL', author });
    em.create(Note, { id: 13, favorite: false, status: 'FINAL', author });
    em.create(Note, { id: 21, favorite: true, status: 'DRAFT', author: other, group });
    em.create(Note, { id: 31, favorite: true, status: 'DRAFT', author: null, group });
    await em.flush();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  const authorCodes = async () => {
    const notes = await orm.em.fork().findAll(Note, { orderBy: { id: 'asc' } });
    return Object.fromEntries(notes.map(note => [note.id, note.author?.code ?? null]));
  };

  test.each([
    [1, 'notes', { 21: 1, 31: null }],
    [1, 'drafts', { 12: 2, 13: 2, 21: 1, 31: null }],
    [1, 'favorites', { 11: null, 12: null, 13: 2, 21: 1, 31: null }],
    [1, 'either', { 11: 2, 12: 2, 21: 1, 31: null }],
    [1, 'rawEither', { 12: 2, 13: 2, 21: 1, 31: null }],
    [1, 'grouped', { 12: 2, 13: 2, 21: 1, 31: null }],
    [1, 'groupedNoOrphans', { 11: null, 12: 2, 13: 2, 21: 1, 31: null }],
    [3, 'notes', { 11: 2, 12: 2, 13: 2, 21: 1, 31: null }],
  ] as const)('removeAll() on author %i changes only the rows in `%s`', async (id, property, expected) => {
    const em = orm.em.fork();
    const author = await em.findOneOrFail(Author, id);
    author[property].removeAll();
    await em.flush();

    await expect(authorCodes()).resolves.toEqual(expected);
  });

  test('set() keeps the given items and the rows outside of the condition', async () => {
    const em = orm.em.fork();
    const author = await em.findOneOrFail(Author, 1);
    author.favorites.set([em.getReference(Note, 11)]);
    await em.flush();

    await expect(authorCodes()).resolves.toEqual({ 11: 2, 12: null, 13: 2, 21: 1, 31: null });
  });
});
