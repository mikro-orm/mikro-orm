#!/usr/bin/env -S node --import=tsx

/**
 * Benchmarks for relating two `QueryBuilder` types, and for passing a builder where a subquery is expected.
 * Every bench that relates two builder types includes the one-time variance computation of `QueryBuilder`.
 */

import { bench } from '@ark/attest';
import type { Collection, PrimaryKeyProp, Ref } from '@mikro-orm/core';
import type { EntityManager, QueryBuilder } from '@mikro-orm/sql';

interface Publisher {
  id: number;
  name: string;
  books: Collection<Book>;
  [PrimaryKeyProp]?: 'id';
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
  publisher?: Ref<Publisher> | null;
  [PrimaryKeyProp]?: 'id';
}

interface Author {
  id: number;
  name: string;
  books: Collection<Book>;
  [PrimaryKeyProp]?: 'id';
}

declare const em: EntityManager;
declare function takesBooks(qb: QueryBuilder<Book>): void;
declare function takesAuthors(qb: QueryBuilder<Author>): void;
declare function takesAliasedBooks(qb: QueryBuilder<Book, 'b'>): void;
declare const books: QueryBuilder<Book, 'b'>;
declare const authors: QueryBuilder<Author, 'a'>;

bench('aliased QueryBuilder passed to a parameter typed QueryBuilder<Entity>', () => {
  takesBooks(books);
}).types([175705, 'instantiations']);

bench('two aliased QueryBuilders passed to parameters typed QueryBuilder<Entity>', () => {
  takesBooks(books);
  takesAuthors(authors);
}).types([175705, 'instantiations']);

bench('joined QueryBuilder passed to a parameter typed QueryBuilder<Entity, Alias>', () => {
  takesAliasedBooks(books.leftJoin('b.author', 'a').where({ 'a.name': 'foo' }));
}).types([168987, 'instantiations']);

bench('QueryBuilder with selected relation passed to QueryBuilder<Entity>', () => {
  takesBooks(books.leftJoinAndSelect('b.author', 'a'));
}).types([547503, 'instantiations']);

bench('union() with another QueryBuilder', () => {
  return books.select('b.id').union(authors.select('a.id'));
}).types([4461, 'instantiations']);

bench('with() - CTE from another QueryBuilder', () => {
  return authors.with('cte', books.select('b.id'));
}).types([9837, 'instantiations']);

bench('em.createQueryBuilder() from a QueryBuilder with selected fields', () => {
  return em.createQueryBuilder(books.select(['b.id', 'b.title']), 'sub');
}).types([7610, 'instantiations']);
