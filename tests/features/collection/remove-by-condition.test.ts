import { Collection, MikroORM } from '@mikro-orm/sqlite';
import {
  Entity,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Entity()
class Author {
  @PrimaryKey()
  id!: number;

  @OneToMany(() => Book, b => b.author)
  books = new Collection<Book>(this);

  @OneToMany(() => Note, n => n.author, { orphanRemoval: true })
  notes = new Collection<Note>(this);
}

@Entity()
class Book {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Author, { nullable: true })
  author?: Author;

  @ManyToMany(() => Tag)
  tags = new Collection<Tag>(this);
}

@Entity()
class Note {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Author)
  author!: Author;
}

@Entity()
class Tag {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Author, Book, Note, Tag],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const author = orm.em.create(Author, { id: 1 });
  const ids = [1, 2, 3, 4, 5, 6];
  const tags = ids.map(id => orm.em.create(Tag, { id, name: `t${id}` }));
  ids.forEach(id => orm.em.create(Note, { id, author }));
  ids.forEach(id => orm.em.create(Book, { id, author, tags: id === 1 ? tags : [] }));
  await orm.em.flush();
  orm.em.clear();
});

afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  await orm.close(true);
});

function expectItems(coll: Collection<any>, ids: number[]) {
  const items = coll.getItems();
  expect(items.map(item => item.id)).toEqual(ids);
  expect(coll).toHaveLength(ids.length);
  expect(coll.count()).toBe(ids.length);
  expect(Object.keys(coll).filter(key => /^\d+$/.test(key))).toEqual(ids.map((_, i) => String(i)));
  items.forEach((item, i) => expect(coll[i]).toBe(item));
}

test('array indexes are reassigned once for all matching M:N items', async () => {
  const book = await orm.em.findOneOrFail(Book, 1, { populate: ['tags'] });
  const reindex = vi.spyOn(Collection.prototype, 'reindex');

  expect(book.tags.remove(tag => tag.id % 2 === 0)).toBe(3);
  expect(reindex).toHaveBeenCalledTimes(1);
  expectItems(book.tags, [1, 3, 5]);

  await orm.em.flush();
  const reloaded = await orm.em.fork().findOneOrFail(Book, 1, { populate: ['tags'] });
  expectItems(reloaded.tags, [1, 3, 5]);
  expect(await orm.em.fork().count(Tag)).toBe(6);
});

test('the condition sees the items removed so far', async () => {
  const book = await orm.em.findOneOrFail(Book, 1, { populate: ['tags'] });

  expect(book.tags.remove(() => book.tags.count() > 2)).toBe(4);
  expectItems(book.tags, [5, 6]);
});

test('items removed before the condition throws stay removed', async () => {
  const book = await orm.em.findOneOrFail(Book, 1, { populate: ['tags'] });
  const condition = (tag: Tag) => {
    if (tag.id === 3) {
      throw new Error('failed');
    }

    return true;
  };

  expect(() => book.tags.remove(condition)).toThrow('failed');
  expectItems(book.tags, [3, 4, 5, 6]);
});

test('matching 1:M items are unlinked, or deleted with orphan removal', async () => {
  const author = await orm.em.findOneOrFail(Author, 1, { populate: ['books', 'notes'] });
  const books = author.books.getItems();

  expect(author.books.remove(book => book.id > 4)).toBe(2);
  expect(author.notes.remove(note => note.id > 1)).toBe(5);
  expectItems(author.books, [1, 2, 3, 4]);
  expectItems(author.notes, [1]);
  expect(books.map(book => !!book.author)).toEqual([true, true, true, true, false, false]);

  await orm.em.flush();
  expect(await orm.em.fork().count(Book)).toBe(6);
  expect(await orm.em.fork().count(Book, { author: null })).toBe(2);
  expect(await orm.em.fork().count(Note)).toBe(1);
});

test('nothing changes when no item matches', async () => {
  const book = await orm.em.findOneOrFail(Book, 1, { populate: ['tags'] });

  expect(book.tags.remove(() => false)).toBe(0);
  expect(book.tags.isDirty()).toBe(false);
  expectItems(book.tags, [1, 2, 3, 4, 5, 6]);
});
