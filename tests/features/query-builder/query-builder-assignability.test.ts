import { type Loaded, type Ref } from '@mikro-orm/core';
import { MikroORM, type QueryBuilder, type SelectQueryBuilder } from '@mikro-orm/sqlite';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity()
class Author {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

@Entity()
class Book {
  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @ManyToOne(() => Author, { ref: true })
  author!: Ref<Author>;
}

describe('QueryBuilder assignability', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      entities: [Author, Book],
      dbName: ':memory:',
      metadataProvider: ReflectMetadataProvider,
    });
    await orm.schema.create();
  });

  afterAll(async () => orm.close(true));

  const takesBooks = (qb: QueryBuilder<Book>) => qb.getFormattedQuery();
  const takesAliasedBooks = (qb: QueryBuilder<Book, 'b'>) => qb.getFormattedQuery();

  test('an aliased builder fits a parameter typed `QueryBuilder<Entity>`', () => {
    const qb = orm.em.createQueryBuilder(Book, 'b');

    expect(takesBooks(qb)).toBe('select `b`.* from `book` as `b`');
    expect(takesAliasedBooks(qb)).toBe('select `b`.* from `book` as `b`');
  });

  test('a builder with joins, conditions and selected relations fits the same parameters', () => {
    const joined = orm.em.createQueryBuilder(Book, 'b').leftJoin('b.author', 'a').where({ 'a.name': 'foo' });
    const selected = orm.em.createQueryBuilder(Book, 'b').leftJoinAndSelect('b.author', 'a');

    expect(takesBooks(joined)).toMatch(
      "left join `author` as `a` on `b`.`author_id` = `a`.`id` where `a`.`name` = 'foo'",
    );
    expect(takesAliasedBooks(joined)).toMatch('left join `author` as `a`');
    expect(takesBooks(selected)).toMatch('left join `author` as `a`');
    expect(takesAliasedBooks(selected)).toMatch('left join `author` as `a`');
  });

  test('a builder can be returned where `QueryBuilder<Entity>` is declared', () => {
    const selectAll = (): QueryBuilder<Book> => orm.em.createQueryBuilder(Book, 'b').select('*');
    const joinAuthors = (): QueryBuilder<Book, 'b'> => orm.em.createQueryBuilder(Book, 'b').leftJoin('b.author', 'a');

    expect(selectAll().getFormattedQuery()).toBe('select `b`.* from `book` as `b`');
    expect(joinAuthors().getFormattedQuery()).toMatch('left join `author` as `a`');
  });

  test('a builder with populated relations fits one that declares fewer of them, not the other way round', () => {
    const populated = orm.em.createQueryBuilder(Book, 'b').leftJoinAndSelect('b.author', 'a');
    const plain = orm.em.createQueryBuilder(Book, 'b');
    const takesPopulated = (qb: QueryBuilder<Book, 'b', 'author'>) => qb.getFormattedQuery();

    expect(takesAliasedBooks(populated)).toMatch('left join `author` as `a`');
    expect(takesPopulated(populated)).toMatch('left join `author` as `a`');
    // @ts-expect-error the author is not populated
    expect(takesPopulated(plain)).toBe('select `b`.* from `book` as `b`');
  });

  test('result types follow the populate hint, also in generic helpers', async () => {
    const getAll = <T extends object, H extends string>(
      qb: SelectQueryBuilder<T, any, H, any>,
    ): Promise<Loaded<T, H>[]> => {
      return qb.getResult();
    };
    const books = await getAll(orm.em.createQueryBuilder(Book, 'b').leftJoinAndSelect('b.author', 'a'));

    expect(books).toEqual([]);
    expectTypeOf(books).toEqualTypeOf<Loaded<Book, 'author'>[]>();
    expectTypeOf<Awaited<ReturnType<QueryBuilder<Book>['getResult']>>>().toEqualTypeOf<Loaded<Book>[]>();
  });

  test('join conditions are validated against the joined entity', () => {
    const qb = orm.em.createQueryBuilder(Book, 'b');

    expect(qb.clone().leftJoin('b.author', 'a', { name: 'foo' }).getFormattedQuery()).toMatch("and `a`.`name` = 'foo'");
    expect(qb.clone().leftJoinAndSelect('b.author', 'a', { 'a.name': 'foo' }).getFormattedQuery()).toMatch(
      "and `a`.`name` = 'foo'",
    );

    if (false as boolean) {
      // @ts-expect-error `title` is not a property of `Author`
      qb.leftJoin('b.author', 'a', { title: 'foo' });
      // @ts-expect-error `title` is not a property of `Author`
      qb.leftJoinAndSelect('b.author', 'a', { 'a.title': 'foo' });
      // @ts-expect-error `x` is not the alias of the joined entity
      qb.innerJoin('b.author', 'a', { 'x.name': 'foo' });
    }
  });

  test('aliased keys are validated for an alias typed as a template literal', () => {
    const alias: `e${number}` = 'e0';
    const qb = orm.em.createQueryBuilder(Book, alias);

    expect(qb.clone().where({ 'e0.title': 'foo' }).getFormattedQuery()).toMatch("where `e0`.`title` = 'foo'");
    expect(
      qb.clone().leftJoin('e0.author', 'a').where({ 'a.name': 'foo', 'e0.title': 'bar' }).getFormattedQuery(),
    ).toMatch("where `a`.`name` = 'foo' and `e0`.`title` = 'bar'");

    if (false as boolean) {
      // @ts-expect-error `name` is not a property of `Book`
      qb.where({ 'e0.name': 'foo' });
    }
  });

  test('a joined relation is populated by its name for an alias typed as a template literal or a union', async () => {
    const alias: `e${number}` = 'e0';
    const books = await orm.em.createQueryBuilder(Book, alias).leftJoinAndSelect('e0.author', 'a').getResult();
    const union = await orm.em
      .createQueryBuilder(Book, 'b' as 'b' | 'x')
      .leftJoinAndSelect('b.author', 'a')
      .getResult();

    expectTypeOf(books).toEqualTypeOf<Loaded<Book, 'author'>[]>();
    expectTypeOf(union).toEqualTypeOf<Loaded<Book, 'author'>[]>();
    expect(books).toEqual([]);
  });

  test('`insertFrom()` columns are validated against the entity', () => {
    const source = orm.em.createQueryBuilder(Author, 'a').select(['a.name']);
    const qb = orm.em.createQueryBuilder(Author).insertFrom(source, { columns: ['name'] });

    expect(qb.getFormattedQuery()).toMatch('insert into `author` (`name`) select `a`.`name` from `author` as `a`');

    if (false as boolean) {
      // @ts-expect-error `title` is not a property of `Author`
      orm.em.createQueryBuilder(Author).insertFrom(source, { columns: ['title'] });
    }
  });

  test('builders with unrelated join contexts fit each other', () => {
    const joined: QueryBuilder<Book, 'b', never, { a: ['author', 'a', Author, false] }> = orm.em
      .createQueryBuilder(Book, 'b')
      .leftJoin('b.author', 'a');
    const takesOtherJoin = (qb: QueryBuilder<Book, 'b', never, { x: ['author', 'x', Author, false] }>) => {
      return qb.getFormattedQuery();
    };

    expect(takesOtherJoin(joined)).toMatch('left join `author` as `a`');
  });

  test('builders of different entities are not interchangeable', () => {
    const authors = orm.em.createQueryBuilder(Author, 'a');

    // @ts-expect-error a builder of `Author` is not a builder of `Book`
    expect(takesBooks(authors)).toBe('select `a`.* from `author` as `a`');
  });

  test('a builder with selected fields can be wrapped as a subquery', () => {
    const sub = orm.em.createQueryBuilder(Book, 'b').select(['b.id', 'b.title']);
    const qb = orm.em.createQueryBuilder(sub, 'sub').select('*').where({ title: 'foo' });

    expect(qb.getFormattedQuery()).toBe(
      "select `sub`.* from (select `b`.`id`, `b`.`title` from `book` as `b`) as `sub` where `sub`.`title` = 'foo'",
    );
  });

  test('methods taking a subquery accept a builder of any shape', () => {
    const sub = orm.em.createQueryBuilder(Book, 'b').select('b.author').where({ 'b.title': 'foo' });
    const authors = orm.em.createQueryBuilder(Author, 'a').select('a.id');

    expect(authors.clone().union(sub).getFormattedQuery()).toMatch(') union (');
    expect(authors.clone().unionAll(sub).getFormattedQuery()).toMatch(') union all (');
    expect(authors.clone().with('books', sub).getFormattedQuery()).toMatch('with `books` as (');
    expect(authors.clone().leftJoin(sub, 'sub', { 'sub.author_id': 1 }).getFormattedQuery()).toMatch(
      'left join (select `b`.`author_id` from `book` as `b`',
    );
    expect(orm.em.createQueryBuilder(Author).insertFrom(authors).getFormattedQuery()).toMatch('insert into `author`');
  });
});
