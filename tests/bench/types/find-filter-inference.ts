#!/usr/bin/env -S node --import=tsx

import { bench } from '@ark/attest';
import type { EntityManager, Ref } from '@mikro-orm/core';

declare class Publisher {
  id: number;
  name: string;
}

declare class Book {
  id: number;
  publisher: Ref<Publisher>;
  title: string;
  author: string;
  language: string;
  genre: string;
  isbn: string;
  format: string;
  edition: string;
  series: string;
}

declare const em: EntityManager;

bench('em.find() with one scalar filter', () => {
  return em.find(Book, { title: 'Dune' });
}).types([1896, 'instantiations']);

bench('em.find() with eight scalar filters', () => {
  return em.find(Book, {
    title: 'Dune',
    author: 'Frank Herbert',
    language: 'en',
    genre: 'science fiction',
    isbn: '9780441172719',
    format: 'paperback',
    edition: 'first',
    series: 'Dune',
  });
}).types([3205, 'instantiations']);

bench('em.find() with a nested filter and a scalar operator', () => {
  return em.find(Book, { publisher: { name: 'Ace' }, title: { $like: 'Dune%' } });
}).types([2802, 'instantiations']);
