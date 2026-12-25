import { defineEntity, MikroORM, p, QueryHelper, raw, Reference, ScalarReference } from '@mikro-orm/sqlite';
import { ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { Author2, Book2, FooBar2, FooBaz2, Test2, FooParam2 } from './entities-sql/index.js';

const Details = defineEntity({
  name: 'Details',
  embeddable: true,
  properties: {
    jsonProp: p.json().fieldName('payload'),
    title: p.string().nullable(),
  },
});

const Document = defineEntity({
  name: 'Document',
  properties: {
    id: p.integer().primary(),
    data: p.json().fieldName('json_data'),
    inline: p.embedded(Details),
    details: p.embedded(Details).object(),
    history: p.embedded(Details).array(),
  },
});

describe('QueryHelper', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = new MikroORM({
      metadataProvider: ReflectMetadataProvider,
      dbName: ':memory:',
      entities: [Author2, Book2, FooBar2, FooBaz2, Test2, FooParam2, Details, Document],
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
    const param = new FooParam2(bar, baz, 'val');
    expect(QueryHelper.processParams({ field: param })).toEqual({ field: [3, 7] });
    expect(QueryHelper.processObjectParams({ field: Reference.create(param) }, orm.getMetadata(Book2))).toEqual({
      field: [3, 7],
    });
  });

  test('write parameters preserve JSON values by property or column name', () => {
    const meta = orm.getMetadata(Document);
    const data = { nested: { key: undefined }, list: [{ a: 1, b: undefined }, undefined] };
    const fragment = raw('json_object()');
    const rows = [
      { data: new ScalarReference(data) },
      { json_data: [data, undefined] },
      { data: undefined },
      { data: new ScalarReference() },
      { data: null },
      { data: false },
      { data: fragment },
    ];
    expect(QueryHelper.processObjectParams(rows, meta)).toStrictEqual([
      { data },
      { json_data: [data, undefined] },
      { data: null },
      { data: null },
      { data: null },
      { data: false },
      { data: fragment },
    ]);
    expect(QueryHelper.processObjectParams({ data })).toStrictEqual({
      data: { nested: { key: null }, list: [{ a: 1, b: null }, null] },
    });
  });

  test('write parameters resolve JSON inside inline, object and array embeddables', () => {
    const meta = orm.getMetadata(Document);
    const jsonProp = { a: 1, b: undefined };
    const row = {
      inline: { jsonProp, title: undefined },
      details: { payload: jsonProp },
      history: [{ jsonProp }, { jsonProp: [jsonProp] }],
    };
    expect(QueryHelper.processObjectParams(row, meta)).toStrictEqual({ ...row, inline: { jsonProp, title: null } });
    const flat = { inline_jsonProp: jsonProp, inline_payload: jsonProp };
    expect(QueryHelper.processObjectParams(flat, meta)).toStrictEqual(flat);
  });

  test('JSON does not affect normalization of relations and other parameters', () => {
    const meta = orm.getMetadata(Book2);
    const author = new Author2('name', 'mail');
    author.id = 123;
    const data = { a: 1, b: undefined };
    const row = { meta: data, author: Reference.create(author), title: undefined };
    expect(QueryHelper.processObjectParams(row, meta)).toStrictEqual({ meta: data, author: 123, title: null });
    expect(QueryHelper.processObjectParams({ $or: [{ title: undefined }] }, meta)).toStrictEqual({
      $or: [{ title: null }],
    });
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
