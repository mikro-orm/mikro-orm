import { Collection, MikroORM, raw, Ref, ref } from '@mikro-orm/sqlite';
import { EntityManager as CoreEntityManager } from '@mikro-orm/core';
import {
  Embeddable,
  Embedded,
  Entity,
  Filter,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Filter({ name: 'active', cond: { active: true }, default: true })
@Entity()
class Author {
  @PrimaryKey()
  id!: number;

  @Property()
  name: string;

  @Property()
  active: boolean;

  @OneToMany(() => Book, book => book.author)
  books = new Collection<Book>(this);

  constructor({ id, name, active = true }: { id?: number; name: string; active?: boolean }) {
    if (id) {
      this.id = id;
    }
    this.name = name;
    this.active = active;
  }
}

@Filter({ name: 'published', cond: { published: true }, default: true })
@Entity()
class Book {
  @PrimaryKey()
  id!: number;

  @Property()
  title: string;

  @Property()
  published: boolean;

  @ManyToOne(() => Author, { ref: true })
  author: Ref<Author>;

  @ManyToOne(() => Publisher, { ref: true, nullable: true })
  publisher!: Ref<Publisher> | null;

  constructor({
    id,
    title,
    author,
    published = true,
  }: {
    id?: number;
    title: string;
    author: Author | Ref<Author>;
    published?: boolean;
  }) {
    if (id) {
      this.id = id;
    }
    this.title = title;
    this.published = published;
    this.author = ref(author);
  }
}

@Entity()
class TenantAuthor {
  @PrimaryKey()
  tenant!: number;

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @OneToMany(() => TenantBook, book => book.author)
  books = new Collection<TenantBook>(this);
}

@Entity()
class TenantBook {
  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @ManyToOne(() => TenantAuthor)
  author!: TenantAuthor;
}

@Entity()
class Publisher {
  @PrimaryKey()
  id!: number;

  @Property()
  name: string;

  @OneToMany(() => Book, book => book.publisher)
  books = new Collection<Book, Publisher>(this);

  constructor({ id, name = 'asd' }: { id?: number; name?: string }) {
    if (id) {
      this.id = id;
    }
    this.name = name;
  }
}

@Embeddable()
class Geo {
  @Property()
  zone!: string;
}

@Embeddable()
class Address {
  @Property()
  city!: string;

  @Embedded(() => Geo)
  geo!: Geo;

  @Embedded(() => Geo, { object: true })
  meta!: Geo;

  @Property({ persist: false })
  label?: string;
}

@Entity()
class Shop {
  @PrimaryKey()
  id!: number;

  @Property()
  type!: string;

  @Embedded(() => Address)
  address!: Address;
}

@Embeddable()
class Credit {
  @Property()
  role!: string;

  @ManyToOne(() => TenantAuthor)
  author!: TenantAuthor;
}

@Entity()
class Article {
  @PrimaryKey()
  id!: number;

  @Embedded(() => Credit)
  credit!: Credit;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [Author, Book, Publisher, TenantAuthor, TenantBook, Shop, Article],
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const authors = [
    new Author({ id: 1, name: 'a' }),
    new Author({ id: 2, name: 'b' }),
    new Author({ id: 3, name: 'c' }),
  ];
  em.persist(authors);

  const publishers = [new Publisher({ id: 1, name: 'AAA' }), new Publisher({ id: 2, name: 'BBB' })];
  em.persist(publishers);

  const books = [
    new Book({ id: 1, title: 'One', author: authors[0] }),
    new Book({ id: 2, title: 'Two', author: authors[0] }),
    new Book({ id: 3, title: 'Three', author: authors[1] }),
    new Book({ id: 4, title: 'Four', author: authors[2] }),
    new Book({ id: 5, title: 'Five', author: authors[2] }),
    new Book({ id: 6, title: 'Six', author: authors[2] }),
    new Book({ id: 7, title: 'Draft', author: authors[2], published: false }),
  ];
  books[0].publisher = ref(publishers[0]);
  books[1].publisher = ref(publishers[1]);
  books[2].publisher = ref(publishers[1]);
  books[3].publisher = ref(publishers[1]);
  books[4].publisher = ref(publishers[1]);
  books[5].publisher = ref(publishers[1]);
  em.persist(books);

  const tenantAuthors = [
    em.create(TenantAuthor, { tenant: 1, id: 1, name: 't1' }),
    em.create(TenantAuthor, { tenant: 1, id: 2, name: 't2' }),
    em.create(TenantAuthor, { tenant: 2, id: 3, name: 't3' }),
  ];
  em.create(TenantBook, { id: 1, title: 'tb1', author: tenantAuthors[0] });
  em.create(TenantBook, { id: 2, title: 'tb2', author: tenantAuthors[0] });
  em.create(TenantBook, { id: 3, title: 'tb3', author: tenantAuthors[1] });
  em.create(TenantBook, { id: 4, title: 'tb4', author: tenantAuthors[2] });

  const meta = { zone: 'X' };
  em.create(Shop, { id: 1, type: 'a', address: { city: 'Prague', geo: { zone: 'A' }, meta } });
  em.create(Shop, { id: 2, type: 'a', address: { city: 'Prague', geo: { zone: 'A' }, meta } });
  em.create(Shop, { id: 3, type: 'a', address: { city: 'Prague', geo: { zone: 'B' }, meta } });
  em.create(Shop, { id: 4, type: 'b', address: { city: 'Brno', geo: { zone: 'A' }, meta } });

  em.create(Article, { id: 1, credit: { role: 'editor', author: tenantAuthors[0] } });
  em.create(Article, { id: 2, credit: { role: 'editor', author: tenantAuthors[0] } });
  em.create(Article, { id: 3, credit: { role: 'editor', author: tenantAuthors[1] } });

  await em.flush();
});

