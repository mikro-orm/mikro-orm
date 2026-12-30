import { MikroORM, Reference, QueryHelper } from '@mikro-orm/sqlite';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { Author2, Book2, FooBar2, FooBaz2, Test2, FooParam2 } from './entities-sql/index.js';

describe('QueryHelper', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = new MikroORM({
      metadataProvider: ReflectMetadataProvider,
      dbName: ':memory:',
      entities: [Author2, Book2, FooBar2, FooBaz2, Test2, FooParam2],
    });
  });

  afterAll(async () => {
    await orm.close(true);
  });

  test('processWhere returns empty object for undefined condition', async () => {
    expect(
      QueryHelper.processWhere({
        where: undefined as any,
        entityName: Author2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({});
  });

  test('test entity conversion to PK', async () => {
    const test = Test2.create('t123');
    test.id = 123;
    expect(QueryHelper.processParams({ test })).toEqual({ test: test.id });
    expect(QueryHelper.processParams(test)).toEqual(test.id);
    const author = new Author2('name', 'mail');
    const book = new Book2('test', author);
    expect(QueryHelper.processParams(book)).toEqual(book.uuid);
    const bookRef = Reference.create(book);
    expect(QueryHelper.processParams(bookRef)).toEqual(bookRef.uuid);
    expect(QueryHelper.processParams({ book: bookRef })).toEqual({ book: bookRef.uuid });
    const field = undefined;
    expect(QueryHelper.processParams({ field })).toEqual({ field: null });
  });

  test('test entity conversion to composite PK', async () => {
    const bar = FooBar2.create('bar');
    bar.id = 3;
    const baz = new FooBaz2('baz');
    baz.id = 7;
    expect(QueryHelper.processParams({ field: new FooParam2(bar, baz, 'val') })).toEqual({ field: [3, 7] });
  });

  test('test array conversion to $in query', async () => {
    const author = new Author2('name', 'mail');
    const book1 = new Book2('b1', author);
    const book2 = new Book2('b2', author);
    const book3 = new Book2('b3', author);
    expect(
      QueryHelper.processWhere({
        where: ['1', '2', '3'],
        entityName: Book2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({ uuid: { $in: ['1', '2', '3'] } });
    expect(
      QueryHelper.processWhere({
        where: [book1, book2, book3],
        entityName: Book2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({ uuid: { $in: [book1.uuid, book2.uuid, book3.uuid] } });
    expect(
      QueryHelper.processWhere({
        where: { favouriteBook: ['1', '2', '3'] },
        entityName: Author2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({ favouriteBook: { $in: ['1', '2', '3'] } });
    expect(
      QueryHelper.processWhere({
        where: { $or: [{ author: [1, 2, 3] }, { author: [7, 8, 9] }] },
        entityName: Book2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({
      $or: [{ author: { $in: [1, 2, 3] } }, { author: { $in: [7, 8, 9] } }],
    });
    expect(
      QueryHelper.processWhere({
        where: { identities: { $all: ['foo', 'bar'] } },
        entityName: Author2,
        metadata: orm.getMetadata(),
        platform: orm.em.getDriver().getPlatform(),
      }),
    ).toEqual({ identities: { $all: ['foo', 'bar'] } });
  });

  test('mergeOrderBy merges nested order maps instead of dropping later sources', async () => {
    expect(
      QueryHelper.mergeOrderBy({ author: { name: 'asc' } } as any, { author: { id: 'desc' }, title: 'asc' } as any),
    ).toEqual([{ author: { name: 'asc', id: 'desc' } }, { title: 'asc' }]);

    // first-seen leaf still wins, and inputs are not mutated
    const first = { author: { name: 'asc' } } as any;
    expect(QueryHelper.mergeOrderBy(first, { author: { name: 'desc', id: 'desc' } } as any)).toEqual([
      { author: { name: 'asc', id: 'desc' } },
    ]);
    expect(first).toEqual({ author: { name: 'asc' } });
  });

  test('mergePropertyFilters', async () => {
    expect(QueryHelper.mergePropertyFilters(undefined, undefined)).toEqual(undefined);
    expect(QueryHelper.mergePropertyFilters(false, true)).toEqual(true);
    expect(QueryHelper.mergePropertyFilters(['foo'], ['bar'])).toEqual({ foo: true, bar: true });
    expect(QueryHelper.mergePropertyFilters(['bar'], { bar: false })).toEqual({ bar: false });
    expect(QueryHelper.mergePropertyFilters(['foo'], { bar: false })).toEqual({ foo: true, bar: false });
    expect(QueryHelper.mergePropertyFilters(['foo'], { bar: { active: true } })).toEqual({
      foo: true,
      bar: { active: true },
    });
    expect(QueryHelper.mergePropertyFilters({ bar: { active: true } }, ['foo'])).toEqual({
      foo: true,
      bar: { active: true },
    });
    expect(QueryHelper.mergePropertyFilters({ bar: { active: true } }, { bar: { active: false } })).toEqual({
      bar: { active: false },
    });
  });
});
