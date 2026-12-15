import type { EntityData, Opt, Ref, RequiredEntityData, RequiredNullable } from '@mikro-orm/core';

interface Author {
  id: number;
  name: string;
}

interface Book {
  id: number;
  title: string;
  author: Ref<Author>;
  price: Opt<number>;
  metadata: Opt<unknown>;
}

test('creation requires the title and accepts a relation id or nested data', () => {
  expectTypeOf<{ title: string; author: number }>().toExtend<RequiredEntityData<Book>>();
  expectTypeOf<{ title: string; author: { name: string } }>().toExtend<RequiredEntityData<Book>>();
  expectTypeOf<{ title: string; author: { name: number } }>().not.toExtend<RequiredEntityData<Book>>();
  expectTypeOf<{ author: number }>().not.toExtend<RequiredEntityData<Book>>();
});

test('Opt<unknown> accepts any value without widening other optional properties', () => {
  expectTypeOf<RequiredEntityData<Book>['metadata']>().toBeUnknown();
  expectTypeOf<EntityData<Book>['metadata']>().toBeUnknown();
  expectTypeOf<string>().not.toExtend<RequiredEntityData<Book>['price']>();
  expectTypeOf<string>().not.toExtend<EntityData<Book>['price']>();
});

test('nullable assignments and required nullable properties stay distinct', () => {
  type WithRating = { rating: RequiredNullable<number> };
  expectTypeOf<{ title: null; author: number }>().toExtend<EntityData<Book>>();
  expectTypeOf<{ author: string }>().not.toExtend<EntityData<Book>>();
  expectTypeOf<{ rating: null }>().toExtend<RequiredEntityData<WithRating>>();
  expectTypeOf<{}>().not.toExtend<RequiredEntityData<WithRating>>();
});