afterAll(async () => orm.close(true));

test('em.countBy (single field)', async () => {
  const em = orm.em.fork();
  const counts = await em.countBy(Book, 'author');
  // author 1 has 2 published books, author 2 has 1, author 3 has 3 (draft filtered out)
  expect(counts).toEqual({ '1': 2, '2': 1, '3': 3 });
});

test('em.countBy (composite groupBy with ~~~ separator)', async () => {
  const em = orm.em.fork();
  const counts = await em.countBy(Book, ['author', 'publisher']);
  expect(counts['1~~~1']).toBe(1);
  expect(counts['1~~~2']).toBe(1);
  expect(counts['2~~~2']).toBe(1);
  expect(counts['3~~~2']).toBe(3);
});

test('em.countBy (composite FK relation groupBy)', async () => {
  const em = orm.em.fork();
  const counts = await em.countBy(TenantBook, 'author');
  expect(counts).toEqual({ '1~~~1': 2, '1~~~2': 1, '2~~~3': 1 });
});

test('em.countBy (inline embeddable groupBy)', async () => {
  const em = orm.em.fork();
  expect(await em.countBy(Shop, 'address')).toEqual({
    'Prague~~~A~~~{"zone":"X"}': 2,
    'Prague~~~B~~~{"zone":"X"}': 1,
    'Brno~~~A~~~{"zone":"X"}': 1,
  });
  expect(await em.countBy(Shop, ['address', 'type'])).toEqual({
    'Prague~~~A~~~{"zone":"X"}~~~a': 2,
    'Prague~~~B~~~{"zone":"X"}~~~a': 1,
    'Brno~~~A~~~{"zone":"X"}~~~b': 1,
  });
});

test('em.countBy (composite FK inside inline embeddable groupBy)', async () => {
  const em = orm.em.fork();
  expect(await em.countBy(Article, 'credit')).toEqual({ 'editor~~~1~~~1': 2, 'editor~~~1~~~2': 1 });
});

test('em.countBy with where filter', async () => {
  const em = orm.em.fork();
  const counts = await em.countBy(Book, 'author', { where: { title: ['One', 'Six'] } as any });
  expect(counts).toEqual({ '1': 1, '3': 1 });
});

test('em.countBy with empty result', async () => {
  const em = orm.em.fork();
  const counts = await em.countBy(Book, 'author', { where: { title: 'nonexistent' } as any });
  expect(counts).toEqual({});
});

test('em.countBy with entity filter disabled', async () => {
  const em = orm.em.fork();
  // With filter disabled, the unpublished draft should be included
  const counts = await em.countBy(Book, 'author', { filters: false });
  // author 3 now has 4 books (3 published + 1 draft)
  expect(counts).toEqual({ '1': 2, '2': 1, '3': 4 });
});

test('em.countBy with nullable groupBy column', async () => {
  const em = orm.em.fork();
  // Book 7 (Draft) has null publisher, but default filter excludes it
  // With filters disabled, null publisher appears as key "null"
  const counts = await em.countBy(Book, 'publisher', { filters: false });
  expect(counts['1']).toBe(1);
  expect(counts['2']).toBe(5);
  expect(counts['null']).toBe(1);
});

test('repo.countBy', async () => {
  const em = orm.em.fork();
  const repo = em.getRepository(Book);
  const counts = await repo.countBy('author');
  expect(counts).toEqual({ '1': 2, '2': 1, '3': 3 });
});

test('em.countBy with having filters groups', async () => {
  const em = orm.em.fork();
  // keep only authors with 2+ published books (author 1 has 2, author 3 has 3)
  const counts = await em.countBy(Book, 'author', {
    having: { [raw('count(*)')]: { $gte: 2 } } as any,
  });
  expect(counts).toEqual({ '1': 2, '3': 3 });
});

test('em.countBy accepts schema option', async () => {
  const em = orm.em.fork();
  // SQLite ignores schema, but the option path must be exercised without breaking the query
  const counts = await em.countBy(Book, 'author', { schema: 'main' });
  expect(counts).toEqual({ '1': 2, '2': 1, '3': 3 });
});

test('base EntityManager.countBy throws for unsupported drivers', async () => {
  const em = orm.em.fork();
  // force-invoke the base implementation to cover the "not supported" fallback
  const base = (CoreEntityManager.prototype as any).countBy as (...args: any[]) => Promise<unknown>;
  await expect(base.call(em, Book, 'author')).rejects.toThrow('countBy() is not supported by the current driver');
});

test('em.countBy falls back to the raw column name when grouping by a non-property key', async () => {
  const em = orm.em.fork();
  // `author_id` is the resolved column name, not an entity property — `meta.properties['author_id']` is undefined,
  // so the implementation falls back to using the raw column name as both the SELECT/GROUP BY target and the result key.
  const counts = await em.countBy(Book, 'author_id' as any);
  expect(counts).toEqual({ '1': 2, '2': 1, '3': 3 });
});

test('loadCount via dataloader (composite owner PK)', async () => {
  const em = orm.em.fork();
  const authors = await em.find(TenantAuthor, {}, { orderBy: { tenant: 'asc', id: 'asc' } });
  const counts = await Promise.all(authors.map(author => author.books.loadCount({ dataloader: true })));
  expect(counts).toEqual([2, 1, 1]);
});
