import type { Collection, FilterObject, IndexFilterQuery, IndexHints, Ref } from '@mikro-orm/core';

interface Author {
  id: number;
  name: string;
  books: Collection<Book>;
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
  genre: 'fiction' | 'biography';
  labels: string[];
  [IndexHints]?: { by_title: 'title' };
}

test('scalar operators keep the property type and accept scalar array candidates', () => {
  expectTypeOf<{ genre: { $in: ['fiction'] } }>().toExtend<FilterObject<Book>>();
  expectTypeOf<{ genre: { $in: ['other'] } }>().not.toExtend<FilterObject<Book>>();
  expectTypeOf<{ labels: { $in: [['classic']] } }>().toExtend<FilterObject<Book>>();
  expectTypeOf<{ id: { $gt: string } }>().not.toExtend<FilterObject<Book>>();
});

test('nested and indexed filters keep their own keys', () => {
  expectTypeOf<{ author: { name: string } }>().toExtend<FilterObject<Book>>();
  expectTypeOf<{ author: { name: number } }>().not.toExtend<FilterObject<Book>>();
  expectTypeOf<{ books: { $some: { title: string } } }>().toExtend<FilterObject<Author>>();
  expectTypeOf<{ books: { $some: { title: number } } }>().not.toExtend<FilterObject<Author>>();
  expectTypeOf<{ title: string }>().toExtend<IndexFilterQuery<Book, 'by_title'>>();
  expectTypeOf<{ genre: 'fiction' }>().not.toExtend<IndexFilterQuery<Book, 'by_title'>>();
});

test('a shared key can filter by the value from either union member', () => {
  type Item = { id: string; code: number } | { id: number; code: string };
  expectTypeOf<{ code: string }>().toExtend<FilterObject<Item>>();
  expectTypeOf<{ code: number }>().toExtend<FilterObject<Item>>();
  expectTypeOf<{ code: boolean }>().not.toExtend<FilterObject<Item>>();
});
