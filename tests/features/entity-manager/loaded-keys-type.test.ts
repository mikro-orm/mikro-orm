import type { EagerProps, Loaded, Ref } from '@mikro-orm/core';

interface Publisher {
  id: number;
  name: string;
}

interface Author {
  id: number;
  publisher: Ref<Publisher>;
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
  publisher: Ref<Publisher>;
  [EagerProps]?: 'publisher';
}

test('without a populate hint only eager relations are loaded', () => {
  expectTypeOf<Loaded<Book>['publisher']>().toHaveProperty('$');
  expectTypeOf<Loaded<Book>['author']>().not.toHaveProperty('$');
  expectTypeOf<Loaded<Author>['publisher']>().not.toHaveProperty('$');
  expectTypeOf<Loaded<Author, string>['publisher']>().not.toHaveProperty('$');
});

test('a nested hint loads each segment and keeps eager relations', () => {
  type Result = Loaded<Book, 'author.publisher'>;
  expectTypeOf<Result['publisher']>().toHaveProperty('$');
  expectTypeOf<Result['author']['$']['publisher']>().toHaveProperty('$');
  expectTypeOf<Loaded<Book, 'author'>['author']['$']['publisher']>().not.toHaveProperty('$');
});

test('a wildcard loads all relations without dropping scalar fields', () => {
  type Result = Loaded<Book, '*'>;
  expectTypeOf<Result['author']['$']['publisher']>().toHaveProperty('$');
  expectTypeOf<Result['publisher']>().toHaveProperty('$');
  expectTypeOf<Result['title']>().toEqualTypeOf<string>();
});

test('a hint loads relations that exist only on some members of a union', () => {
  type Item = { kind: 'book'; author: Ref<Author> } | { kind: 'magazine'; publisher: Ref<Publisher> };
  type Magazine = Extract<Loaded<Item, 'publisher'>, { kind: 'magazine' }>;
  expectTypeOf<Extract<Magazine['publisher'], { $: unknown }>>().not.toBeNever();
});
