#!/usr/bin/env -S node --import=tsx

/**
 * Benchmarks for relating two instantiations of the SQL `EntityRepository`.
 * The first such comparison makes TS measure the variance of the type parameters.
 * Without an explicit `in out`, TS measures it structurally, through every method down to `QueryBuilder`.
 */

import { bench } from '@ark/attest';
import type { EntityRepository } from '@mikro-orm/sql';

interface Author {
  id: number;
  name: string;
}

interface Book {
  id: number;
  title: string;
}

bench('array of services taking repositories of different entities', () => {
  // The shape of a NestJS `providers: [...]` list.
  class AuthorService {
    constructor(readonly authors: EntityRepository<Author>) {}
  }

  class BookService {
    constructor(readonly books: EntityRepository<Book>) {}
  }

  return [AuthorService, BookService];
}).types([4, 'instantiations']);

bench('repository passed to a parameter typed EntityRepository<any>', () => {
  const takesAnyRepository = (repository: EntityRepository<any>) => repository;
  return takesAnyRepository({} as EntityRepository<Book>);
}).types([4, 'instantiations']);
