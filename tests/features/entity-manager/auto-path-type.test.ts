import type { AutoPath, Collection, Ref } from '@mikro-orm/core';

interface Author {
  id: number;
  name: string;
  books: Collection<Book>;
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
}

test('an empty path suggests keys, relation references and extra hints', () => {
  expectTypeOf<AutoPath<Book, '', '*' | '$infer'>>().toEqualTypeOf<
    'id' | 'title' | 'author' | 'author:ref' | '*' | '$infer'
  >();
});

test('only relation paths suggest continuing with a dot', () => {
  expectTypeOf<AutoPath<Book, 'author'>>().toEqualTypeOf<'author' | 'author.'>();
  expectTypeOf<AutoPath<Book, 'title'>>().toEqualTypeOf<'title'>();
  expectTypeOf<AutoPath<Book, 'author.'>>().toEqualTypeOf<
    'author.id' | 'author.name' | 'author.books' | 'author.books:ref'
  >();
});

test('nested paths use the related entity keys at each step', () => {
  expectTypeOf<AutoPath<Author, 'books.author.name'>>().toEqualTypeOf<'books.author.name'>();
  expectTypeOf<AutoPath<Book, 'unknown.name'>>().toBeNever();
  expectTypeOf<'author.title'>().not.toExtend<AutoPath<Book, 'author.title'>>();
});
