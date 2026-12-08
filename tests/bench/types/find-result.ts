#!/usr/bin/env -S node --import=tsx

/**
 * Benchmarks for passing find results to parameters typed with `Loaded`.
 * A find result is `Loaded<Author, Hint, never>`.
 * A parameter typed `Loaded<Author, Hint>` is `Loaded<Author, Hint, '*'>`.
 * Unless both resolve to the same members, TS compares the whole populated graph structurally, at every call site.
 */

import { bench } from '@ark/attest';
import {
  type Collection,
  type EntityManager,
  type EntityName,
  type Loaded,
  type Ref,
  PrimaryKeyProp,
} from '@mikro-orm/core';

// ============================================
// Test Entity Definitions
// ============================================

interface Tag {
  id: number;
  name: string;
  [PrimaryKeyProp]?: 'id';
}

interface Publisher {
  id: number;
  name: string;
  address: string;
  books: Collection<Book>;
  [PrimaryKeyProp]?: 'id';
}

interface Book {
  id: number;
  title: string;
  price: number;
  author: Author;
  publisher?: Ref<Publisher> | null;
  tags: Collection<Tag>;
  [PrimaryKeyProp]?: 'id';
}

interface Author {
  id: number;
  name: string;
  email: string;
  age?: number;
  bio?: string;
  books: Collection<Book>;
  favouriteBook?: Ref<Book> | null;
  friends: Collection<Author>;
  [PrimaryKeyProp]?: 'id';
}

declare const em: EntityManager;
declare const authorEntity: EntityName<Author>;
declare function takesLoadedAuthor(
  author: Loaded<Author, 'books.publisher' | 'books.tags' | 'favouriteBook' | 'friends'>,
): void;
declare function takesPartialAuthor(author: Loaded<Author, never, 'name' | 'email'>): void;
declare function takesLoadedAuthorNever(
  author: Loaded<Author, 'books.publisher' | 'books.tags' | 'favouriteBook' | 'friends', never>,
): void;
declare const plainAuthor: Author;

// ============================================
// em.findOneOrFail()
// ============================================

bench('em.findOneOrFail() with populate', async () => {
  await em.findOneOrFail(authorEntity, 1, {
    populate: ['books.publisher', 'books.tags', 'favouriteBook', 'friends'],
  });
}).types([11969, 'instantiations']);

bench('em.findOneOrFail() with populate - result passed to Loaded<Author, Hint>', async () => {
  const author = await em.findOneOrFail(authorEntity, 1, {
    populate: ['books.publisher', 'books.tags', 'favouriteBook', 'friends'],
  });
  takesLoadedAuthor(author);
}).types([11980, 'instantiations']);

bench('em.findOneOrFail() with fields - result passed to Loaded<Author, never, Fields>', async () => {
  const author = await em.findOneOrFail(authorEntity, 1, { fields: ['name', 'email'] });
  takesPartialAuthor(author);
}).types([10459, 'instantiations']);

bench('em.findOneOrFail() with populate - result passed to Loaded<Author, Hint, never>', async () => {
  const author = await em.findOneOrFail(authorEntity, 1, {
    populate: ['books.publisher', 'books.tags', 'favouriteBook', 'friends'],
  });
  takesLoadedAuthorNever(author);
}).types([11980, 'instantiations']);

// ============================================
// em.populate()
// ============================================

bench('em.populate() - result passed to Loaded<Author, Hint>', async () => {
  const populated = await em.populate(plainAuthor, ['books.publisher', 'books.tags', 'favouriteBook', 'friends']);
  takesLoadedAuthor(populated);
}).types([5102, 'instantiations']);
