import { Collection, MikroORM, defineEntity, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

// minifiers can mangle several classes to the same name, including ones with special meaning in a regexp
describe.each([undefined, '$'])('entity name different from class name (mangled to %s)', mangledName => {
  const rename = (cls: Function) => mangledName && Object.defineProperty(cls, 'name', { value: mangledName });

  const AuthorSchema = defineEntity({
    name: 'author',
    properties: {
      id: p.integer().primary(),
      name: p.string(),
      books: () => p.oneToMany(Book).mappedBy('author'),
    },
  });

  class Author extends AuthorSchema.class {}
  rename(Author);
  AuthorSchema.setClass(Author);

  const BookSchema = defineEntity({
    name: 'book',
    filters: { visible: { name: 'visible', cond: { hidden: false }, default: true } },
    properties: {
      id: p.integer().primary(),
      title: p.string(),
      hidden: p.boolean(),
      author: () => p.manyToOne(Author),
      tags: () => p.manyToMany(Tag),
    },
  });

  class Book extends BookSchema.class {}
  rename(Book);
  BookSchema.setClass(Book);

  const TagSchema = defineEntity({
    name: 'tag',
    properties: {
      id: p.integer().primary(),
      name: p.string(),
    },
  });

  class Tag extends TagSchema.class {}
  rename(Tag);
  TagSchema.setClass(Tag);

  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({ entities: [Author, Book, Tag], dbName: ':memory:', loadStrategy: 'joined' });
    await orm.schema.create();

    const em = orm.em.fork();
    const author = em.create(Author, { id: 1, name: 'a1' });
    const [t1, t2] = [em.create(Tag, { id: 1, name: 't1' }), em.create(Tag, { id: 2, name: 't2' })];
    em.create(Book, { id: 1, title: 'b1', hidden: false, author, tags: [t1, t2] });
    em.create(Book, { id: 2, title: 'b2', hidden: false, author, tags: [t1] });
    em.create(Book, { id: 3, title: 'b3', hidden: true, author, tags: [t1] });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test('filters are applied to the populated join', async () => {
    const mock = mockLogger(orm);
    const [author] = await orm.em.fork().find(Author, {}, { populate: ['books'] });

    expect(author.books.getIdentifiers()).toEqual([1, 2]);
    expect(mock.mock.calls).toHaveLength(1);
    expect(mock.mock.calls[0][0].match(/join `book`/g)).toHaveLength(1);
  });

  test('ordering by a populated relation reuses its join', async () => {
    const mock = mockLogger(orm);
    const [author] = await orm.em
      .fork()
      .find(Author, {}, { populate: ['books.tags'], orderBy: { books: { title: 'desc', tags: { name: 'desc' } } } });

    expect(author.books.getIdentifiers()).toEqual([2, 1]);
    expect(author.books[1].tags.getIdentifiers()).toEqual([2, 1]);
    expect(mock.mock.calls[0][0].match(/join `book`/g)).toHaveLength(1);
    expect(mock.mock.calls[0][0].match(/join `tag`/g)).toHaveLength(1);
  });

  test('populateWhere restricts the populated join', async () => {
    const mock = mockLogger(orm);
    const [author] = await orm.em
      .fork()
      .find(Author, {}, { populate: ['books'], populateWhere: { books: { title: 'b1' } } });

    expect(author.books.getIdentifiers()).toEqual([1]);
    expect(mock.mock.calls[0][0].match(/join `book`/g)).toHaveLength(1);
  });

  test.each([
    ['class', Author],
    ['schema', AuthorSchema],
  ])('where condition does not restrict the selected join when paginating (%s reference)', async (_, entity) => {
    const [author] = await orm.em
      .fork()
      .createQueryBuilder(entity as typeof Author, 'a')
      .select('*')
      .leftJoinAndSelect('a.books', 'b')
      .where({ 'b.title': 'b1' })
      .orderBy({ 'b.title': 'asc' })
      .limit(1)
      .getResult();

    expect(author.books.getIdentifiers()).toEqual([1, 2, 3]);
  });

  test('relations can be joined when selecting from a CTE', async () => {
    const em = orm.em.fork();
    const [author] = await em
      .createQueryBuilder(Author)
      .with('cte', em.createQueryBuilder(Author, 'x').select('*'))
      .select('*')
      .from('cte', 'a')
      .leftJoinAndSelect('a.books', 'b')
      .getResult();

    expect(author.books.getIdentifiers()).toEqual([1, 2, 3]);
  });

  test.each([
    ['class', Author],
    ['schema', AuthorSchema],
  ])('collection operators (%s reference)', async (_, entity) => {
    const authors = await orm.em.fork().find(entity as typeof Author, { books: { $some: { title: 'b1' } } });

    expect(authors).toHaveLength(1);
  });
});

test('paginating a selected join with entity name inferred from a mangled class name', async () => {
  class $ {
    id!: number;
    items = new Collection<Item>(this);
  }

  class Item {
    id!: number;
    parent!: $;
  }

  const ParentSchema = defineEntity({
    class: $,
    tableName: 'parent',
    properties: {
      id: p.integer().primary(),
      items: () => p.oneToMany(Item).mappedBy('parent'),
    },
  });
  const ItemSchema = defineEntity({
    class: Item,
    properties: {
      id: p.integer().primary(),
      parent: () => p.manyToOne($),
    },
  });

  const orm = await MikroORM.init({ entities: [ParentSchema, ItemSchema], dbName: ':memory:' });
  await orm.schema.create();
  await orm.em.fork().insert($, { id: 1 });
  await orm.em.fork().insertMany(Item, [
    { id: 1, parent: 1 },
    { id: 2, parent: 1 },
  ]);

  const [parent] = await orm.em
    .fork()
    .createQueryBuilder($, 'p')
    .select('*')
    .leftJoinAndSelect('p.items', 'i')
    .where({ 'i.id': 1 })
    .orderBy({ 'i.id': 'asc' })
    .limit(1)
    .getResult();

  expect(parent.items.getIdentifiers()).toEqual([1, 2]);
  await orm.close(true);
});
