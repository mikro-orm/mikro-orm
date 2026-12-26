import { defineEntity, LoadStrategy, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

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
    editor: () => p.manyToOne(User).ref().nullable(),
    books: () => p.oneToMany(Book).mappedBy('author'),
    profile: () => p.oneToOne(Profile).mappedBy('author').ref().nullable(),
  },
});

const Profile = defineEntity({
  name: 'Profile',
  properties: {
    id: p.integer().primary(),
    website: p.string().nullable(),
    author: () => p.oneToOne(Author).owner().ref(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    subtitle: p.string().nullable(),
    author: () => p.manyToOne(Author).ref(),
  },
});

const Category = defineEntity({
  name: 'Category',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    parent: () => p.manyToOne(Category).ref().nullable(),
    children: () => p.oneToMany(Category).mappedBy('parent'),
  },
});

describe.each([LoadStrategy.JOINED, LoadStrategy.SELECT_IN])('GH #8982 (%s)', strategy => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      dbName: ':memory:',
      entities: [User, Author, Profile, Book, Category],
      loadStrategy: strategy,
    });
    await orm.schema.create();
  });

  afterAll(() => orm.close(true));

  async function seed() {
    const em = orm.em.fork();
    const editor = em.create(User, { name: 'Editor' });
    const author = em.create(Author, { name: 'Initial', bio: 'Original bio', editor });
    const profile = em.create(Profile, { website: 'example.com', author });
    const book = em.create(Book, { title: 'Hello', subtitle: 'Initial subtitle', author });
    await em.flush();

    return { authorId: author.id, profileId: profile.id, bookId: book.id };
  }

  test('refresh populated m:1 relation', async () => {
    const { authorId, bookId } = await seed();
    const em = orm.em.fork();
    await em.findOneOrFail(Book, bookId, { populate: ['author'] });
    await em.nativeUpdate(Author, authorId, { name: 'Renamed', bio: null, editor: null });

    const book = await em.findOneOrFail(Book, bookId, { populate: ['author'], refresh: true });
    expect(book.author.$.name).toBe('Renamed');
    expect(book.author.$.bio).toBeNull();
    expect(book.author.$.editor).toBeNull();
  });

  test('refresh populated 1:m collection', async () => {
    const { authorId, bookId } = await seed();
    const em = orm.em.fork();
    await em.findOneOrFail(Author, authorId, { populate: ['books'] });
    await em.nativeUpdate(Book, bookId, { title: 'Edited', subtitle: null });

    const author = await em.findOneOrFail(Author, authorId, { populate: ['books'], refresh: true });
    expect(author.books.getItems().map(b => [b.title, b.subtitle])).toEqual([['Edited', null]]);
  });

  test('refresh populated inverse 1:1 relation', async () => {
    const { authorId, profileId } = await seed();
    const em = orm.em.fork();
    await em.findOneOrFail(Author, authorId, { populate: ['profile'] });
    await em.nativeUpdate(Profile, profileId, { website: null });

    const author = await em.findOneOrFail(Author, authorId, { populate: ['profile'], refresh: true });
    expect(author.profile!.$.website).toBeNull();
  });

  test('refresh self-referencing relations with populate all', async () => {
    const em = orm.em.fork();
    const root = em.create(Category, { name: 'root' });
    const child = em.create(Category, { name: 'child', parent: root });
    em.create(Category, { name: 'leaf', parent: child });
    await em.flush();
    em.clear();

    await em.find(Category, {}, { populate: ['*'] });
    await em.nativeUpdate(Category, child.id, { name: 'renamed' });

    const categories = await em.find(Category, {}, { populate: ['*'], refresh: true, orderBy: { id: 'asc' } });
    expect(categories.map(c => c.name)).toEqual(['root', 'renamed', 'leaf']);
  });
});
