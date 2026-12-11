import type { EntityRepository } from '@mikro-orm/sql';

class Base {
  id!: number;
}

class Book extends Base {
  title!: string;
}

class Author {
  id!: number;
  name!: string;
}

describe('SQL repository variance', () => {
  const books = {} as EntityRepository<Book>;
  const authors = {} as EntityRepository<Author>;

  test('a repository fits a parameter typed `EntityRepository<any>`', () => {
    const takesAnyRepository = (repository: EntityRepository<any>) => repository;

    expect(takesAnyRepository(books)).toBe(books);
    expect(takesAnyRepository(authors)).toBe(authors);
  });

  test('services that inject repositories of different entities fit one list', () => {
    class BookService {
      constructor(readonly repository: EntityRepository<Book>) {}
    }

    class AuthorService {
      constructor(readonly repository: EntityRepository<Author>) {}
    }

    const providers = [BookService, AuthorService];

    expect(providers).toHaveLength(2);
  });

  test('a repository is invariant in its entity', () => {
    expectTypeOf(books).not.toExtend<EntityRepository<Base>>();
    expectTypeOf(books).not.toExtend<EntityRepository<Author>>();
  });
});
