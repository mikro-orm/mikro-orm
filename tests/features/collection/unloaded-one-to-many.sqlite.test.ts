import { defineEntity, MikroORM, p, raw, Type } from '@mikro-orm/sqlite';

class LowerCaseType extends Type<string, string> {
  override convertToDatabaseValue(value: string): string {
    return value.toLowerCase();
  }

  override convertToJSValue(value: string): string {
    return value.toUpperCase();
  }

  override getColumnType(): string {
    return 'text';
  }
}

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    code: p.integer().unique().nullable(),
    notes: () => p.oneToMany(Note).mappedBy('author').orphanRemoval(),
    drafts: () => p.oneToMany(Note).mappedBy('author').where({ status: 'DRAFT' }).orphanRemoval(),
    favorites: () => p.oneToMany(Note).mappedBy('author').where({ favorite: true }),
    rawFavorites: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ [raw(alias => `${alias}.favorite`)]: true }),
    rawFinals: () =>
      p
        .oneToMany(Note)
        .mappedBy('author')
        .where({ [raw(alias => `${alias}.status = 'final' or ${alias}.id = 21`)]: [] })
        .orphanRemoval(),
    pinned: () => p.oneToMany(Pin).mappedBy('author').where({ favorite: true }).orphanRemoval(),
  },
});

const Note = defineEntity({
  name: 'Note',
  properties: {
    id: p.integer().primary(),
    favorite: p.boolean(),
    status: p.type(LowerCaseType),
    author: () => p.manyToOne(Author).targetKey('code').nullable(),
  },
});

const Entry = defineEntity({
  name: 'Entry',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    favorite: p.boolean(),
  },
});

const Pin = defineEntity({
  name: 'Pin',
  extends: Entry,
  properties: {
    author: () => p.manyToOne(Author),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Note, Entry, Pin], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  // the code of each author is the primary key of the other one
  const author = em.create(Author, { id: 1, code: 2 });
  const other = em.create(Author, { id: 2, code: 1 });
  em.create(Author, { id: 3, code: null });
  em.create(Note, { id: 11, favorite: true, status: 'DRAFT', author });
  em.create(Note, { id: 12, favorite: true, status: 'FINAL', author });
  em.create(Note, { id: 13, favorite: false, status: 'FINAL', author });
  em.create(Note, { id: 21, favorite: true, status: 'DRAFT', author: other });
  em.create(Note, { id: 31, favorite: true, status: 'DRAFT', author: null });
  em.create(Pin, { id: 1, favorite: true, author });
  em.create(Pin, { id: 2, favorite: false, author });
  await em.flush();
});

const authorCodes = async () => {
  const notes = await orm.em.fork().findAll(Note, { orderBy: { id: 'asc' } });
  return Object.fromEntries(notes.map(note => [note.id, note.author?.code]));
};

test.each([
  [1, 'notes', { 21: 1, 31: undefined }],
  [1, 'drafts', { 12: 2, 13: 2, 21: 1, 31: undefined }],
  [1, 'favorites', { 11: undefined, 12: undefined, 13: 2, 21: 1, 31: undefined }],
  [1, 'rawFavorites', { 11: undefined, 12: undefined, 13: 2, 21: 1, 31: undefined }],
  [1, 'rawFinals', { 11: 2, 21: 1, 31: undefined }],
  [3, 'notes', { 11: 2, 12: 2, 13: 2, 21: 1, 31: undefined }],
] as const)('removeAll on author %i changes only the rows in %s', async (id, property, expected) => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, id);
  author[property].removeAll();
  await em.flush();

  await expect(authorCodes()).resolves.toStrictEqual(expected);
});

test('set keeps the given items and the rows outside of the where condition', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1);
  author.favorites.set([em.getReference(Note, 11)]);
  await em.flush();

  await expect(authorCodes()).resolves.toStrictEqual({ 11: 2, 12: undefined, 13: 2, 21: 1, 31: undefined });
});

test('removeAll respects a where condition on a column of the TPT parent', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1);
  author.pinned.removeAll();
  await em.flush();

  const pins = await orm.em.fork().findAll(Pin);
  expect(pins.map(pin => pin.id)).toEqual([2]);
});
