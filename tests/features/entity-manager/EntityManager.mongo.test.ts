import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import {
  Collection,
  Configuration,
  EntityManager,
  EntitySchema,
  FlushMode,
  IdentityMap,
  MikroORM,
  MongoConnection,
  MongoDriver,
  MongoPlatform,
  ObjectId,
  QueryOrder,
  ref,
  Reference,
  UniqueConstraintViolationException,
  ValidationError,
  wrap,
} from '@mikro-orm/mongodb';

import { Author, Book, BookTag, Publisher, PublisherType, Test } from '../../entities/index.js';
import { AuthorRepository } from '../../repositories/AuthorRepository.js';
import { initORMMongo, mockLogger } from '../../bootstrap.js';
import FooBar from '../../entities/FooBar.js';
import { FooBaz } from '../../entities/FooBaz.js';

describe('EntityManagerMongo', () => {
  let orm: MikroORM;

  beforeAll(async () => (orm = await initORMMongo()));
  beforeEach(async () => orm.schema.clear());

  afterAll(async () => {
    await orm.close();
  });

  test('should load entities', async () => {
    expect(orm.em).toBeInstanceOf(EntityManager);
    expect(orm.driver.getORMClass()).toBe(MikroORM);

    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);

    const bible2 = new Book('Bible of wall life', god);
    orm.em.persist(bible2);

    await orm.em.persist(bible).flush();

    const author = new Author('Jon Snow', 'snow@wall.st');
    author.born = '2000-01-01';
    author.favouriteBook = bible;

    const publisher = new Publisher('7K publisher', PublisherType.GLOBAL);
    const publisherRef = Reference.create(publisher);

    const book1 = new Book('My Life on The Wall, part 1', author);
    book1.publisher = publisherRef;
    const book2 = new Book('My Life on The Wall, part 2', author);
    book2.publisher = publisherRef;
    const book3 = new Book('My Life on The Wall, part 3', author);
    book3.publisher = publisherRef;

    await orm.em.persist([book1, book2, book3]).flush();
    orm.em.clear();

    const publisher7k = (await orm.em.getRepository(Publisher).findOne({ name: '7K publisher' }))!;
    expect(publisher7k).not.toBeNull();
    expect(publisher7k.tests).toBeInstanceOf(Collection);
    expect(publisher7k.tests.isInitialized()).toBe(true);
    expect(publisher7k.tests.isInitialized(true)).toBe(true); // tests are eager loaded
    orm.em.clear();

    const authorRepository = orm.em.getRepository(Author);
    const booksRepository = orm.em.getRepository(Book);
    const books = await booksRepository.findAll({ populate: ['author'] });
    expect(wrap(books[0].author).isInitialized()).toBe(true);
    expect(await authorRepository.findOne({ favouriteBook: bible._id })).not.toBe(null);
    orm.em.clear();

    const noBooks = await booksRepository.find({ title: 'not existing' }, { populate: ['author'] });
    expect(noBooks.length).toBe(0);
    orm.em.clear();

    const jon = (await authorRepository.findOne({ name: 'Jon Snow' }, { populate: ['books', 'favouriteBook'] }))!;
    const authors = await authorRepository.findAll({ populate: ['books', 'favouriteBook'] });
    expect(await authorRepository.findOne({ email: 'not existing' })).toBeNull();

    // full text search test
    const fullTextBooks2 = await booksRepository.find({ author: god.id, $fulltext: 'life wall' });
    expect(fullTextBooks2.length).toBe(1);

    const fullTextBooks = await booksRepository.find({ $fulltext: 'life wall' });
    expect(fullTextBooks.length).toBe(4);

    await expect(booksRepository.find({ title: { $fulltext: 'life wall' } })).rejects.toThrow(
      'Full text search is only supported on the top level of the query object.',
    );
    await expect(booksRepository.find({ author: { name: { $fulltext: 'god' } } })).rejects.toThrow(
      'Full text search is only supported on the top level of the query object.',
    );

    // count test
    const count = await authorRepository.count();
    expect(count).toBe(authors.length);

    // identity map test
    authors.shift(); // shift the god away, as that entity is detached from IM
    expect(jon).toBe(authors[0]);
    expect(jon).toBe(await authorRepository.findOne(jon.id));
    expect(jon).toBe(await authorRepository.findOne(jon._id));

    // serialization test
    const o = jon.toJSON(false);
    expect(o).toMatchObject({
      id: jon.id,
      createdAt: jon.createdAt,
      updatedAt: jon.updatedAt,
      books: [
        { author: jon.id, publisher: publisher.id, title: 'My Life on The Wall, part 1' },
        { author: jon.id, publisher: publisher.id, title: 'My Life on The Wall, part 2' },
        { author: jon.id, publisher: publisher.id, title: 'My Life on The Wall, part 3' },
      ],
      favouriteBook: { author: god.id, title: 'Bible' },
      born: '2000-01-01',
      name: 'Jon Snow',
      foo: 'bar',
    });
    expect(jon.toJSON(false)).toEqual(o);
    expect(jon.books.getIdentifiers('_id')).toBeInstanceOf(Array);
    expect(jon.books.getIdentifiers('_id')[0]).toBeInstanceOf(ObjectId);
    expect(jon.books.getIdentifiers()).toBeInstanceOf(Array);
    expect(typeof jon.books.getIdentifiers('id')[0]).toBe('string');

    for (const author of authors) {
      expect(author.books).toBeInstanceOf(Collection);
      expect(author.books.isInitialized()).toBe(true);

      // iterator test
      for (const book of author.books) {
        expect(book.title).toMatch(/My Life on The Wall, part \d/);
        expect(book.author).toBeInstanceOf(Author);
        expect(wrap(book.author).isInitialized()).toBe(true);
        expect(book.publisher!.isInitialized()).toBe(false);
        expect(typeof book.publisher!.id).toBe('string');
        expect(book.publisher!._id).toBeInstanceOf(ObjectId);
        expect(book.publisher!.unwrap()).toBeInstanceOf(Publisher);
        expect(wrap(book.publisher!.unwrap()).isInitialized()).toBe(false);
      }
    }

    const booksByTitleAsc = await booksRepository.find({ author: jon._id }, { orderBy: { title: QueryOrder.ASC } });
    expect(booksByTitleAsc[0].title).toBe('My Life on The Wall, part 1');
    expect(booksByTitleAsc[1].title).toBe('My Life on The Wall, part 2');
    expect(booksByTitleAsc[2].title).toBe('My Life on The Wall, part 3');

    const booksByTitleDesc = await booksRepository.find({ author: jon.id }, { orderBy: { title: 'desc' } });
    expect(booksByTitleDesc[0].title).toBe('My Life on The Wall, part 3');
    expect(booksByTitleDesc[1].title).toBe('My Life on The Wall, part 2');
    expect(booksByTitleDesc[2].title).toBe('My Life on The Wall, part 1');

    const twoBooks = await booksRepository.find({ author: jon._id }, { orderBy: { title: 'DESC' }, limit: 2 });
    expect(twoBooks.length).toBe(2);
    expect(twoBooks[0].title).toBe('My Life on The Wall, part 3');
    expect(twoBooks[1].title).toBe('My Life on The Wall, part 2');

    const lastBook = await booksRepository.find(
      { author: jon.id },
      { populate: ['author'], orderBy: { title: -1 }, limit: 2, offset: 2 },
    );
    expect(lastBook.length).toBe(1);
    expect(lastBook[0].title).toBe('My Life on The Wall, part 1');
    expect(lastBook[0].author).toBeInstanceOf(Author);
    expect(wrap(lastBook[0].author).isInitialized()).toBe(true);

    const lastBook2 = await booksRepository.find(
      { author: jon.id },
      {
        populate: ['author'],
        orderBy: { title: QueryOrder.DESC },
        limit: 2,
        offset: 2,
      },
    );
    expect(lastBook2.length).toBe(1);
    expect(lastBook[0]).toBe(lastBook2[0]);

    const lastBook3 = await orm.em.find(
      Book,
      { author: jon.id },
      {
        populate: ['author'],
        orderBy: { title: QueryOrder.DESC },
        limit: 2,
        offset: 2,
      },
    );
    expect(lastBook3.length).toBe(1);
    expect(lastBook[0]).toBe(lastBook3[0]);

    await orm.em.remove(lastBook[0]).flush();
  });

  test('should provide custom repository', async () => {
    const repo = orm.em.getRepository(Author);
    expect(repo).toBeInstanceOf(AuthorRepository);
    expect(repo.magic).toBeInstanceOf(Function);
    expect(repo.magic('test')).toBe('111 test 222');
  });

  test('eager loading', async () => {
    const bar = FooBar.create('fb');
    bar.baz = FooBaz.create('fz');
    bar.baz.book = ref(new Book('FooBar vs FooBaz'));
    bar.baz.book.unwrap().author = new Author('a', 'b');
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(FooBar);
    const a = await repo.findOne(bar.id, { populate: ['baz.bar'] });
    expect(wrap(a!.baz!).isInitialized()).toBe(true);
    expect(wrap(a!.baz!.book!).isInitialized()).toBe(true);

    // `baz.book` is not part of the loaded hint, but inferred via `EagerProps` symbol
    expect(a!.baz!.book!.$.title).toBe('FooBar vs FooBaz');
  });

  test('property serializer', async () => {
    const bar = FooBar.create('fb');
    bar.baz = FooBaz.create('fz');
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(FooBar, bar.id, { populate: ['baz'] });
    expect(wrap(a).toJSON()).toMatchObject({
      name: 'fb',
      fooBaz: 'FooBaz id: ' + bar.baz.id,
    });
    expect(wrap(a).toJSON().baz).toBeUndefined();
  });

  test(`persisting 1:1 from owning side with cycle`, async () => {
    const bar = FooBar.create('fb');
    const baz = FooBaz.create('fz');
    bar.baz = baz;
    baz.bar = ref(bar);
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(FooBar, bar.id);
    const b = await orm.em.findOneOrFail(FooBaz, baz.id);
    expect(a.baz).toBe(b);
    expect(a.name).toBe('fb');
    expect(b.bar.$).toBe(a);
    expect(b.name).toBe('fz');
  });

  test(`persisting 1:1 from inverse side with cycle`, async () => {
    const bar = FooBar.create('fb');
    const baz = FooBaz.create('fz');
    bar.baz = baz;
    baz.bar = ref(bar);
    await orm.em.persist(baz).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(FooBar, bar.id);
    const b = await orm.em.findOneOrFail(FooBaz, baz.id);
    expect(a.baz).toBe(b);
    expect(a.name).toBe('fb');
    expect(b.bar.$).toBe(a);
    expect(b.name).toBe('fz');
  });

  test(`persisting 1:1 created via assign from owner (gh #210)`, async () => {
    const bar = wrap(new FooBar()).assign(
      {
        name: 'fb',
        baz: { name: 'fz' },
      },
      { em: orm.em },
    );
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(FooBar, bar.id);
    const b = await orm.em.findOneOrFail(FooBaz, bar.baz!.id);
    expect(a.baz).toBe(b);
    expect(a.name).toBe('fb');
    expect(b.bar.$).toBe(a);
    expect(b.name).toBe('fz');
  });

  test('unsetting 1:1 relation (GH #3233)', async () => {
    const bars = [FooBar.create('fb1'), FooBar.create('fb2'), FooBar.create('fb3'), FooBar.create('fb4')];
    bars[0].fooBar = bars[3];
    await orm.em.persist(bars).flush();
    bars[1].fooBar = bars[0].fooBar;
    bars[0].fooBar = undefined;
    await orm.em.flush();

    bars[2].fooBar = bars[1].fooBar;
    bars[1].fooBar = undefined;
    await orm.em.flush();
  });

  test(`entity.init() and collection.init() works only for managed entities`, async () => {
    const author = new Author('a', 'b');
    await expect(wrap(author).init()).rejects.toThrow(
      'Entity Author is not managed. An entity is managed if its fetched from the database or registered as new through EntityManager.persist()',
    );
    await expect(author.books.init()).rejects.toThrow(
      'Entity Author is not managed. An entity is managed if its fetched from the database or registered as new through EntityManager.persist()',
    );
  });

  test(`persisting 1:1 created via assign from inverse (gh #210)`, async () => {
    expect(() =>
      wrap(new FooBaz()).assign({
        name: 'fz',
        bar: { name: 'fb' },
      }),
    ).toThrow(
      'To use assign() on not managed entities, explicitly provide EM instance: wrap(entity).assign(data, { em: orm.em })',
    );

    const baz = wrap(new FooBaz()).assign(
      {
        name: 'fz',
        bar: { name: 'fb' },
      },
      { em: orm.em },
    );
    await orm.em.persist(baz).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(FooBar, baz.bar.id);
    const b = await orm.em.findOneOrFail(FooBaz, baz.id);
    expect(a.baz).toBe(b);
    expect(a.name).toBe('fb');
    expect(b.bar.$).toBe(a);
    expect(b.name).toBe('fz');
  });

  test('findOne should work with options parameter', async () => {
    const repo = orm.em.getRepository(Author);
    const author = new Author('name 1', 'email1');
    const author2 = new Author('name 2', 'email2');
    await orm.em.persist([author, author2]).flush();
    orm.em.clear();

    const a2 = await repo.findOne(
      { name: /^name/ },
      {
        populate: ['books'],
        orderBy: { name: QueryOrder.DESC },
      },
    );
    expect(a2).not.toBeNull();
    expect(a2!.id).toBe(author2.id);
    expect(a2!.books.isInitialized()).toBe(true);

    const a1 = await repo.findOne(
      { name: /^name/ },
      {
        orderBy: { name: QueryOrder.ASC },
      },
    );
    expect(a1).not.toBeNull();
    expect(a1!.id).toBe(author.id);
    expect(a1!.books.isInitialized()).toBe(false);

    const a3 = await repo.findOne({ name: /^name/ }, { orderBy: { name: QueryOrder.ASC } });
    expect(a3).toBe(a1);
  });

  test('should convert entity to PK when trying to search by entity', async () => {
    const repo = orm.em.getRepository(Author);
    const author = new Author('name', 'email');
    author.favouriteAuthor = author;
    await orm.em.persist(author).flush();
    const a = await repo.findOne(author);
    const authors = await repo.find({ favouriteAuthor: author });
    expect(a).toBe(author);
    expect(authors[0]).toBe(author);
  });

  test('removing not yet persisted entity will not make db call', async () => {
    const author = new Author('name', 'email');
    const author2 = new Author('name2', 'email2');
    const author3 = new Author('name3', 'email3');
    const repo = orm.em.getRepository(Author);
    orm.em.persist(author);
    orm.em.persist(author2);
    await orm.em.remove(author).flush();
    expect([...orm.em.getUnitOfWork().getIdentityMap().keys()]).toEqual([`Author-${author2.id}`]);
    author2.name = 'lol';
    orm.em.persist(author2);
    orm.em.remove(author3);
    await orm.em.flush();
  });

  test('removing persisted entity will remove it from persist stack first', async () => {
    const author = new Author('name', 'email');
    const repo = orm.em.getRepository(Author);
    await orm.em.persist(author).flush();
    expect(orm.em.getUnitOfWork().getById(Author, author.id)).toBeDefined();
    author.name = 'new name';
    orm.em.persist(author);
    orm.em.remove(author);
    expect(orm.em.getUnitOfWork().getById(Author, author.id)).toBeDefined();
    await orm.em.flush();
    expect(orm.em.getUnitOfWork().getById(Author, author.id)).toBeUndefined();
    expect(orm.em.getUnitOfWork().getIdentityMap().keys()).toEqual([]);
    expect(orm.em.getUnitOfWork().getIdentityMap().values()).toEqual([]);
  });

  test('removing entity will remove its FK from relations', async () => {
    const author = new Author('auth', 'email');
    const publisher = new Publisher('pub');
    author.books.add(new Book('b1'));
    author.books[0].publisher = Reference.create(publisher);
    author.books.add(new Book('b2'));
    author.books[1].publisher = Reference.create(publisher);
    author.books.add(new Book('b3'));
    author.books[2].publisher = Reference.create(publisher);
    await orm.em.fork().persist(author).flush();

    const p1 = await orm.em.findOneOrFail(Publisher, publisher, { populate: ['books'] });
    orm.em.remove(p1);
    await orm.em.flush();

    const books = await orm.em.fork().find(Book, {});
    expect(books).toHaveLength(3);
    expect(books.map(b => b.publisher)).toEqual([undefined, undefined, undefined]);
  });

  test('removing persisted entity via PK', async () => {
    const author = new Author('name', 'email');
    const repo = orm.em.getRepository(Author);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const mock = mockLogger(orm);

    await orm.em.nativeDelete(Author, author.id);
    expect(mock.mock.calls[0][0]).toMatch(
      /db\.getCollection\('author'\)\.deleteMany\({ _id: ObjectId\('\w+'\) }, {}\)/,
    );
  });

  test('query options (collation, maxTimeMS, allowDiskUse)', async () => {
    const author = new Author('test collation', 'test-collation@test.com');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const mock = mockLogger(orm);

    await orm.em.find(
      Author,
      {},
      {
        collation: { locale: 'en', strength: 2 },
        maxTimeMS: 5000,
        allowDiskUse: true,
        orderBy: { name: QueryOrder.ASC },
      },
    );

    const findLog = mock.mock.calls[0][0];
    expect(findLog).toMatch(/collation: { locale: 'en', strength: 2 }/);
    expect(findLog).toMatch(/maxTimeMS: 5000/);
    expect(findLog).toMatch(/allowDiskUse: true/);

    mock.mockReset();

    await orm.em.count(
      Author,
      {},
      {
        collation: { locale: 'en', strength: 2 },
      },
    );

    const countLog = mock.mock.calls[0][0];
    expect(countLog).toMatch(/collation: { locale: 'en', strength: 2 }/);
  });

  test('query options (indexHint)', async () => {
    const author = new Author('test hint', 'test-hint@test.com');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const mock = mockLogger(orm);

    // use _id index which always exists
    await orm.em.find(
      Author,
      {},
      {
        indexHint: '_id_',
      },
    );

    const findLog = mock.mock.calls[0][0];
    expect(findLog).toMatch(/hint: '_id_'/);

    mock.mockReset();

    await orm.em.find(
      Author,
      {},
      {
        indexHint: { _id: 1 },
      },
    );

    const findLog2 = mock.mock.calls[0][0];
    expect(findLog2).toMatch(/hint: { _id: 1 }/);
  });

  test('count with indexHint and maxTimeMS', async () => {
    const author = new Author('test count opts', 'test-count-opts@test.com');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const mock = mockLogger(orm);

    await orm.em.count(
      Author,
      {},
      {
        collation: { locale: 'en', strength: 2 },
        indexHint: '_id_',
        maxTimeMS: 5000,
      },
    );

    const countLog = mock.mock.calls[0][0];
    expect(countLog).toMatch(/collation: { locale: 'en', strength: 2 }/);
    expect(countLog).toMatch(/hint: '_id_'/);
    expect(countLog).toMatch(/maxTimeMS: 5000/);
  });

  test('collation option rejects string for MongoDB', async () => {
    await expect(
      orm.em.find(
        Author,
        {},
        {
          collation: 'en_US' as any,
          orderBy: { name: QueryOrder.ASC },
        },
      ),
    ).rejects.toThrow('Collation option for MongoDB must be a CollationOptions object');
  });

  test('em.countBy (single field)', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    const author2 = new Author('Author2', 'a2@test.com');
    const book3 = new Book('Book3', author2);
    await orm.em.persist([god, author2, bible, bible2, book3]).flush();
    orm.em.clear();

    const counts = await orm.em.countBy(Book, 'author');
    expect(counts[String(god._id)]).toBe(2);
    expect(counts[String(author2._id)]).toBe(1);
  });

  test('em.countBy with where filter', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    await orm.em.persist([god, bible, bible2]).flush();
    orm.em.clear();

    const counts = await orm.em.countBy(Book, 'author', { where: { title: 'Bible' } as any });
    expect(counts[String(god._id)]).toBe(1);
  });

  test('em.countBy with empty result', async () => {
    const counts = await orm.em.countBy(Book, 'author', { where: { title: 'nonexistent' } as any });
    expect(counts).toEqual({});
  });

  test('repo.countBy', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    await orm.em.persist([god, bible, bible2]).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(Book);
    const counts = await repo.countBy('author');
    expect(counts[String(god._id)]).toBe(2);
  });

  test('em.countBy (composite groupBy with ~~~ separator)', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const author2 = new Author('Author2', 'a2@test.com');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    const biblea2 = new Book('Bible', author2);
    await orm.em.persist([god, author2, bible, bible2, biblea2]).flush();
    orm.em.clear();

    const counts = await orm.em.countBy(Book, ['author', 'title']);
    expect(counts[`${String(god._id)}~~~Bible`]).toBe(1);
    expect(counts[`${String(god._id)}~~~Bible pt. 2`]).toBe(1);
    expect(counts[`${String(author2._id)}~~~Bible`]).toBe(1);
  });

  test('em.countBy throws when having option is passed for MongoDB', async () => {
    const err = await orm.em.countBy(Book, 'author', { having: { title: 'Bible' } as any }).catch(e => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect(err.message).toBe('The `having` option is not supported for MongoDB in `countBy`.');
  });

  test('em.countBy falls back to the raw field name when grouping by a non-property key', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    await orm.em.persist([god, bible, bible2]).flush();
    orm.em.clear();

    // `nonExistentField` is not an entity property — `meta.properties[...]` is undefined,
    // so the implementation falls back to using the raw field name. Mongo groups by missing fields
    // under `_id: null`, yielding a single bucket for the stored documents.
    const counts = await orm.em.countBy(Book, 'nonExistentField' as any);
    expect(counts.null).toBeGreaterThanOrEqual(2);
  });

  test('should throw when trying to merge entity without id', async () => {
    const author = new Author('test', 'test');
    expect(() => orm.em.merge(author)).toThrow(`You cannot merge entity 'Author' without identifier!`);
  });

  test('fork', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    await orm.em.persist(bible).flush();
    const fork = orm.em.fork();

    expect(fork).not.toBe(orm.em);
    expect(fork.getMetadata()).toBe(orm.em.getMetadata());
    expect(fork.getUnitOfWork().getIdentityMap()).toEqual(new IdentityMap());

    // request context is not started, so we can use UoW and EF getters
    expect(fork.getUnitOfWork().getIdentityMap()).not.toBe(orm.em.getUnitOfWork().getIdentityMap());
    expect(fork.getEntityFactory()).not.toBe(orm.em.getEntityFactory());

    const spy = vi.spyOn(EntityManager.prototype, 'getContext');
    const fork2 = orm.em.fork({ disableContextResolution: true });
    expect(spy).toHaveBeenCalledTimes(2);

    const fork3 = orm.em.fork({ disableContextResolution: false });
    expect(spy).toHaveBeenCalledTimes(5);
  });

  test('findOne with empty where will throw', async () => {
    await expect(orm.em.findOne(Author, {})).rejects.toThrow(
      `You cannot call 'EntityManager.findOne()' with empty 'where' parameter`,
    );
    await expect(orm.em.findOne(Author, undefined!)).rejects.toThrow(
      `You cannot call 'EntityManager.findOne()' with empty 'where' parameter`,
    );
    await expect(orm.em.findOne(Author, null!)).rejects.toThrow(
      `You cannot call 'EntityManager.findOne()' with empty 'where' parameter`,
    );
  });

  test('findOne should initialize entity that is already in IM', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    await orm.em.persist(bible).flush();
    orm.em.clear();

    const ref = orm.em.getReference(Author, god.id);
    expect(wrap(ref).isInitialized()).toBe(false);
    const newGod = await orm.em.findOne(Author, god.id);
    expect(ref).toBe(newGod);
    expect(wrap(ref).isInitialized()).toBe(true);
  });

  test('findOne supports regexps', async () => {
    const author1 = new Author('Author 1', 'a1@example.com');
    const author2 = new Author('Author 2', 'a2@example.com');
    const author3 = new Author('Author 3', 'a3@example.com');
    await orm.em.persist([author1, author2, author3]).flush();
    orm.em.clear();

    const authors = await orm.em.find(Author, { email: /example\.com$/ });
    expect(authors.length).toBe(3);
    expect(authors[0].name).toBe('Author 1');
    expect(authors[1].name).toBe('Author 2');
    expect(authors[2].name).toBe('Author 3');

    const authors2 = await orm.em.find(Author, { email: { $re: 'example.com$' } });
    expect(authors2.length).toBe(3);
    expect(authors2[0].name).toBe('Author 1');
    expect(authors2[1].name).toBe('Author 2');
    expect(authors2[2].name).toBe('Author 3');
  });

  test('stable results of serialization', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    const bible2 = new Book('Bible pt. 2', god);
    const bible3 = new Book('Bible pt. 3', new Author('Lol', 'lol@lol.lol'));
    await orm.em.persist([bible, bible2, bible3]).flush();
    orm.em.clear();

    const newGod = (await orm.em.findOne(Author, god.id))!;
    const books = await orm.em.find(Book, {});
    await wrap(newGod).init();

    for (const book of books) {
      expect(book.toJSON()).toMatchObject({
        author: book.author.id,
      });
    }
  });

  test('stable results of serialization (collection)', async () => {
    const pub = new Publisher('Publisher');
    const publisherRef = Reference.create(pub);
    await orm.em.persist(pub).flush();
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    bible.publisher = publisherRef;
    const bible2 = new Book('Bible pt. 2', god);
    bible2.publisher = publisherRef;
    const bible3 = new Book('Bible pt. 3', new Author('Lol', 'lol@lol.lol'));
    bible3.publisher = publisherRef;
    await orm.em.persist([bible, bible2, bible3]).flush();
    orm.em.clear();

    const newGod = orm.em.getReference(Author, god.id);
    const publisher = (await orm.em.findOne(Publisher, pub.id, { populate: ['books'] }))!;
    await wrap(newGod).init();

    const json = wrap(publisher).toJSON().books;

    for (const book of publisher.books) {
      expect(json.find(b => b.id === book.id)).toMatchObject({
        author: book.author.id,
      });
    }
  });

  test('should return mongo driver', async () => {
    const driver = orm.em.getDriver();
    expect(driver).toBeInstanceOf(MongoDriver);
    expect(driver.getDependencies()).toEqual(['mongodb']);
    expect(orm.config.getNamingStrategy().joinTableName('a', 'b', 'c')).toEqual('a_c');
    expect(await driver.find(BookTag, { name: 'bar' }, { orderBy: {} })).toEqual([]);
    expect(await driver.findOne(BookTag, { name: 'bar' })).toBeNull();
    expect(await driver.findOne(BookTag, { name: 'bar' }, { orderBy: {} })).toBeNull();
    await expect(driver.find(BookTag, { name: 'bar', books: ['123'] })).rejects.toThrow(
      'Unsupported condition on inverse side BookTag.books, query the owning side Book.tags instead.',
    );
    expect(driver.getPlatform().usesPivotTable()).toBe(false);
    expect(driver.getPlatform().usesImplicitTransactions()).toBe(false);
    await expect(driver.loadFromPivotTable({} as any, [])).rejects.toThrow('MongoDriver does not use pivot tables');
    await expect(driver.getConnection().execute('')).rejects.toThrow(
      'MongoConnection does not support generic execute method',
    );
    await expect(driver.getConnection().execute('')).rejects.toThrow(
      'MongoConnection does not support generic execute method',
    );
    expect(driver.getConnection().getCollection(BookTag).collectionName).toBe('book-tag');
    expect(orm.em.getCollection(BookTag).collectionName).toBe('book-tag');
    expect(orm.em.getRepository(BookTag).getCollection().collectionName).toBe('book-tag');

    expect(() => driver.getPlatform().generateCustomOrder('foo', [1, 2, 3])).toThrow();

    const first = await driver.nativeInsert<Publisher>(Publisher, { name: 'test 123', type: PublisherType.GLOBAL });
    await driver.nativeUpdate<Publisher>(Publisher, first.insertId, { name: 'test 456' });
    await driver.nativeUpdateMany<Publisher>(Publisher, [first.insertId], [{ name: 'test 789' }]);
    await driver.nativeDelete(Publisher, first.insertId);

    // multi inserts
    const res = await driver.nativeInsertMany(Publisher, [
      { name: 'test 1', type: 'GLOBAL' as any },
      { name: 'test 2', type: 'LOCAL' as any },
      { name: 'test 3', type: 'GLOBAL' as any },
    ]);

    // mongo returns the persisted objects
    expect(res).toMatchObject({ affectedRows: 3 });
    expect(res.insertId).toBeInstanceOf(ObjectId);
    expect(res.insertedIds![0]).toBeInstanceOf(ObjectId);
    expect(res.insertedIds![1]).toBeInstanceOf(ObjectId);
    expect(res.insertedIds![2]).toBeInstanceOf(ObjectId);
    const res2 = await driver.find(Publisher, {});
    expect(res2).toEqual([
      { _id: res.insertedIds![0], name: 'test 1', type: 'GLOBAL' },
      { _id: res.insertedIds![1], name: 'test 2', type: 'LOCAL' },
      { _id: res.insertedIds![2], name: 'test 3', type: 'GLOBAL' },
    ]);
    await driver.nativeDelete(Publisher, res.rows?.[0]._id);
    const count = await driver.count(Publisher, {});
    expect(count).toBe(2);
  });

  test('ensure indexes', async () => {
    // await orm.em.getDriver().ensureIndexes(); // executed in the init method
    const conn = orm.em.getDriver().getConnection('write');

    const authorInfo = await conn.getCollection(Author).indexInformation({ full: true, session: undefined as any });
    const bookInfo = await conn.getCollection(Book).indexInformation({ full: true, session: undefined as any });
    expect(
      authorInfo.reduce((o: any, i: any) => {
        o[i.name] = i;
        return o;
      }, {} as any),
    ).toMatchObject({
      _id_: { key: { _id: 1 }, name: '_id_' },
      born_1: { key: { born: 1 }, name: 'born_1' },
      custom_idx_1: { key: { email: 1, name: 1 }, name: 'custom_idx_1' },
      age_uniq: {
        key: { age: 1 },
        name: 'age_uniq',
        unique: true,
        partialFilterExpression: { age: { $exists: true } },
      },
      email_1: { key: { email: 1 }, name: 'email_1', unique: true },
    });
    expect(
      bookInfo.reduce((o: any, i: any) => {
        o[i.name] = i;
        return o;
      }, {} as any),
    ).toMatchObject({
      _id_: { key: { _id: 1 }, name: '_id_' },
      publisher_idx: { key: { publisher: 1 }, name: 'publisher_idx' },
      title_text: { key: { _fts: 'text', _ftsx: 1 }, weights: { title: 1 } },
      title_1_author_1: { key: { title: 1, author: 1 }, name: 'title_1_author_1', unique: true },
      point_2dsphere: { key: { point: '2dsphere' }, name: 'point_2dsphere' },
      'point_2dsphere_title_-1': { key: { point: '2dsphere', title: -1 }, name: 'point_2dsphere_title_-1' },
    });
  });

  test('should use user and password as connection options', async () => {
    const config = new Configuration({ driver: MongoDriver, user: 'usr', password: 'pw' } as any, false);
    const connection = new MongoConnection(config);
    expect(connection.mapOptions({}).auth).toEqual({ username: 'usr', password: 'pw' });
  });

  test('using $exists operator', async () => {
    await orm.em.insert(Author, { name: 'n', email: 'e' });
    await orm.em.findOneOrFail(Author, { foo: { $exists: false } });
  });

  test('connection returns correct URL', async () => {
    const conn1 = new MongoConnection(
      new Configuration(
        {
          driver: MongoDriver,
          clientUrl: 'mongodb://example.host.com:34500',
          dbName: 'test-db-name',
          user: 'usr',
          password: 'pw',
        } as any,
        false,
      ),
    );
    const conn2 = new MongoConnection(new Configuration({ driver: MongoDriver } as any, false));
    const clientUrl =
      'mongodb://user:Q#ais@2d-Aa_43:ui!0d.ai6d@mongodb-replicaset-0.cluster.local:27017,mongodb-replicaset-1.cluster.local:27018,...';
    const conn3 = new MongoConnection(new Configuration({ driver: MongoDriver, clientUrl } as any, false));
    const conn4 = new MongoConnection(
      new Configuration({ driver: MongoDriver, clientUrl: 'invalid-url-that-was-not-properly-parsed' } as any, false),
    );
  });

  test('json properties', async () => {
    const god = new Author('God', 'hello@heaven.god');
    god.identities = ['fb-123', 'pw-231', 'tw-321'];
    const bible = new Book('Bible', god);
    bible.metaObject = {
      category: 'god like',
      items: 3,
      valid: true,
      nested: { foo: '123', bar: 321, deep: { baz: 59, qux: false } },
    };
    await orm.em.persist(bible).flush();
    orm.em.clear();

    const g = await orm.em.findOneOrFail(Author, god.id, { populate: ['books'] });
    expect(Array.isArray(g.identities)).toBe(true);
    expect(g.identities).toEqual(['fb-123', 'pw-231', 'tw-321']);
    expect(typeof g.books[0].metaObject).toBe('object');
    expect(g.books[0].metaObject).toEqual({
      category: 'god like',
      items: 3,
      valid: true,
      nested: { foo: '123', bar: 321, deep: { baz: 59, qux: false } },
    });
    orm.em.clear();

    const b1 = await orm.em.findOneOrFail(Book, { metaObject: { category: 'god like' } });
    const b2 = await orm.em.findOneOrFail(Book, { metaObject: { category: 'god like', items: 3 } });
    const b3 = await orm.em.findOneOrFail(Book, { metaObject: { nested: { bar: 321 } } });
    const b4 = await orm.em.findOneOrFail(Book, { metaObject: { nested: { foo: '123', bar: 321 } } });
    const b5 = await orm.em.findOneOrFail(Book, { metaObject: { valid: true, nested: { foo: '123', bar: 321 } } });
    const b6 = await orm.em.findOneOrFail(Book, {
      metaObject: { valid: true, nested: { foo: '123', bar: 321, deep: { baz: 59 } } },
    });
    const b7 = await orm.em.findOneOrFail(Book, {
      metaObject: { valid: true, nested: { foo: '123', bar: 321, deep: { baz: 59, qux: false } } },
    });
    expect(b1).toBe(b2);
    expect(b1).toBe(b3);
    expect(b1).toBe(b4);
    expect(b1).toBe(b5);
    expect(b1).toBe(b6);
    expect(b1).toBe(b7);
  });

  test('findOne by id', async () => {
    const authorRepository = orm.em.getRepository(Author);
    const jon = new Author('Jon Snow', 'snow@wall.st');
    await orm.em.persist(jon).flush();

    orm.em.clear();
    let author = (await authorRepository.findOne(jon._id))!;
    expect(author).not.toBeNull();
    expect(author.name).toBe('Jon Snow');

    orm.em.clear();
    author = (await authorRepository.findOne(jon.id))!;
    expect(author).not.toBeNull();
    expect(author.name).toBe('Jon Snow');

    orm.em.clear();
    author = (await authorRepository.findOne({ id: jon.id }))!;
    expect(author).not.toBeNull();
    expect(author.name).toBe('Jon Snow');

    orm.em.clear();
    author = (await authorRepository.findOne({ _id: jon._id }))!;
    expect(author).not.toBeNull();
    expect(author.name).toBe('Jon Snow');
  });

  test('populate ManyToOne relation via init()', async () => {
    const authorRepository = orm.em.getRepository(Author);
    const god = new Author('God', 'hello@heaven.god');
    const bible = new Book('Bible', god);
    await orm.em.persist(bible).flush();

    let jon = new Author('Jon Snow', 'snow@wall.st');
    jon.born = '1990-03-23';
    jon.favouriteBook = bible;
    await orm.em.persist(jon).flush();
    orm.em.clear();

    jon = (await authorRepository.findOne(jon.id))!;
    expect(jon).not.toBeNull();
    expect(jon.name).toBe('Jon Snow');
    expect(jon.born).toEqual('1990-03-23');
    expect(jon.favouriteBook).toBeInstanceOf(Book);
    expect(wrap(jon.favouriteBook!).isInitialized()).toBe(false);

    await wrap(jon.favouriteBook!).init();
    expect(jon.favouriteBook).toBeInstanceOf(Book);
    expect(wrap(jon.favouriteBook!).isInitialized()).toBe(true);
    expect(jon.favouriteBook?.title).toBe('Bible');
  });

  test('many to many relation', async () => {
    const mock = mockLogger(orm);

    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);

    orm.em.persist(book1);
    orm.em.persist(book2);
    await orm.em.persist(book3).flush();

    expect(tag1._id).toBeDefined();
    expect(tag2._id).toBeDefined();
    expect(tag3._id).toBeDefined();
    expect(tag4._id).toBeDefined();
    expect(tag5._id).toBeDefined();
    expect(book1.tags.toArray()).toEqual([wrap(tag1).toJSON(), wrap(tag3).toJSON()]);
    expect(book1.tags.toJSON()).toEqual([wrap(tag1).toJSON(), wrap(tag3).toJSON()]);

    // ensure we don't have separate update queries for collection sync
    expect(mock.mock.calls).toHaveLength(3);
    expect(mock.mock.calls[0][0]).toMatch(`db.getCollection('book-tag').insertMany(`);
    expect(mock.mock.calls[1][0]).toMatch(`db.getCollection('author').insertMany(`);
    expect(mock.mock.calls[2][0]).toMatch(`db.getCollection('books-table').insertMany(`);
    orm.em.clear();

    // test inverse side
    const tagRepository = orm.em.getRepository(BookTag);
    {
      const tags = await tagRepository.findAll({ populate: ['books'] });
      expect(tags).toBeInstanceOf(Array);
      expect(tags.length).toBe(5);
      expect(tags[0]).toBeInstanceOf(BookTag);
      expect(tags[0].name).toBe('silly');
      expect(tags[0].books).toBeInstanceOf(Collection);
      expect(tags[0].books.isInitialized()).toBe(true);
      expect(tags[0].books.isDirty()).toBe(false);
      expect(tags[0].books.count()).toBe(2);
      expect(tags[0].books.length).toBe(2);
    }

    orm.em.clear();
    let tags = await orm.em.find(BookTag, {});
    expect(tags[0].books.isInitialized()).toBe(false);
    expect(tags[0].books.isDirty()).toBe(false);
    expect(() => tags[0].books.getItems()).toThrow(/Collection<Book> of entity BookTag\[\w{24}] not initialized/);
    expect(() => tags[0].books.remove(book1, book2)).toThrow(
      /Collection<Book> of entity BookTag\[\w{24}] not initialized/,
    );
    expect(() => tags[0].books.contains(book1)).toThrow(/Collection<Book> of entity BookTag\[\w{24}] not initialized/);

    // test M:N lazy load
    orm.em.clear();
    tags = await orm.em.find(BookTag, {});
    await tags[0].books.init();
    expect(tags[0].books.count()).toBe(2);
    expect(tags[0].books.getItems()[0]).toBeInstanceOf(Book);
    expect(tags[0].books.getItems()[0]._id).toBeDefined();
    expect(wrap(tags[0].books.getItems()[0]).isInitialized()).toBe(true);

    // test M:N lazy load
    orm.em.clear();
    let book = await orm.em.findOneOrFail(Book, { tags: tag1._id });
    expect(book.tags.isInitialized()).toBe(true); // owning side is always initialized
    expect(book.tags.count()).toBe(2);
    expect(book.tags.getItems()[0]).toBeInstanceOf(BookTag);
    expect(book.tags.getItems()[0]._id).toBeDefined();
    expect(wrap(book.tags.getItems()[0]).isInitialized()).toBe(false);
    const initSpy = vi.spyOn(Collection.prototype, 'init');
    const items2 = await book.tags.loadItems();
    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(book.tags.getItems()).toEqual(items2);
    const items3 = await book.tags.loadItems();
    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(items3).toEqual(items2);

    // test collection CRUD
    // remove
    expect(book.tags.count()).toBe(2);
    book.tags.remove(tagRepository.getReference(tag1.id), tagRepository.getReference(tag5.id)); // tag5 will be ignored as it is not part of collection
    await orm.em.persist(book).flush();
    orm.em.clear();
    book = (await orm.em.findOne(Book, book._id))!;
    expect(book.tags.count()).toBe(1);

    // add
    book.tags.add(tagRepository.getReference(tag1.id)); // we need to get reference as tag1 is detached from current EM
    await orm.em.persist(book).flush();
    orm.em.clear();
    book = (await orm.em.findOne(Book, book._id))!;
    expect(book.tags.count()).toBe(2);

    // set
    const items = book.tags.getIdentifiers().map(t => tagRepository.getReference(t));
    book.tags.set(items);
    await orm.em.persist(book).flush();
    orm.em.clear();
    book = (await orm.em.findOne(Book, book._id))!;
    expect(book.tags.count()).toBe(2);

    // slice
    expect(book.tags.slice()).toEqual(items);
    expect(book.tags.slice(0, 2)).toEqual(items);
    expect(book.tags.slice(1)).toEqual([items[1]]);
    expect(book.tags.slice(0, 1)).toEqual([items[0]]);

    // contains
    expect(book.tags.contains(tagRepository.getReference(tag1.id))).toBe(true);
    expect(book.tags.contains(tagRepository.getReference(tag2.id))).toBe(false);
    expect(book.tags.contains(tagRepository.getReference(tag3.id))).toBe(true);
    expect(book.tags.contains(tagRepository.getReference(tag4.id))).toBe(false);
    expect(book.tags.contains(tagRepository.getReference(tag5.id))).toBe(false);

    // removeAll
    book.tags.removeAll();
    await orm.em.persist(book).flush();
    orm.em.clear();
    book = (await orm.em.findOne(Book, book._id))!;
    expect(book.tags.count()).toBe(0);
    expect(book.tags.isEmpty()).toBe(true);
  });

  test('populating many to many relation', async () => {
    const p1 = new Publisher('foo');
    expect(p1.tests).toBeInstanceOf(Collection);
    expect(p1.tests.isInitialized()).toBe(true);
    expect(p1.tests.isDirty()).toBe(false);
    expect(p1.tests.count()).toBe(0);
    const p2 = new Publisher('bar');
    p2.tests.add(new Test({ name: 't1' }), new Test({ name: 't2' }));
    await orm.em.persist([p1, p2]).flush();
    const repo = orm.em.getRepository(Publisher);

    orm.em.clear();
    const publishers = await repo.findAll({ populate: ['tests'], orderBy: { id: 1 } });
    expect(publishers).toBeInstanceOf(Array);
    expect(publishers.length).toBe(2);
    expect(publishers[0]).toBeInstanceOf(Publisher);
    expect(publishers[0].tests).toBeInstanceOf(Collection);
    expect(publishers[0].tests.isInitialized(true)).toBe(true);
    expect(publishers[0].tests.isDirty()).toBe(false);
    expect(publishers[0].tests.count()).toBe(0);
    await publishers[0].tests.init(); // empty many to many on owning side should not make db calls
    expect(wrap(publishers[1].tests.getItems()[0]).isInitialized()).toBe(true);

    orm.em.clear();
    const publishers2 = await repo.findAll({ populate: ['tests:ref'], orderBy: { id: 1 } });
    expect(publishers2).toBeInstanceOf(Array);
    expect(publishers2.length).toBe(2);
    expect(publishers2[0]).toBeInstanceOf(Publisher);
    expect(publishers2[0].tests).toBeInstanceOf(Collection);
    expect(publishers2[0].tests.isInitialized()).toBe(true);
    expect(publishers2[0].tests.isInitialized(true)).toBe(true); // empty collection
    expect(publishers2[0].tests.isDirty()).toBe(false);
    expect(publishers2[0].tests.count()).toBe(0);
    expect(publishers2[1].tests.isInitialized(true)).toBe(false); // collection with references only
    expect(wrap(publishers2[1].tests[0]).isInitialized()).toBe(false);

    orm.em.clear();
    const publishers3 = await repo.findAll({ populate: ['tests:ref'], strategy: 'joined', orderBy: { id: 1 } });
    expect(publishers3).toBeInstanceOf(Array);
    expect(publishers3.length).toBe(2);
    expect(publishers3[0]).toBeInstanceOf(Publisher);
    expect(publishers3[0].tests).toBeInstanceOf(Collection);
    expect(publishers3[0].tests.isInitialized()).toBe(true);
    expect(publishers3[0].tests.isInitialized(true)).toBe(true); // empty collection
    expect(publishers3[0].tests.isDirty()).toBe(false);
    expect(publishers3[0].tests.count()).toBe(0);
    expect(publishers3[1].tests.isInitialized(true)).toBe(false); // collection with references only
    expect(wrap(publishers3[1].tests[0]).isInitialized()).toBe(false);

    orm.em.clear();
    const publishers4 = await repo.findAll({ orderBy: { id: 1 }, populate: false });
    await orm.em.populate(publishers4, ['tests:ref']);
    expect(publishers4).toBeInstanceOf(Array);
    expect(publishers4.length).toBe(2);
    expect(publishers4[0]).toBeInstanceOf(Publisher);
    expect(publishers4[0].tests).toBeInstanceOf(Collection);
    expect(publishers4[0].tests.isInitialized()).toBe(true);
    expect(publishers4[0].tests.isInitialized(true)).toBe(true); // empty collection
    expect(publishers4[0].tests.isDirty()).toBe(false);
    expect(publishers4[0].tests.count()).toBe(0);
    expect(publishers4[1].tests.isInitialized(true)).toBe(false); // collection with references only
    expect(wrap(publishers4[1].tests[0]).isInitialized()).toBe(false);

    orm.em.clear();
    const publishers5 = await repo.findAll({ orderBy: { id: 1 } });
    await publishers5[0].tests.init({ ref: true });
    await publishers5[1].tests.init({ ref: true });
    expect(publishers5).toBeInstanceOf(Array);
    expect(publishers5.length).toBe(2);
    expect(publishers5[0]).toBeInstanceOf(Publisher);
    expect(publishers5[0].tests).toBeInstanceOf(Collection);
    expect(publishers5[0].tests.isInitialized()).toBe(true);
    expect(publishers5[0].tests.isInitialized(true)).toBe(true); // empty collection
    expect(publishers5[0].tests.isDirty()).toBe(false);
    expect(publishers5[0].tests.count()).toBe(0);
    expect(publishers5[1].tests.isInitialized(true)).toBe(false); // collection with references only
    expect(wrap(publishers5[1].tests[0]).isInitialized()).toBe(false);
  });

  test('many to many relation (ref: true)', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);

    await orm.em.persist([book1, book2, book3]).flush();
    orm.em.clear();

    const bt1 = await orm.em.findOneOrFail(BookTag, tag1.id, { populate: ['books:ref'] });
    expect(bt1.books.isInitialized()).toBe(true);
    expect(bt1.books.isInitialized(true)).toBe(false);
    expect(wrap(bt1.books[0]).isInitialized()).toBe(false);
  });

  test('populating many to many relation on inverse side', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    const repo = orm.em.getRepository(BookTag);

    orm.em.clear();
    await repo.findOne(tag5.id, { populate: ['books'] }); // preload one of collections to test it is not re-loaded
    const tags = await repo.findAll({ populate: ['books'] });
    expect(tags).toBeInstanceOf(Array);
    expect(tags.length).toBe(5);
    expect(tags[0]).toBeInstanceOf(BookTag);
    expect(tags[0].books).toBeInstanceOf(Collection);
    expect(tags[0].books.isInitialized()).toBe(true);
    expect(tags[0].books.isDirty()).toBe(false);
    expect(tags[0].books.count()).toBe(2);
    expect(wrap(tags[0].books.getItems()[0]).isInitialized()).toBe(true);
  });

  test('serializing empty initialized many to many collection', async () => {
    let a = new Author('name', 'email');
    await orm.em.persist(a).flush();
    expect(a.toJSON()).toMatchObject({
      books: [],
    });
    orm.em.clear();

    a = await orm.em.findOneOrFail(Author, a.id, { populate: ['books'] });
    expect(a.toJSON()).toMatchObject({
      books: [],
    });
  });

  test('merging detached entity', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    author.favouriteBook = book1;
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    orm.em.clear();

    // cache author with favouriteBook and its tags
    const jon = await orm.em.findOneOrFail(Author, author.id, { populate: ['favouriteBook.tags'] });
    const cache = wrap(jon).toObject();

    // merge cached author with his references
    orm.em.clear();
    const cachedAuthor = orm.em.create(Author, cache, { managed: true });
    expect(cachedAuthor).toBe(cachedAuthor.favouriteBook?.author);
    expect(orm.em.getUnitOfWork().getIdentityMap().keys()).toEqual([
      'Author-' + author.id,
      'Book-' + book1.id,
      'BookTag-' + tag3.id,
      'BookTag-' + tag1.id,
    ]);
    expect(author).not.toBe(cachedAuthor);
    expect(author.id).toBe(cachedAuthor.id);
    const book4 = new Book('My Life on The Wall, part 4', cachedAuthor);
    await orm.em.persist(book4).flush();

    // merge detached author
    orm.em.clear();
    const cachedAuthor2 = orm.em.merge(author, { disableContextResolution: true });
    expect(cachedAuthor2).toBe(cachedAuthor2.favouriteBook?.author);
    expect([...orm.em.getUnitOfWork().getIdentityMap().keys()]).toEqual([
      'Author-' + author.id,
      'Book-' + book1.id,
      'Book-' + book2.id,
      'Book-' + book3.id,
      'BookTag-' + tag1.id,
      'BookTag-' + tag2.id,
      'BookTag-' + tag4.id,
      'BookTag-' + tag5.id,
      'BookTag-' + tag3.id,
    ]);
    expect(author).toBe(cachedAuthor2);
    expect(author.id).toBe(cachedAuthor2.id);
    const book5 = new Book('My Life on The Wall, part 5', cachedAuthor2);
    await orm.em.persist(book5).flush();
  });

  test('one to many collection sets inverse side reference after adding', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1');
    const book2 = new Book('My Life on The Wall, part 2');
    const book3 = new Book('My Life on The Wall, part 3');
    author.books.add(book1, book2, book3);
    expect(book1.author).toBe(author);
    expect(book3.author).toBe(author);
    expect(book3.author).toBe(author);
  });

  test('many to many collection sets inverse side reference after adding', async () => {
    const book1 = new Book('My Life on The Wall, part 1');
    const book2 = new Book('My Life on The Wall, part 2');
    const book3 = new Book('My Life on The Wall, part 3');
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2);
    book3.tags.add(tag2);
    expect(tag1.books[0]).toBe(book1);
    expect(tag1.books[1]).toBe(book2);
    expect(tag1.books.length).toBe(2);
    expect(tag2.books[0]).toBe(book2);
    expect(tag2.books[1]).toBe(book3);
    expect(tag2.books.length).toBe(2);
    expect(tag3.books[0]).toBe(book1);
    expect(tag3.books.length).toBe(1);
  });

  test('many to many collection sets owning side reference after adding', async () => {
    const book1 = new Book('My Life on The Wall, part 1');
    const book2 = new Book('My Life on The Wall, part 2');
    const book3 = new Book('My Life on The Wall, part 3');
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    tag1.books.add(book1, book2);
    tag2.books.add(book2, book3);
    tag3.books.add(book1);
    expect(tag1.books[0]).toBe(book1);
    expect(tag1.books[1]).toBe(book2);
    expect(tag1.books.length).toBe(2);
    expect(tag2.books[0]).toBe(book2);
    expect(tag2.books[1]).toBe(book3);
    expect(tag2.books.length).toBe(2);
    expect(tag3.books[0]).toBe(book1);
    expect(tag3.books.length).toBe(1);
  });

  test('cascade persist on owning side', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1');
    const book2 = new Book('My Life on The Wall, part 2');
    const book3 = new Book('My Life on The Wall, part 3');
    author.books.add(book1, book2, book3);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(Book);
    let book = (await repo.findOne(book1.id, { populate: ['author', 'tags'] }))!;
    book.author.name = 'Foo Bar';
    book.tags[0].name = 'new name 1';
    book.tags[1].name = 'new name 2';
    await orm.em.persist(book).flush();
    orm.em.clear();

    book = (await repo.findOne(book1.id, { populate: ['author', 'tags'] }))!;
    expect(book.author.name).toBe('Foo Bar');
    expect(book.tags[0].name).toBe('new name 1');
    expect(book.tags[1].name).toBe('new name 2');
  });

  test('cascade persist on inverse side', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(BookTag);
    let tag = (await repo.findOne(tag5.id, { populate: ['books.author'] }))!;
    tag.books[0].title = 'new title 1';
    tag.books[1].title = 'new title 2';
    tag.books[1].author.name = 'Foo Bar';
    await orm.em.persist(tag).flush();
    orm.em.clear();

    tag = (await repo.findOne(tag5.id, { populate: ['books.author'] }))!;
    expect(tag.books[0].title).toBe('new title 1');
    expect(tag.books[1].title).toBe('new title 2');
    expect(tag.books[1].author.name).toBe('Foo Bar');
  });

  test('cascade remove on 1:m collection', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    author.books.add(book1, book2, book3);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(Book);
    const books = await repo.findAll({ populate: ['author', 'tags'] });
    expect(books.length).toBe(3);
    expect(books[0].tags.count()).toBe(2);
    await books[0].author.books.init();
    await orm.em.remove(books[0].author).flush();
    orm.em.clear();

    const books2 = await repo.findAll();
    expect(books2.length).toBe(0);
  });

  test('cascade remove on m:1 reference', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    book1.publisher = book2.publisher = book3.publisher = Reference.create(new Publisher('to be removed'));
    author.books.add(book1, book2, book3);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(Book);
    let books = await repo.findAll();
    expect(books.length).toBe(3);
    expect(books[0].publisher!.unwrap().id).toBeDefined();
    expect(await orm.em.count(Publisher)).toBe(1);

    // we need to remove those books from IM or ORM will try to persist them automatically (and they still have link to the publisher)
    orm.em.getUnitOfWork().unsetIdentity(books[1]);
    orm.em.getUnitOfWork().unsetIdentity(books[2]);

    // by removing one book, publisher will be cascade removed and other books will remain its identifier
    await orm.em.remove(books[0]).flush();
    orm.em.clear();

    books = await repo.findAll();
    expect(books.length).toBe(2);
    expect(books[0].publisher).not.toBeNull();
    expect(books[1].publisher).not.toBeNull();
    expect(await orm.em.count(Publisher, {})).toBe(0);
  });

  test('nested populating', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const publisher1 = new Publisher('B1 publisher');
    publisher1.tests.add(Test.create('t11'), Test.create('t12'));
    book1.publisher = Reference.create(publisher1);
    const publisher2 = new Publisher('B2 publisher');
    publisher2.tests.add(Test.create('t21'), Test.create('t22'));
    book2.publisher = Reference.create(publisher2);
    const publisher3 = new Publisher('B3 publisher');
    publisher3.tests.add(Test.create('t31'), Test.create('t32'));
    book3.publisher = Reference.create(publisher3);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    const repo = orm.em.getRepository(BookTag);

    orm.em.clear();
    const tags = await repo.findAll({
      populate: ['books.publisher.tests', 'books.author'],
      logging: { enabled: true },
    });
    expect(tags.length).toBe(5);
    expect(tags[0]).toBeInstanceOf(BookTag);
    expect(tags[0].books.isInitialized()).toBe(true);
    expect(tags[0].books.count()).toBe(2);
    expect(wrap(tags[0].books[0]).isInitialized()).toBe(true);
    expect(tags[0].books[0].author).toBeInstanceOf(Author);
    expect(wrap(tags[0].books[0].author).isInitialized()).toBe(true);
    expect(tags[0].books[0].author.name).toBe('Jon Snow');
    expect(tags[0].books[0].publisher).toBeInstanceOf(Reference);
    expect(tags[0].books[0].publisher!.isInitialized()).toBe(true);
    expect(tags[0].books[0].publisher!.unwrap()).toBeInstanceOf(Publisher);
    expect(wrap(tags[0].books[0].publisher!.unwrap()).isInitialized()).toBe(true);
    expect(tags[0].books[0].publisher!.unwrap().tests.isInitialized(true)).toBe(true);
    expect(tags[0].books[0].publisher!.unwrap().tests.count()).toBe(2);
    expect(tags[0].books[0].publisher!.unwrap().tests[0].name).toBe('t11');
    expect(tags[0].books[0].publisher!.unwrap().tests[1].name).toBe('t12');

    orm.em.clear();
    const books = await orm.em.find(Book, {}, { populate: ['publisher.tests', 'author'] });
    expect(books.length).toBe(3);
    expect(books[0]).toBeInstanceOf(Book);
    expect(wrap(books[0]).isInitialized()).toBe(true);
    expect(books[0].author).toBeInstanceOf(Author);
    expect(wrap(books[0].author).isInitialized()).toBe(true);
    expect(books[0].author.name).toBe('Jon Snow');
    expect(books[0].publisher).toBeInstanceOf(Reference);
    expect(books[0].publisher!.isInitialized()).toBe(true);
    expect(books[0].publisher!.unwrap()).toBeInstanceOf(Publisher);
    expect(wrap(books[0].publisher!.unwrap()).isInitialized()).toBe(true);
    expect(books[0].publisher!.unwrap().tests.isInitialized(true)).toBe(true);
    expect(books[0].publisher!.unwrap().tests.count()).toBe(2);
    expect(books[0].publisher!.unwrap().tests[0].name).toBe('t11');
    expect(books[0].publisher!.unwrap().tests[1].name).toBe('t12');
  });

  test('nested populating with empty collection', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    const repo = orm.em.getRepository(BookTag);

    orm.em.clear();
    const tags = await repo.findAll({ populate: ['books.publisher.tests'] });
    expect(tags.length).toBe(5);
    expect(tags[0]).toBeInstanceOf(BookTag);
    expect(tags[0].books.isInitialized()).toBe(true);
    expect(tags[0].books.count()).toBe(2);
    expect(wrap(tags[0].books[0]).isInitialized()).toBe(true);
    expect(tags[0].books[0].publisher).toBeUndefined();
  });

  test('populating all relationships', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const publisher1 = new Publisher('B1 publisher');
    publisher1.tests.add(Test.create('t11'), Test.create('t12'));
    book1.publisher = wrap(publisher1).toReference();
    const publisher2 = new Publisher('B2 publisher');
    publisher2.tests.add(Test.create('t21'), Test.create('t22'));
    book2.publisher = wrap(publisher2).toReference();
    const publisher3 = new Publisher('B3 publisher');
    publisher3.tests.add(Test.create('t31'), Test.create('t32'));
    book3.publisher = wrap(publisher3).toReference();
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);
    await orm.em.persist([book1, book2, book3]).flush();
    const repo = orm.em.getRepository(BookTag);

    orm.em.clear();
    const tags = await repo.findAll({ populate: ['*'] });
    expect(tags.length).toBe(5);
    expect(tags[0]).toBeInstanceOf(BookTag);
    expect(tags[0].books.isInitialized()).toBe(true);
    expect(tags[0].books.count()).toBe(2);
    expect(wrap(tags[0].books[0]).isInitialized()).toBe(true);
    expect(tags[0].books[0].publisher).toBeInstanceOf(Reference);
    expect(tags[0].books[0].publisher!.unwrap()).toBeInstanceOf(Publisher);
    expect(tags[0].books[0].publisher!.isInitialized()).toBe(true);
    expect(tags[0].books[0].author).toBeInstanceOf(Author);
    expect(wrap(tags[0].books[0].author).isInitialized()).toBe(true);
    expect(tags[0].books[0].author.books.isInitialized(true)).toBe(true);
  });

  test('reference has no collection initialized', async () => {
    const book1 = new Book('t', new Author('a', 'e'));
    await orm.em.fork().persist(book1).flush();
    const book = orm.em.getReference(Book, book1.id);
    expect(book.tags).toBeUndefined();
    await wrap(book).init();
    expect(book.tags).not.toBeUndefined();
    expect(book.tags).toBeInstanceOf(Collection);
    expect(book.tags.isInitialized()).toBe(true);
  });

  test('populating one to many relation', async () => {
    let author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    await orm.em.persist([book1, book2, book3]).flush();
    const repo = orm.em.getRepository(Author);

    orm.em.clear();
    author = (await repo.findOne(author.id))!;
    expect(author.books).toBeInstanceOf(Collection);
    expect(author.books.isInitialized(true)).toBe(false);
    await author.books.init();
    expect(author.books.isInitialized(true)).toBe(true);
    expect(author.books.count()).toBe(3);
  });

  test('getter as a property', async () => {
    const repo = orm.em.getRepository(Author);
    const author = repo.create({ name: 'Jon Snow', email: 'snow@wall.st' });
    expect(author.code2).toBe('snow@wall.st - Jon Snow');
    expect(author.getCode()).toBe('snow@wall.st - Jon Snow');
    expect(author.toJSON()).toMatchObject({
      code: 'snow@wall.st - Jon Snow',
      code2: 'snow@wall.st - Jon Snow',
    });
  });

  test('em.create properly cascades collections', async () => {
    const author = orm.em.create(Author, { name: 'Jon Snow', email: 'snow@wall 1.st' });
    author.books.add(new Book('Test 1'));
    author.books.add(orm.em.create(Book, { title: 'Test 2', author }));
    await orm.em.persist(author).flush();
    expect(author._id).toBeDefined();
    expect(author.books[0]._id).toBeDefined();
    expect(author.books[1]._id).toBeDefined();
  });

  test('hooks', async () => {
    Author.beforeDestroyCalled = 0;
    Author.afterDestroyCalled = 0;
    const repo = orm.em.getRepository(Author);
    const author = new Author('Jon Snow', 'snow@wall.st');
    expect(author.id).toBeUndefined(); // with useDefineForClassFields: true we dont get getter value before flushing
    expect(author.version).toBeUndefined();
    expect(author.versionAsString).toBeUndefined();
    expect(author.hookTest).toBe(false);

    await orm.em.persist(author).flush();
    expect(author.id).not.toBeNull();
    expect(author.version).toBe(1);
    expect(author.versionAsString).toBe('v1');
    expect(author.hookTest).toBe(true);

    author.name = 'John Snow';
    await orm.em.flush();
    expect(author.version).toBe(2);
    expect(author.versionAsString).toBe('v2');

    expect(Author.beforeDestroyCalled).toBe(0);
    expect(Author.afterDestroyCalled).toBe(0);
    await orm.em.remove(author).flush();
    expect(Author.beforeDestroyCalled).toBe(1);
    expect(Author.afterDestroyCalled).toBe(1);

    const author2 = new Author('Johny Cash', 'johny@cash.com');
    await orm.em.persist(author2).flush();
    await orm.em.remove(author2).flush();
    expect(Author.beforeDestroyCalled).toBe(2);
    expect(Author.afterDestroyCalled).toBe(2);
  });

  test('canPopulate', async () => {
    const repo = orm.em.getRepository(Author);
    expect(repo.canPopulate('test')).toBe(false);
    expect(repo.canPopulate('name')).toBe(true);
    expect(repo.canPopulate('favouriteBook.author')).toBe(true);
    expect(repo.canPopulate('books')).toBe(true);
  });

  test('trying to populate non-existing or non-reference property will throw', async () => {
    const repo = orm.em.getRepository(Author);
    const author = new Author('Johny Cash', 'johny@cash.com');
    await orm.em.persist(author).flush();
    orm.em.clear();

    await expect(repo.findAll({ populate: ['tests'] as never })).rejects.toThrow(
      `Entity 'Author' does not have property 'tests'`,
    );
    await expect(repo.findOne(author.id, { populate: ['tests'] as never })).rejects.toThrow(
      `Entity 'Author' does not have property 'tests'`,
    );
  });

  test('many to many collection does have fixed order', async () => {
    const repo = orm.em.getRepository(Publisher);
    const publisher = new Publisher();
    let t1 = Test.create('t1');
    let t2 = Test.create('t2');
    let t3 = Test.create('t3');
    await orm.em.persist([t1, t2, t3]).flush();
    publisher.tests.add(t2, t1, t3);
    await orm.em.persist(publisher).flush();
    orm.em.clear();

    const ent = await repo.findOneOrFail(publisher.id);
    expect(ent.tests.count()).toBe(3);
    expect(ent.tests.getIdentifiers('id')).toEqual([t2.id, t1.id, t3.id]);

    await ent.tests.init();
    expect(ent.tests.getIdentifiers('id')).toEqual([t2.id, t1.id, t3.id]);

    [t1, t2, t3] = ent.tests.getItems();
    ent.tests.set([t3, t2, t1]);
    await orm.em.flush();
    orm.em.clear();

    const ent1 = (await repo.findOne(publisher.id))!;
    expect(ent1.tests.count()).toBe(3);
    expect(ent1.tests.getIdentifiers('id')).toEqual([t3.id, t2.id, t1.id]);
  });

  test('collection allows custom populate, where and orderBy', async () => {
    const book = new Book('My Life on The Wall, part 1');
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book.tags.add(tag1, tag2, tag3, tag4, tag5);

    const author = new Author('Bartleby', 'bartelby@writer.org');
    author.books.add(book);

    await orm.em.persist(author).flush();

    orm.em.clear();
    const ent1 = await orm.em.findOneOrFail(Book, book.id);
    expect(ent1.tags.count()).toBe(5);
    expect(ent1.tags.getIdentifiers('id')).toEqual([tag1.id, tag2.id, tag3.id, tag4.id, tag5.id]);
    // FIXME mongo reorders the result again, sounds like a bug on their end, maybe we could skip the ordering over the same column?
    await ent1.tags.init({ orderBy: { name: QueryOrder.DESC } });
    expect(ent1.tags.getItems().map(t => t.name)).toEqual([tag4.name, tag1.name, tag3.name, tag5.name, tag2.name]);

    orm.em.clear();
    const ent2 = await orm.em.findOneOrFail(Book, book.id);
    expect(ent2.tags.count()).toBe(5);
    expect(ent2.tags.getIdentifiers('id')).toEqual([tag1.id, tag2.id, tag3.id, tag4.id, tag5.id]);
    await ent2.tags.init({ where: { name: { $ne: 'funny' } }, orderBy: { name: QueryOrder.DESC } });
    expect(ent2.tags.getItems().map(t => t.name)).toEqual([tag4.name, tag1.name, tag3.name, tag5.name]);

    orm.em.clear();
    const ent3 = await orm.em.findOneOrFail(Author, author.id);
    await ent3.books.init({
      populate: ['tags'],
    });
    expect(ent3.books[0].tags.count()).toBe(5);
  });

  test('property onUpdate hook (updatedAt field)', async () => {
    vi.useFakeTimers();

    const repo = orm.em.getRepository(Author);
    const author = new Author('name', 'email');
    expect(author.createdAt).toBeDefined();
    expect(author.updatedAt).toBeDefined();
    // allow 1 ms difference as updated time is recalculated when persisting
    expect(+author.updatedAt! - +author.createdAt!).toBeLessThanOrEqual(1);
    await orm.em.persist(author).flush();

    author.name = 'name1';
    vi.advanceTimersByTime(10);
    await orm.em.flush();

    expect(author.createdAt).toBeDefined();
    expect(author.updatedAt).toBeDefined();
    expect(author.updatedAt).not.toEqual(author.createdAt);
    expect(author.updatedAt! > author.createdAt!).toBe(true);

    vi.advanceTimersByTime(10);

    orm.em.clear();
    const ent = (await repo.findOne(author.id))!;
    expect(ent.createdAt).toBeDefined();
    expect(ent.updatedAt).toBeDefined();
    expect(ent.updatedAt).not.toEqual(ent.createdAt);
    expect(ent.updatedAt! > ent.createdAt!).toBe(true);
    vi.useRealTimers();
  });

  test('EM supports native insert/update/delete/aggregate', async () => {
    const mock = mockLogger(orm);

    const res1 = await orm.em.insert(Author, { name: 'native name 1', email: 'e1' });
    expect(res1).toBeInstanceOf(ObjectId);

    const res2 = await orm.em.nativeUpdate(Author, { name: 'native name 1' }, { name: 'new native name' });
    expect(res2).toBe(1);

    const res3 = await orm.em.aggregate(Author, [{ $match: { name: 'new native name' } }]);
    expect(res3.length).toBe(1);
    expect(res3[0]).toMatchObject({ name: 'new native name' });

    const res4 = await orm.em.nativeDelete(Author, { name: 'new native name' });
    expect(res4).toBe(1);

    const res5 = await orm.em.insert(Author, {
      createdAt: new Date('1989-11-17'),
      updatedAt: new Date('2018-10-28'),
      name: 'native name 2',
      email: 'e2',
    });
    expect(res5).toBeInstanceOf(ObjectId);

    const res6 = await orm.em.nativeUpdate(
      Author,
      { name: 'native name 2' },
      { name: 'new native name', updatedAt: new Date('2018-10-28') },
    );
    expect(res6).toBe(1);

    const res7 = await orm.em.insert(Test, { name: 'native name 1', hiddenField: 123 });
    expect(res7).toBeInstanceOf(ObjectId);

    const res8 = await orm.em.nativeUpdate(Test, { name: 'native name 1' }, { $unset: { test: 1 } } as any);
    expect(res8).toBe(1);

    const res9 = await orm.em.nativeDelete(Test, { name: 'native name 1' });
    expect(res9).toBe(1);

    expect(mock.mock.calls.length).toBe(9);
    expect(mock.mock.calls[0][0]).toMatch(
      /db\.getCollection\('author'\)\.insertOne\({ name: 'native name 1', email: 'e1' }, {}\);/,
    );
    expect(mock.mock.calls[1][0]).toMatch(
      /db\.getCollection\('author'\)\.updateMany\({ name: 'native name 1' }, { '\$set': { name: 'new native name' } }, {}\);/,
    );
    expect(mock.mock.calls[2][0]).toMatch(
      /db\.getCollection\('author'\)\.aggregate\(\[ { '\$match': { name: 'new native name' } } ], {}\)\.toArray\(\);/,
    );
    expect(mock.mock.calls[3][0]).toMatch(
      /db\.getCollection\('author'\)\.deleteMany\({ name: 'new native name' }, {}\)/,
    );
    expect(mock.mock.calls[4][0]).toMatch(
      /db\.getCollection\('author'\)\.insertOne\({ createdAt: ISODate\('.*'\), updatedAt: ISODate\('.*'\), name: 'native name 2', email: 'e2' }, {}\);/,
    );
    expect(mock.mock.calls[5][0]).toMatch(
      /db\.getCollection\('author'\)\.updateMany\({ name: 'native name 2' }, { '\$set': { name: 'new native name', updatedAt: ISODate\('.*'\) } }, {}\);/,
    );
    expect(mock.mock.calls[6][0]).toMatch(
      /db\.getCollection\('test'\)\.insertOne\({ name: 'native name 1', hiddenField: 123, version: 1 }, {}\);/,
    );
    expect(mock.mock.calls[7][0]).toMatch(
      /db\.getCollection\('test'\)\.updateMany\({ name: 'native name 1' }, { '\$unset': { test: 1 }, '\$inc': { version: 1 } }, {}\);/,
    );
    expect(mock.mock.calls[8][0]).toMatch(/db\.getCollection\('test'\)\.deleteMany\({ name: 'native name 1' }, {}\)/);
  });

  test('1:m collection is initialized when entity loaded from EM', async () => {
    const author = new Author('name', 'email');
    const b1 = new Book('b1', author);
    const b2 = new Book('b2', author);
    const b3 = new Book('b3', author);
    orm.em.persist([b1, b2, b3]);
    await orm.em.flush();
    orm.em.clear();

    const a1 = (await orm.em.findOne(Author, author.id))!;
    expect(a1.books).toBeInstanceOf(Collection);
    expect(a1.books.isInitialized()).toBe(false);

    await orm.em.nativeUpdate(Author, { id: author.id }, { books: [b1.id, b2.id, b3.id] });
    orm.em.clear();

    const a2 = (await orm.em.findOne(Author, author.id))!;
    expect(a2.books).toBeInstanceOf(Collection);
    expect(a2.books.isInitialized()).toBe(true);
    expect(a2.books.isInitialized(true)).toBe(false);
  });

  test('filter by serialized PK inside group condition', async () => {
    const author = new Author('name', 'email');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const a1 = (await orm.em.findOne(Author, { $or: [{ id: author.id }] } as any))!;
    expect(a1).not.toBeNull();
    expect(a1.id).toBe(author.id);

    const a2 = (await orm.em.findOne(Author, { $or: [{ id: { $in: [author.id] } }] } as any))!;
    expect(a2).not.toBeNull();
    expect(a2.id).toBe(author.id);

    const a3 = (await orm.em.findOne(Author, { $and: [{ id: { $in: [author.id] } }] } as any))!;
    expect(a3).not.toBeNull();
    expect(a3.id).toBe(author.id);

    const a4 = await orm.em.findOneOrFail(Author, { id: { $not: { $gt: author.id } } });
    expect(a4).not.toBeNull();
    expect(a4.id).toBe(author.id);
  });

  test('self referencing (2 step)', async () => {
    const author = new Author('name', 'email');
    const b1 = new Book('b1', author);
    const b2 = new Book('b2', author);
    const b3 = new Book('b3', author);
    await orm.em.persist([b1, b2, b3]).flush();
    author.favouriteAuthor = author;
    await orm.em.flush();
    orm.em.clear();

    const a1 = (await orm.em.findOne(Author, { id: author.id }))!;
    expect(a1).toBe(a1.favouriteAuthor);
    expect(a1.id).not.toBeNull();
    expect(a1.toJSON()).toMatchObject({ favouriteAuthor: a1.id });
  });

  test('self referencing (1 step)', async () => {
    const mock = mockLogger(orm);

    const author = new Author('name', 'email');
    author.favouriteAuthor = author;
    const b1 = new Book('b1', author);
    const b2 = new Book('b2', author);
    const b3 = new Book('b3', author);
    await orm.em.persist([b1, b2, b3]).flush();
    orm.em.clear();

    const a1 = (await orm.em.findOne(Author, { id: author.id }))!;
    expect(a1).toBe(a1.favouriteAuthor);
    expect(a1.id).not.toBeNull();
    expect(a1.toJSON()).toMatchObject({ favouriteAuthor: a1.id });

    // check fired queries
    expect(mock.mock.calls.length).toBe(4);
    expect(mock.mock.calls[0][0]).toMatch(
      /db\.getCollection\('author'\)\.insertMany\(\[ { createdAt: ISODate\('.*'\), updatedAt: ISODate\('.*'\), foo: '.*', name: '.*', email: '.*', termsAccepted: .* } ], {}\);/,
    );
    expect(mock.mock.calls[1][0]).toMatch(
      /db\.getCollection\('books-table'\)\.insertMany\(\[ { createdAt: ISODate\('.*'\), title: 'b1', author: ObjectId\('.*'\), tags: \[] }, { createdAt: ISODate\('.*'\), title: 'b2', author: ObjectId\('.*'\), tags: \[] }, { createdAt: ISODate\('.*'\), title: 'b3', author: ObjectId\('.*'\), tags: \[] } ], {}\);/,
    );
    expect(mock.mock.calls[2][0]).toMatch(
      /db\.getCollection\('author'\)\.updateMany\({ _id: ObjectId\('.*'\) }, { '\$set': { favouriteAuthor: ObjectId\('.*'\), updatedAt: ISODate\('.*'\) } }, {}\);/,
    );
    expect(mock.mock.calls[3][0]).toMatch(/db\.getCollection\('author'\)\.find\(.*\)\.toArray\(\);/);
  });

  test('self referencing via another entity M:1 (1 step)', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    author.favouriteBook = book1; // author -> book1 -> author
    await orm.em.persist(book1).flush();
    orm.em.clear();

    const jon = await orm.em.findOne(Author, author.id, { populate: ['favouriteBook'] });
    expect(jon!.favouriteBook).toBeInstanceOf(Book);
    expect(jon!.favouriteBook?.title).toBe(book1.title);
  });

  test('self referencing M:N (1 step)', async () => {
    const a1 = new Author('A1', 'a1@wall.st');
    const a2 = new Author('A2', 'a2@wall.st');
    const a3 = new Author('A3', 'a3@wall.st');
    const author = new Author('Jon Snow', 'snow@wall.st');
    author.friends.add(a1, a2, a3, author);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const jon = await orm.em.findOne(Author, author.id, { populate: ['friends'] });
    const authors = await orm.em.find(Author, {}, { orderBy: { name: QueryOrder.ASC } });
    expect(jon!.friends.isInitialized(true)).toBe(true);
    expect(jon!.friends.toArray()).toMatchObject(authors.map(a => a.toJSON(true, ['id', 'email', 'friends'])));
  });

  test('orphan removal 1:M', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const b1 = new Book('b1', author);
    const b2 = new Book('b2', author);
    const b3 = new Book('b3', author);
    author.books.add(b1, b2, b3);
    await orm.em.persist(author).flush();

    // removing book from collection will trigger orphan removal
    author.books.remove(b1);
    await orm.em.flush();
    await expect(orm.em.findOne(Book, b1)).resolves.toBeNull();
    await expect(orm.em.findOne(Book, b3)).resolves.not.toBeNull();

    // replacing collection items will trigger orphan removal
    author.books.remove(b2);
    author.books.set([b1, b2]);
    await orm.em.flush();
    await expect(orm.em.findOne(Book, b1)).resolves.not.toBeNull();
    await expect(orm.em.findOne(Book, b3)).resolves.toBeNull();

    // removing author will cascade the operation as orphan removal behaves also like cascade remove
    await orm.em.remove(author).flush();
    await expect(orm.em.count(Book, { author })).resolves.toBe(0);
  });

  test('orphan removal 1:1', async () => {
    const bar = FooBar.create('fb');
    const baz1 = FooBaz.create('fz1');
    const baz2 = FooBaz.create('fz2');
    bar.baz = baz1;
    await orm.em.persist(bar).flush();
    expect(orm.em.getUnitOfWork().getOriginalEntityData(bar)!.baz).toEqual(baz1._id);

    // replacing reference with value will trigger orphan removal
    bar.baz = baz2;
    await orm.em.persist(bar).flush();
    expect(orm.em.getUnitOfWork().getOriginalEntityData(bar)!.baz).toEqual(baz2._id);
    await expect(orm.em.findOne(FooBaz, baz1)).resolves.toBeNull();
    await expect(orm.em.findOne(FooBaz, baz2)).resolves.not.toBeNull();

    // replacing reference with null will trigger orphan removal
    bar.baz = undefined as any;
    await orm.em.persist(bar).flush();
    await expect(orm.em.findOne(FooBaz, baz2)).resolves.toBeNull();

    // removing bar will cascade the operation as orphan removal behaves also like cascade remove
    bar.baz = baz1;
    await orm.em.persist(bar).flush();
    await orm.em.remove(bar).flush();
    await expect(orm.em.count(FooBaz, { bar })).resolves.toBe(0);
  });

  test('loading connected entity will not update identity map for associations', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    author.favouriteBook = new Book('b1', author);
    orm.em.setFlushMode(FlushMode.COMMIT);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const a = (await orm.em.findOne(Author, author, { populate: ['favouriteBook'] }))!;
    expect(a).not.toBe(author);
    a.name = 'test 1';
    a.favouriteBook!.title = 'test 2';
    expect(wrap(a, true).__originalEntityData).toMatchObject({ name: 'Jon Snow' });
    expect(wrap(a.favouriteBook!, true).__originalEntityData).toMatchObject({ title: 'b1' });
    const a1 = await orm.em.findOneOrFail(Author, { favouriteBook: a.favouriteBook });
    expect(wrap(a, true).__originalEntityData).toMatchObject({ name: 'Jon Snow' });
    expect(wrap(a.favouriteBook!, true).__originalEntityData).toMatchObject({ title: 'b1' });
    const b1 = await orm.em.findOneOrFail(Book, { author });
    expect(a.name).toBe('test 1');
    expect(a.favouriteBook?.title).toBe('test 2');
    expect(a1.name).toBe('test 1');
    expect(b1.title).toBe('test 2');
    expect(wrap(a, true).__originalEntityData).toMatchObject({ name: 'Jon Snow' });
    expect(wrap(a.favouriteBook!, true).__originalEntityData).toMatchObject({ title: 'b1' });
    await orm.em.flush();
    expect(wrap(a, true).__originalEntityData).toMatchObject({ name: 'test 1' });
    expect(wrap(a.favouriteBook!, true).__originalEntityData).toMatchObject({ title: 'test 2' });
    orm.em.clear();

    const a2 = await orm.em.findOneOrFail(Author, author);
    const b2 = await orm.em.findOneOrFail(Book, { author });
    expect(a2.name).toBe('test 1');
    expect(b2.title).toBe('test 2');
  });

  test('getReference will not update identity map copy', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    author.favouriteBook = new Book('b1', author);
    await orm.em.persist(author).flush();
    orm.em.clear();

    const a = (await orm.em.findOne(Author, author, { populate: ['favouriteBook'] }))!;
    expect(a).not.toBe(author);
    a.name = 'test 1';
    a.favouriteBook!.title = 'test 2';
    const a1 = orm.em.getReference(Author, a.id);
    const b1 = orm.em.getReference(Book, a.favouriteBook!.id);
    expect(a.name).toBe('test 1');
    expect(a.favouriteBook!.title).toBe('test 2');
    expect(a1.name).toBe('test 1');
    expect(b1.title).toBe('test 2');
    await orm.em.persist(a).flush();
    orm.em.clear();

    const a2 = (await orm.em.findOne(Author, author))!;
    const b2 = (await orm.em.findOne(Book, { author }))!;
    expect(a2.name).toBe('test 1');
    expect(b2.title).toBe('test 2');
  });

  test(`populating inverse side of 1:1 also back-links inverse side's owner (both eager)`, async () => {
    const bar = FooBar.create('fb');
    bar.baz = FooBaz.create('fz');
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const repo = orm.em.getRepository(FooBar);
    const a = await repo.findOne(bar.id); // baz and bar are both marked as eager
    expect(wrap(a!.baz!).isInitialized()).toBe(true);
    expect(wrap(a!.baz!.bar).isInitialized()).toBe(true);
  });

  test('automatically fix PK instead of entity when flushing (m:1)', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    Object.assign(author, { favouriteBook: '0000007b5c9c61c332380f78' });
    expect(author.favouriteBook).not.toBeInstanceOf(Book);
    expect(author.favouriteBook).toBe('0000007b5c9c61c332380f78');
    await orm.em.persist(author).flush();
    expect(author.favouriteBook).toBeInstanceOf(Book);
    expect(author.favouriteBook!.id).toBe('0000007b5c9c61c332380f78');
  });

  test('automatically fix array of PKs instead of collection when flushing (m:n)', async () => {
    const mock = mockLogger(orm);

    const author = new Author('Jon Snow', 'snow@wall.st');
    const book = new Book('B123', author);
    await orm.em.persist(book).flush();

    const tag = orm.em.getReference(BookTag, '0000007b5c9c61c332380f79');
    Object.assign(book, { tags: ['0000007b5c9c61c332380f78', tag] });
    expect(book.tags).not.toBeInstanceOf(Collection);
    expect(book.tags).toEqual(['0000007b5c9c61c332380f78', tag]);
    orm.em.persist(book);
    await expect(orm.em.flush()).rejects.toThrow(
      `Entity of type BookTag expected for property Book.tags, '0000007b5c9c61c332380f78' of type string given. If you are using Object.assign(entity, data), use em.assign(entity, data) instead.`,
    );

    wrap(book).assign({ tags: ['0000007b5c9c61c332380f78', tag] }, { em: orm.em });
    expect(book.tags).toBeInstanceOf(Collection);
    expect(book.tags[0]).toBeInstanceOf(BookTag);
    expect(book.tags[1]).toBeInstanceOf(BookTag);
    expect(book.tags[0].id).toBe('0000007b5c9c61c332380f78');
    expect(book.tags[1].id).toBe('0000007b5c9c61c332380f79');
    expect(book.tags.isInitialized()).toBe(true);
    expect(book.tags.isDirty()).toBe(true);

    await orm.em.flush();
    expect(mock.mock.calls[0][0]).toMatch(
      /db\.getCollection\('author'\)\.insertMany\(\[ { createdAt: ISODate\(.*\), updatedAt: ISODate\(.*\), foo: 'bar', name: 'Jon Snow', email: 'snow@wall\.st', termsAccepted: false, friends: \[] } ], {}\);/,
    );
    expect(mock.mock.calls[1][0]).toMatch(
      /db\.getCollection\('books-table'\)\.insertMany\(\[ { createdAt: ISODate\('.*'\), title: 'B123', author: ObjectId\('.*'\), tags: \[] } ], {}\);/,
    );
    expect(mock.mock.calls[2][0]).toMatch(
      /db\.getCollection\('books-table'\)\.updateMany\({ _id: ObjectId\('.*'\) }, { '\$set': { tags: \[ ObjectId\('0000007b5c9c61c332380f78'\), ObjectId\('0000007b5c9c61c332380f79'\) ] } }, {}\);/,
    );
  });

  test('automatically fix PK in collection instead of entity when flushing (m:n)', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book = new Book('B123', author);
    expect(() => book.tags.set(['0000007b5c9c61c332380f78' as any])).toThrow(
      `Entity of type BookTag expected for property Book.tags, '0000007b5c9c61c332380f78' of type string given.`,
    );
  });

  test('automatically map raw results to entities when setting collection items', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const bookData = { title: 'Bible', author: god.id };
    expect(() => god.books.add(bookData as any)).toThrow(
      `Entity of type Book expected for property Author.books, { title: 'Bible', author: undefined } of type object given.`,
    );
  });

  test('allow undefined value in nullable properties', async () => {
    let god = new Author('God', 'hello@heaven.god');
    god.age = 21;
    god.born = '0001-01-01';
    await orm.em.persist(god).flush();

    god.age = undefined;
    god.born = undefined;
    await orm.em.flush();

    orm.em.clear();
    god = (await orm.em.findOne(Author, god.id))!;
    expect(god).toBeInstanceOf(Author);
    expect(god.age).toBeUndefined();
    expect(god.born).toBeUndefined();
  });

  test('reference wrapper', async () => {
    const author = new Author('God', 'hello@heaven.god');
    const author2 = new Author('God 2', 'hello2@heaven.god');
    await orm.em.persist([author, author2]).flush();
    orm.em.clear();

    const ref = orm.em.getReference<Author>(Author, author.id, { wrapped: true });
    const ref1 = orm.em.getRepository(Author).getReference(author.id, { wrapped: true });
    expect(ref).toBe(ref1);
    expect(ref.unwrap()).toBe(ref1.unwrap());
    // @ts-expect-error private getter
    expect(ref.__platform).toBeInstanceOf(MongoPlatform);
    expect(ref.isInitialized()).toBe(false);
    expect(typeof ref.id).toBe('string');
    expect(ref._id).toBeInstanceOf(ObjectId);
    expect(ref.unwrap()).toBeInstanceOf(Author);
    expect(wrap(ref.unwrap()).isInitialized()).toBe(false);
    expect(() => ref.getEntity()).toThrow(`Reference<Author> ${ref.id} not initialized`);
    expect(() => ref.getProperty('email')).toThrow(`Reference<Author> ${ref.id} not initialized`);

    const ref2 = Reference.create(author);
    const ref3 = Reference.create(ref2);
    expect(ref2).toBe(ref3);

    expect(ref3.unwrap()).toBe(author);
    // @ts-ignore
    ref3.set(author2);
    expect(ref3.unwrap()).toBe(author2);
    expect(ref3.id).toBe(author2.id);
    // @ts-ignore
    ref3.set(Reference.create(author));
    expect(ref3.id).toBe(author.id);

    const ent = await ref.loadOrFail();
    expect(ent).toBeInstanceOf(Author);
    expect(wrap(ent).isInitialized()).toBe(true);
    orm.em.clear();

    const ref4 = orm.em.getReference(Author, author.id, { wrapped: true });
    expect(ref4.isInitialized()).toBe(false);
    await expect(ref4.loadProperty('name')).resolves.toBe('God');
    expect(ref4.isInitialized()).toBe(true);
    expect(ref4.getProperty('name')).toBe('God');
    await expect(ref4.loadProperty('email')).resolves.toBe('hello@heaven.god');
    expect(wrap(ref4, true).__populated).toBeUndefined();
    ref4.populated(false);
    expect(wrap(ref4, true).__populated).toBe(false);
    ref4.populated();
    expect(wrap(ref4, true).__populated).toBe(true);
    expect(ref4.toJSON()).toMatchObject({
      name: 'God',
    });
  });

  test('find and count', async () => {
    for (let i = 1; i <= 30; i++) {
      orm.em.persist(new Author('God ' + i, `hello-${i}@heaven.god`));
    }

    await orm.em.flush();
    orm.em.clear();

    const [authors1, count1] = await orm.em.findAndCount(Author, {}, { limit: 10, offset: 10 });
    expect(authors1).toHaveLength(10);
    expect(count1).toBe(30);
    expect(authors1[0]).toBeInstanceOf(Author);
    expect(authors1[0].name).toBe('God 11');
    expect(authors1[9].name).toBe('God 20');
    orm.em.clear();

    const [authors2, count2] = await orm.em.findAndCount(Author, {}, { limit: 10, offset: 25, fields: ['name'] });
    expect(authors2).toHaveLength(5);
    // @ts-expect-error
    expect(authors2[0].email).toBeUndefined();
    expect(count2).toBe(30);
    expect(authors2[0].name).toBe('God 26');
    expect(authors2[4].name).toBe('God 30');
  });

  test('findOneOrFail', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const a1 = await orm.em.findOneOrFail(Author, author.id);
    expect(a1).not.toBeNull();
    await expect(orm.em.findOneOrFail(Author, '0000007b5c9c61c332380f79')).rejects.toThrow(
      `Author not found ('0000007b5c9c61c332380f79')`,
    );
    await expect(orm.em.findOneOrFail(Author, { name: 'test' })).rejects.toThrow("Author not found ({ name: 'test' })");
    await expect(
      orm.em.findOneOrFail(Author, '0000007b5c9c61c332380f79', { failHandler: () => new Error('Test') }),
    ).rejects.toThrow('Test');
    await expect(
      orm.em.findOneOrFail(Author, '0000007b5c9c61c332380f79', {
        failHandler: (entityName: string) => new Error(`Failed: ${entityName}`),
      }),
    ).rejects.toThrow('Failed: Author');
  });

  test('setting optional boolean to false', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    await orm.em.persist(author).flush();
    orm.em.clear();

    const a1 = await orm.em.findOneOrFail(Author, author.id);
    expect(a1.optional).toBeUndefined();
    a1.optional = false;
    await orm.em.flush();
    orm.em.clear();

    const a2 = await orm.em.findOneOrFail(Author, author.id);
    expect(a2.optional).toBe(false);
  });

  test('many to many working with inverse side', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    let book4 = new Book('Another Book', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);

    orm.em.persist([book1, book2, book3, book4]);
    await orm.em.flush();
    orm.em.clear();

    let tag = await orm.em.findOneOrFail(BookTag, tag1.id, { populate: ['books'] });
    const err =
      'You cannot modify inverse side of M:N collection BookTag.books when the owning side is not initialized. Consider working with the owning side instead (Book.tags).';
    expect(() => tag.books.add(orm.em.getReference(Book, book4.id))).toThrow(err);
    orm.em.clear();

    tag = await orm.em.findOneOrFail(BookTag, tag1.id, { populate: ['books'] });
    book4 = await orm.em.findOneOrFail(Book, book4.id, { populate: ['tags'] });
    tag.books.add(book4);
    tag.books.add(new Book('ttt', new Author('aaa', 'bbb')));
    await orm.em.flush();
    orm.em.clear();

    tag = await orm.em.findOneOrFail(BookTag, tag1.id, { populate: ['books'] });
    expect(tag.books.count()).toBe(4);
  });

  test('many to many working with inverse side persistence', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    const book4 = new Book('Another Book', author);
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);

    orm.em.persist([book1, book2, book3, book4]);
    await orm.em.flush();
    orm.em.clear();

    const tag = await orm.em.findOneOrFail(BookTag, tag1.id);
    tag.books.removeAll();
    await expect(orm.em.flush()).rejects.toThrow(
      'You cannot modify inverse side of M:N collection BookTag.books when the owning side is not initialized. Consider working with the owning side instead (Book.tags)',
    );
  });

  test('transactions with embedded transaction', async () => {
    try {
      await orm.em.transactional(async em => {
        // this transaction should not be committed
        await em.transactional(async subEm => {
          const god1 = new Author('test', 'test@example.com');
          await subEm.persist(god1).flush();
        });
        throw new Error(); // rollback the transaction
      });
    } catch {}

    const res1 = await orm.em.findOne(Author, { name: 'test' });
    expect(res1).toBeNull();
  });

  test('adding items to not initialized collection', async () => {
    const god = new Author('God', 'hello@heaven.god');
    const b1 = new Book('Bible 1', god);
    await orm.em.persist(b1).flush();
    orm.em.clear();

    const a = await orm.em.findOneOrFail(Author, god.id);
    expect(a.books.isInitialized()).toBe(false);
    const b2 = new Book('Bible 2');
    const b3 = new Book('Bible 3');
    a.books.add(b2, b3);
    await orm.em.flush();
    orm.em.clear();

    const a2 = await orm.em.findOneOrFail(Author, god.id, { populate: ['books'] });
    expect(a2.books.count()).toBe(3);
    expect(a2.books.getIdentifiers('id')).toEqual([b1.id, b2.id, b3.id]);

    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    let tag5 = new BookTag('sexy');
    a2.books[0].tags.add(tag1);
    a2.books[1].tags.add(tag1);
    a2.books[2].tags.add(tag5);
    await orm.em.flush();
    orm.em.clear();

    const a3 = await orm.em.findOneOrFail(Author, god.id, { populate: ['books'] });
    tag5 = orm.em.getReference(BookTag, tag5.id);
    a3.books[0].tags.add(tag3);
    a3.books[1].tags.add(tag2, tag5);
    a3.books[2].tags.add(tag4);
    await orm.em.flush();
    orm.em.clear();

    const a4 = await orm.em.findOneOrFail(Author, god.id, { populate: ['books.tags'] });
    // Book.tags has orderBy: { name: 'asc' }, so tags are sorted alphabetically
    expect(a4.books[0].tags.getIdentifiers()).toEqual([tag3.id, tag1.id]); // sick, silly
    expect(a4.books[1].tags.getIdentifiers()).toEqual([tag2.id, tag5.id, tag1.id]); // funny, sexy, silly
    expect(a4.books[2].tags.getIdentifiers()).toEqual([tag5.id, tag4.id]); // sexy, strange
  });

  test('property onCreate and onUpdate have reference to entity', async () => {
    const bar = FooBar.create('b1');
    expect(bar.onCreateTest).toBeUndefined();
    expect(bar.onUpdateTest).toBeUndefined();
    expect(bar.meta.onCreateCalled).toBe(false);
    expect(bar.meta.onUpdateCalled).toBe(false);
    await orm.em.persist(bar).flush();

    expect(bar.onCreateTest).toBe(true);
    expect(bar.onUpdateTest).toBe(true);
    expect(bar.meta.onCreateCalled).toBe(true);
    expect(bar.meta.onUpdateCalled).toBe(true);
  });

  test('custom types', async () => {
    await orm.em.insert(FooBar, { name: 'n1', array: [1, 2, 3] });
    await orm.em.insert(FooBar, { name: 'n2', array: [] });

    const bar = FooBar.create('b1');
    bar.blob = Buffer.from([1, 2, 3, 4, 5]);
    bar.blob2 = new Uint8Array([1, 2, 3, 4, 5]);
    bar.array = [];
    bar.object = { foo: 'bar', bar: 3 };
    await orm.em.persist(bar).flush();
    orm.em.clear();

    const b1 = await orm.em.findOneOrFail(FooBar, bar.id);
    expect(b1.blob).toEqual(Buffer.from([1, 2, 3, 4, 5]));
    expect(b1.blob).toBeInstanceOf(Buffer);
    expect(b1.blob2).toEqual(new Uint8Array([1, 2, 3, 4, 5]));
    expect(b1.blob2).toBeInstanceOf(Uint8Array);
    expect(b1.array).toEqual([]);
    expect(b1.array).toBeInstanceOf(Array);
    expect(b1.object).toEqual({ foo: 'bar', bar: 3 });
    expect(b1.object).toBeInstanceOf(Object);
    expect(b1.object!.bar).toBe(3);

    b1.object = 'foo';
    b1.array = [1, 2, 3, 4, 5];
    await orm.em.flush();
    orm.em.clear();

    const b2 = await orm.em.findOneOrFail(FooBar, bar.id);
    expect(b2.object).toBe('foo');
    expect(b2.array).toEqual([1, 2, 3, 4, 5]);
    expect(b2.array![2]).toBe(3);

    b2.object = [1, 2, '3'];
    await orm.em.flush();
    orm.em.clear();

    const b3 = await orm.em.findOneOrFail(FooBar, bar.id);
    expect(b3.object[0]).toBe(1);
    expect(b3.object[1]).toBe(2);
    expect(b3.object[2]).toBe('3');

    b3.object = 123;
    await orm.em.flush();
    orm.em.clear();

    const b4 = await orm.em.findOneOrFail(FooBar, bar.id);
    expect(b4.object).toBe(123);
  });

  test('working with arrays', async () => {
    const book = new Book('B');
    book.author = new Author('a', 'b');
    await orm.em.persist(book).flush();

    const mock = mockLogger(orm);

    book.metaArray = ['a', 'b'];
    await orm.em.flush();

    book.metaArray.push('c');
    await orm.em.flush();

    expect(mock.mock.calls[0][0]).toMatch(`'$set': { metaArray: [ 'a', 'b' ] }`);
    expect(mock.mock.calls[1][0]).toMatch(`'$set': { metaArray: [ 'a', 'b', 'c' ] }`);

    const b1 = await orm.em.findOne(Book, { metaArray: 'a' });
    expect(b1).not.toBeNull();
  });

  // this should run in ~600ms (when running single test locally)
  test('perf: one to many', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    await orm.em.persist(author).flush();

    for (let i = 1; i <= 3_000; i++) {
      author.books.add(new Book('My Life on The Wall, part ' + i, author));
    }

    await orm.em.flush();
    expect(author.books.getItems().every(b => b.id)).toBe(true);
  });

  // this should run in ~600ms (when running single test locally)
  test('perf: batch insert and update', async () => {
    const authors = new Set<Author>();

    for (let i = 1; i <= 1000; i++) {
      const author = new Author(`Jon Snow ${i}`, `snow-${i}@wall.st`);
      orm.em.persist(author);
      authors.add(author);
    }

    await orm.em.flush();
    authors.forEach(author => expect(author.id).toBeDefined());

    authors.forEach(a => (a.termsAccepted = true));
    await orm.em.flush();
  });

  test('exceptions', async () => {
    const driver = orm.em.getDriver();
    await driver.nativeInsert(Author, { name: 'author', email: 'email' });
    await expect(driver.nativeInsert(Author, { name: 'author', email: 'email' })).rejects.toThrow(
      UniqueConstraintViolationException,
    );
  });

  test('loadCount with 1:n relationships', async () => {
    let author = new Author('Jon Snow', 'snow@wall.st');
    author.books.add(new Book('b1'), new Book('b2'), new Book('b3'), new Book('b4'));
    await orm.em.persist(author).flush();
    orm.em.clear();

    author = await orm.em.findOneOrFail(Author, author.id);
    await expect(author.books.loadCount()).resolves.toEqual(4);
  });

  test('validation for `host` option', async () => {
    const orm = new MikroORM({
      metadataProvider: ReflectMetadataProvider,
      entities: [Author, Book, Publisher, BookTag, Test],
      host: 'foo',
      dbName: 'bar',
      driver: MongoDriver,
    });
    await expect(orm.connect()).rejects.toThrow(
      'Mongo driver does not support `host` options, use `clientUrl` instead!',
    );
  });

  test('validation for `_id` PK field name', async () => {
    const schema = new EntitySchema({
      name: 'WrongPrimaryKeyEntity',
      properties: { id: { type: 'number', primary: true } },
    });
    await expect(
      MikroORM.init({
        entities: [schema],
        dbName: 'bar',
        driver: MongoDriver,
      }),
    ).rejects.toThrow(`WrongPrimaryKeyEntity.id has wrong field name, '_id' is required in current driver`);
  });

  test('GH #4431', async () => {
    const authors = [
      new Author('a', 'a@a.com'),
      new Author('b', 'b@b.com'),
      new Author('c', 'c@c.com'),
      new Author('d', 'd@d.com'),
      new Author('e', 'e@e.com'),
    ];

    authors[0].friends.add([authors[1], authors[3]]);

    orm.em.persist(authors);
    await orm.em.flush();

    const books = [
      new Book('One', authors[0]),
      new Book('Two', authors[0]),
      new Book('Three', authors[1]),
      new Book('Four', authors[2]),
      new Book('Five', authors[2]),
      new Book('Six', authors[2]),
    ];
    orm.em.persist(books);

    await orm.em.flush();
    orm.em.clear();

    const res = await orm.em.find(Author, {}, {});
    expect(res).toHaveLength(5);
  });

  test('extracting child condition when populating (GH #1891)', async () => {
    const author = new Author('Jon Snow', 'snow@wall.st');
    const book1 = new Book('My Life on The Wall, part 1', author);
    const book2 = new Book('My Life on The Wall, part 2', author);
    const book3 = new Book('My Life on The Wall, part 3', author);
    author.favouriteBook = book3;
    const tag1 = new BookTag('silly');
    const tag2 = new BookTag('funny');
    const tag3 = new BookTag('sick');
    const tag4 = new BookTag('strange');
    const tag5 = new BookTag('sexy');
    book1.tags.add(tag1, tag3, tag3);
    book2.tags.add(tag1, tag2, tag5);
    book3.tags.add(tag2, tag4, tag5);

    orm.em.persist(book1);
    orm.em.persist(book2);
    await orm.em.persist(book3).flush();
    orm.em.clear();

    const res1 = await orm.em.findOne(
      Author,
      {
        $and: [{ id: author.id }],
      },
      { populate: ['books'] },
    );
    expect(res1).not.toBeNull();
    orm.em.clear();

    // conditions on the inverse side need a join, which MongoDB does not support
    await expect(
      orm.em.findOne(
        Author,
        {
          $and: [
            { $or: [{ favouriteBook: book3.id }, { books: { tags: author.books[1].tags.getIdentifiers('id') } }] },
          ],
        },
        { populate: ['books'] },
      ),
    ).rejects.toThrow('Unsupported condition on inverse side Author.books, query the owning side Book.author instead.');
  });
});
