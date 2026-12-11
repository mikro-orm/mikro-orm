import {
  EntityRepository,
  type Collection,
  type EntityManager,
  type EntityName,
  type FilterQuery,
  type FindOptions,
  type Loaded,
  type Ref,
} from '@mikro-orm/core';

interface Publisher {
  id: number;
  name: string;
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
  publisher?: Ref<Publisher>;
}

interface Author {
  id: number;
  name: string;
  email: string;
  books: Collection<Book>;
  favouriteBook?: Ref<Book>;
}

type Hint = 'books.publisher' | 'favouriteBook';

describe('find result types', () => {
  const author = { name: 'Author' } as EntityName<Author>;
  const em = {
    find: vi.fn(async () => []),
    findOneOrFail: vi.fn(async () => ({})),
  } as unknown as EntityManager;
  const repo = { findOneOrFail: vi.fn(async () => ({})) } as unknown as EntityRepository<Author>;

  test('a result without `fields` is assignable to `Loaded<Entity, Hint>`', async () => {
    const found = await em.findOneOrFail(author, 1, { populate: ['books.publisher', 'favouriteBook'] });
    expectTypeOf(found).toEqualTypeOf<Loaded<Author, Hint>>();

    const list = await em.find(author, {}, { populate: ['books.publisher', 'favouriteBook'] });
    expectTypeOf(list).toEqualTypeOf<Loaded<Author, Hint>[]>();

    const fromRepo = await repo.findOneOrFail(1, { populate: ['books.publisher', 'favouriteBook'] });
    expectTypeOf(fromRepo).toEqualTypeOf<Loaded<Author, Hint>>();

    const takesLoaded = (entity: Loaded<Author, Hint>) => entity;
    takesLoaded(found);
    takesLoaded(fromRepo);
  });

  test('`fields` still narrows the result', async () => {
    const partial = await em.findOneOrFail(author, 1, { fields: ['name'] });
    expectTypeOf(partial).toEqualTypeOf<Loaded<Author, never, 'name'>>();
    expectTypeOf(partial).toHaveProperty('name').toEqualTypeOf<string>();
    expectTypeOf(partial).not.toHaveProperty('email');
  });

  test('a result without `fields` has every property', async () => {
    const full = await em.findOneOrFail(author, 1);
    expectTypeOf(full).toEqualTypeOf<Loaded<Author>>();
    expectTypeOf(full).toHaveProperty('email').toEqualTypeOf<string>();
    expectTypeOf(full).toHaveProperty('books').toEqualTypeOf<Collection<Book>>();
    expectTypeOf(full).toHaveProperty('favouriteBook').toEqualTypeOf<Ref<Book> | undefined>();
  });

  test('a generic repository can return `Loaded<T, Hint, Fields, Excludes>` from `find()`', () => {
    class BaseRepository<T extends object> extends EntityRepository<T> {
      async findSome<Hint extends string = never, Fields extends string = never, Excludes extends string = never>(
        where: FilterQuery<T>,
        options: FindOptions<T, Hint, Fields, Excludes> = {},
      ): Promise<Loaded<T, Hint, Fields, Excludes>[]> {
        return this.find(where, options);
      }
    }

    expect(BaseRepository.prototype.findSome).toBeTypeOf('function');
  });
});
