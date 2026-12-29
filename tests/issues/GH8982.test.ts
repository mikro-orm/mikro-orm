import { MikroORM } from '@mikro-orm/sqlite';
import { defineEntity, p, wrap } from '@mikro-orm/core';
import { mockLogger } from '../helpers.js';

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    bio: p.string().nullable(),
    editor: () => p.manyToOne(User).nullable(),
    mentor: () => p.manyToOne(Author).nullable(),
    students: () => p.oneToMany(Author).mappedBy('mentor'),
    books: () => p.oneToMany(Book).mappedBy('author'),
    profile: () => p.oneToOne(Profile).mappedBy('author').nullable(),
  },
});

const Profile = defineEntity({
  name: 'Profile',
  properties: {
    id: p.integer().primary(),
    note: p.string().nullable(),
    author: () => p.oneToOne(Author).inversedBy('profile').owner(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    subtitle: p.string().nullable(),
    author: () => p.manyToOne(Author),
    chapters: () => p.oneToMany(Chapter).mappedBy('book'),
    tags: () => p.manyToMany(Tag).inversedBy('books'),
    likes: () => p.oneToMany(Like).mappedBy('target'),
  },
});

const Chapter = defineEntity({
  name: 'Chapter',
  properties: {
    id: p.integer().primary(),
    note: p.string().nullable(),
    book: () => p.manyToOne(Book),
  },
});

const Like = defineEntity({
  name: 'Like',
  properties: {
    id: p.integer().primary(),
    mood: p.string().nullable(),
    target: () => p.manyToOne([Book, Chapter]),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    note: p.string().nullable(),
    books: () => p.manyToMany(Book).mappedBy('tags'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [User, Author, Profile, Book, Chapter, Like, Tag],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  const editor = em.create(User, { id: 1, name: 'Editor' });
  const author = em.create(Author, { id: 1, name: 'Initial', bio: 'bio', editor });
  em.create(Profile, { id: 1, note: 'note', author });
  const tag = em.create(Tag, { id: 1, note: 'note' });
  const book = em.create(Book, { id: 1, title: 'Hello', subtitle: 'subtitle', author, tags: [tag] });
  em.create(Chapter, { id: 1, note: 'note', book });
  em.create(Like, { id: 1, mood: 'mood', target: book });
  await em.flush();
});

afterAll(() => orm.close(true));

const update = async () => {
  const em = orm.em.fork();
  await em.nativeUpdate(Author, 1, { name: 'Renamed', bio: null, editor: null });
  await em.nativeUpdate(Profile, 1, { note: null });
  await em.nativeUpdate(Book, 1, { title: 'Edited', subtitle: null });
  await em.nativeUpdate(Chapter, 1, { note: null });
  await em.nativeUpdate(Like, 1, { mood: null });
  await em.nativeUpdate(Tag, 1, { note: null });
};

describe.each(['joined', 'select-in'] as const)('refresh with populate (%s)', strategy => {
  test('m:1', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(Book, 1, { populate: ['author'], strategy });
    await update();
    const book = await em.findOneOrFail(Book, 1, { populate: ['author'], strategy, refresh: true });
    expect(wrap(book.author).toObject()).toMatchObject({ name: 'Renamed', bio: null, editor: null });
  });

  test('1:m', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(Author, 1, { populate: ['books'], strategy });
    await update();
    const author = await em.findOneOrFail(Author, 1, { populate: ['books'], strategy, refresh: true });
    expect(author.books[0]).toMatchObject({ title: 'Edited', subtitle: null });
    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();
  });

  test('inverse 1:1', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(Author, 1, { populate: ['profile'], strategy });
    await update();
    const author = await em.findOneOrFail(Author, 1, { populate: ['profile'], strategy, refresh: true });
    expect(author.profile!.note).toBeNull();
  });

  test('both sides of m:n', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(Book, 1, { populate: ['tags'], strategy });
    await update();
    const book = await em.findOneOrFail(Book, 1, { populate: ['tags'], strategy, refresh: true });
    expect(book.tags[0].note).toBeNull();

    const em2 = orm.em.fork();
    await em2.nativeUpdate(Book, 1, { subtitle: 'subtitle' });
    await em2.findOneOrFail(Tag, 1, { populate: ['books'], strategy });
    await update();
    const tag = await em2.findOneOrFail(Tag, 1, { populate: ['books'], strategy, refresh: true });
    expect(tag.books[0].subtitle).toBeNull();
  });

  test('both sides of a polymorphic relation', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(Like, 1, { populate: ['target'], strategy });
    const em2 = orm.em.fork();
    await em2.findOneOrFail(Book, 1, { populate: ['likes'], strategy });
    await update();
    const like = await em.findOneOrFail(Like, 1, { populate: ['target'], strategy, refresh: true });
    expect(like.target).toMatchObject({ title: 'Edited', subtitle: null });
    const book = await em2.findOneOrFail(Book, 1, { populate: ['likes'], strategy, refresh: true });
    expect(book.likes[0].mood).toBeNull();
  });

  test('nested relations', async () => {
    const em = orm.em.fork();
    const populate = ['profile', 'books.chapters', 'books.tags'] as const;
    await em.findOneOrFail(Author, 1, { populate, strategy });
    await update();
    const author = await em.findOneOrFail(Author, 1, { populate, strategy, refresh: true });
    expect(author.profile!.note).toBeNull();
    expect(author.books[0].subtitle).toBeNull();
    expect(author.books[0].chapters[0].note).toBeNull();
    expect(author.books[0].tags[0].note).toBeNull();
  });

  test('em.populate()', async () => {
    const em = orm.em.fork();
    const author = await em.findOneOrFail(Author, 1, { populate: ['books.chapters'], strategy });
    await update();
    await em.populate(author, ['books.chapters'], { strategy, refresh: true });
    expect(author.books[0].subtitle).toBeNull();
    expect(author.books[0].chapters[0].note).toBeNull();
  });

  test('collection.init() keeps unflushed changes of the items unless refresh is requested', async () => {
    const em = orm.em.fork();
    const author = await em.findOneOrFail(Author, 1, { populate: ['books.chapters'], strategy });
    author.books[0].title = 'Unflushed';
    author.books[0].chapters[0].note = 'Unflushed';
    await author.books.init({ populate: ['chapters'], strategy });
    expect(author.books[0].title).toBe('Unflushed');
    expect(author.books[0].chapters[0].note).toBe('Unflushed');

    await author.books.init({ populate: ['chapters'], strategy, refresh: true });
    expect(author.books[0].title).toBe('Hello');
    expect(author.books[0].chapters[0].note).toBe('note');
  });
});

test('`populate: *` with refresh reloads a self-referencing tree without cascading', async () => {
  await orm.em.fork().insertMany(
    Author,
    [2, 3, 4, 5].map(id => ({ id, name: `a${id}`, bio: 'bio', mentor: id - 1 })),
  );

  const em = orm.em.fork();
  await em.findOneOrFail(Author, 1, { populate: ['*'] });
  await update();
  await orm.em.fork().nativeUpdate(Author, [2, 3, 4, 5], { bio: null });

  const mock = mockLogger(orm);
  const author = await em.findOneOrFail(Author, 1, { populate: ['*'], refresh: true });
  // refreshing the nested relations from the child queries too would make this grow exponentially with the depth
  expect(mock.mock.calls.length).toBeLessThan(100);
  expect(author.books[0].chapters[0].note).toBeNull();
  expect(author.books[0].tags[0].note).toBeNull();

  for (let a = author.students[0]; a; a = a.students[0]) {
    expect(a.bio).toBeNull();
  }

  expect(author.students[0].students[0].students[0].students[0].id).toBe(5);
});
