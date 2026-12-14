#!/usr/bin/env -S node --import=tsx

import { bench } from '@ark/attest';
import type { EntityManager, Opt, Ref } from '@mikro-orm/core';

declare class Author {
  id: number;
  name: string;
}

declare class Book {
  id: number;
  title: string;
  author: Ref<Author>;
  isbn: string;
  language: string;
  price: number;
  published: Date;
  inStock: Opt<boolean>;
  metadata: Opt<unknown>;
}

declare const em: EntityManager;
declare const book: Book;

bench('em.create() with scalar fields and a relation id', () => {
  return em.create(Book, {
    title: 'Dune',
    author: 1,
    isbn: '9780441172719',
    language: 'en',
    price: 12,
    published: new Date(),
  });
}).types([3824, 'instantiations']);

bench('em.create() with a nested entity', () => {
  return em.create(Book, {
    title: 'Dune',
    author: { name: 'Frank Herbert' },
    isbn: '9780441172719',
    language: 'en',
    price: 12,
    published: new Date(),
  });
}).types([4118, 'instantiations']);

bench('em.assign() with scalar fields and a relation id', () => {
  return em.assign(book, { price: 12, inStock: true, author: 1, title: 'Dune' });
}).types([3747, 'instantiations']);
