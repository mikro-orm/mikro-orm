---
title: Virtual Entities
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

Virtual entities don't represent any database table. Instead, they dynamically resolve to an SQL query (or an aggregation in MongoDB), allowing to map any kind of results onto an entity. Such entities are meant for read purposes, they don't have a primary key and therefore cannot be tracked for changes.

> If you need actual database views that are created and managed by the schema generator, see [View Entities](./view-entities.md) instead. View entities create `CREATE VIEW` statements and are tracked in migrations, while virtual entities evaluate their expression at query time.

> Virtual entities can contain scalar properties as well as to-one relations (M:1 and 1:1 owners). Such relations are always populated via `select-in` strategy.

To define a virtual entity, provide an `expression`, either as a string (SQL query):

> You need to use the virtual column names based on current naming strategy. Note the `authorName` property being represented as `author_name` column.

<Tabs
  groupId="entity-def"
  defaultValue="define-entity-class"
  values={[
    {label: 'defineEntity + class', value: 'define-entity-class'},
    {label: 'defineEntity', value: 'define-entity'},
    {label: 'reflect-metadata', value: 'reflect-metadata'},
    {label: 'ts-morph', value: 'ts-morph'},
]
  }
>
  <TabItem value="define-entity-class">

```ts title="./entities/BookWithAuthor.ts"
import { defineEntity, p } from '@mikro-orm/core';

const BookWithAuthorSchema = defineEntity({
  name: 'BookWithAuthor',
  expression: `
    select b.title, a.name as author_name,
    (
      select group_concat(distinct t.name)
      from book b 
      join tags_ordered bt on bt.book_id = b.id
      join book_tag t on t.id = bt.book_tag_id
      where b.author_id = a.id
      group by b.author_id
    ) as tags
    from author a
    group by a.id
  `,
  properties: {
    title: p.string(),
    authorName: p.string(),
    tags: p.type('string[]').$type<string[]>(),
  },
});

export class BookWithAuthor extends BookWithAuthorSchema.class {}
BookWithAuthorSchema.setClass(BookWithAuthor);
```

  </TabItem>

  <TabItem value="define-entity">

```ts title="./entities/BookWithAuthor.ts"
import { type InferEntity, defineEntity, p } from '@mikro-orm/core';

export const BookWithAuthor = defineEntity({
  name: 'BookWithAuthor',
  expression: `
    select b.title, a.name as author_name,
    (
      select group_concat(distinct t.name)
      from book b 
      join tags_ordered bt on bt.book_id = b.id
      join book_tag t on t.id = bt.book_tag_id
      where b.author_id = a.id
      group by b.author_id
    ) as tags
    from author a
    group by a.id
  `,
  properties: {
    title: p.string(),
    authorName: p.string(),
    tags: p.type('string[]').$type<string[]>(),
  },
});

export type IBookWithAuthor = InferEntity<typeof BookWithAuthor>;
```

  </TabItem>
  <TabItem value="reflect-metadata">

```ts title="./entities/BookWithAuthor.ts"
@Entity({
  expression: `
    select b.title, a.name as author_name,
    (
      select group_concat(distinct t.name)
      from book b 
      join tags_ordered bt on bt.book_id = b.id
      join book_tag t on t.id = bt.book_tag_id
      where b.author_id = a.id
      group by b.author_id
    ) as tags
    from author a
    group by a.id
  `
})
export class BookWithAuthor {

  @Property()
  title!: string;

  @Property()
  authorName!: string;

  @Property()
  tags!: string[];

}
```

  </TabItem>
  <TabItem value="ts-morph">

```ts title="./entities/BookWithAuthor.ts"
@Entity({
  expression: `
    select b.title, a.name as author_name,
    (
      select group_concat(distinct t.name)
      from book b 
      join tags_ordered bt on bt.book_id = b.id
      join book_tag t on t.id = bt.book_tag_id
      where b.author_id = a.id
      group by b.author_id
    ) as tags
    from author a
    group by a.id
  `
})
export class BookWithAuthor {

  @Property()
  title!: string;

  @Property()
  authorName!: string;

  @Property()
  tags!: string[];

}
```

  </TabItem>
</Tabs>

Or as a callback:

<Tabs
  groupId="entity-def"
  defaultValue="define-entity-class"
  values={[
    {label: 'defineEntity + class', value: 'define-entity-class'},
    {label: 'defineEntity', value: 'define-entity'},
    {label: 'reflect-metadata', value: 'reflect-metadata'},
    {label: 'ts-morph', value: 'ts-morph'},
]
  }
>
  <TabItem value="define-entity-class">

```ts title="./entities/BookWithAuthor.ts"
const BookWithAuthorSchema = defineEntity({
  name: 'BookWithAuthor',
  expression: (em: EntityManager) => {
    return em.createQueryBuilder(Book, 'b')
      .select(['b.title', 'a.name as author_name', 'group_concat(t.name) as tags'])
      .join('b.author', 'a')
      .join('b.tags', 't')
      .groupBy('b.id');
  },
  properties: {
    title: p.string(),
    authorName: p.string(),
    tags: p.type('string[]').$type<string[]>(),
  },
});

export class BookWithAuthor extends BookWithAuthorSchema.class {}
BookWithAuthorSchema.setClass(BookWithAuthor);
```

  </TabItem>

  <TabItem value="define-entity">

```ts title="./entities/BookWithAuthor.ts"
export const BookWithAuthor = defineEntity({
  name: 'BookWithAuthor',
  expression: (em: EntityManager) => {
    return em.createQueryBuilder(Book, 'b')
      .select(['b.title', 'a.name as author_name', 'group_concat(t.name) as tags'])
      .join('b.author', 'a')
      .join('b.tags', 't')
      .groupBy('b.id');
  },
  properties: {
    title: p.string(),
    authorName: p.string(),
    tags: p.type('string[]').$type<string[]>(),
  },
});
```

  </TabItem>
  <TabItem value="reflect-metadata">

```ts title="./entities/BookWithAuthor.ts"
@Entity({
  expression: (em: EntityManager) => {
    return em.createQueryBuilder(Book, 'b')
      .select(['b.title', 'a.name as author_name', 'group_concat(t.name) as tags'])
      .join('b.author', 'a')
      .join('b.tags', 't')
      .groupBy('b.id');
  },
})
export class BookWithAuthor {

  @Property()
  title!: string;

  @Property()
  authorName!: string;

  @Property()
  tags!: string[];

}
```

  </TabItem>
  <TabItem value="ts-morph">

```ts title="./entities/BookWithAuthor.ts"
@Entity({
  expression: (em: EntityManager) => {
    return em.createQueryBuilder(Book, 'b')
      .select(['b.title', 'a.name as author_name', 'group_concat(t.name) as tags'])
      .join('b.author', 'a')
      .join('b.tags', 't')
      .groupBy('b.id');
  },
})
export class BookWithAuthor {

  @Property()
  title!: string;

  @Property()
  authorName!: string;

  @Property()
  tags!: string[];

}
```

  </TabItem>
</Tabs>

In MongoDB, you can use aggregations, although it is not very ergonomic due to their nature. Following example is a rough equivalent of the previous SQL ones.

> The `where` query as well as the options like `orderBy`, `limit` and `offset` needs to be explicitly handled in your pipeline.

```ts
@Entity({
  expression: (em: EntityManager, where, options) => {
    const $sort = { ...options.orderBy } as Dictionary;
    $sort._id = 1;
    const pipeline: Dictionary[] = [
      { $project: { _id: 0, title: 1, author: 1 } },
      { $sort },
      { $match: where ?? {} },
      { $lookup: { from: 'author', localField: 'author', foreignField: '_id', as: 'author', pipeline: [{ $project: { name: 1 } }] } },
      { $unwind: '$author' },
      { $set: { authorName: '$author.name' } },
      { $unset: ['author'] },
    ];

    if (options.offset != null) {
      pipeline.push({ $skip: options.offset });
    }

    if (options.limit != null) {
      pipeline.push({ $limit: options.limit });
    }

    return em.aggregate(Book, pipeline);
  },
})
export class BookWithAuthor {

  @Property()
  title!: string;

  @Property()
  authorName!: string;

}
```

## Input parameters

Sometimes the `expression` callback needs an input that is not part of the result, for example a value matched before grouping. Such input does not belong to the `where` query, which describes the resulting entity and in SQL is also applied to the outer query. Pass it via the `params` option instead, the callback receives it as `options.params`.

Annotate the `options` argument of the callback with the `ExpressionOptions` type to declare the parameters. With `defineEntity`, they are inferred from there. With decorators or `EntitySchema`, you also need to declare them on the entity type via the `ExpressionParams` symbol, as the callback cannot change the type of the class.

<Tabs
  groupId="entity-def"
  defaultValue="define-entity"
  values={[
    {label: 'defineEntity', value: 'define-entity'},
    {label: 'reflect-metadata', value: 'reflect-metadata'},
    {label: 'ts-morph', value: 'ts-morph'},
]
  }
>
  <TabItem value="define-entity">

```ts title="./entities/Publisher.ts"
import { defineEntity, p, type EntityManager, type ExpressionOptions } from '@mikro-orm/mongodb';

export const Publisher = defineEntity({
  name: 'Publisher',
  expression: (em: EntityManager, where, { params }: ExpressionOptions<{ genre: string }>) => {
    return em.aggregate(Book, [
      { $match: params ? { genre: params.genre } : {} },
      { $group: { _id: '$user' } },
      { $lookup: { from: 'user', localField: '_id', foreignField: '_id', as: 'publisher' } },
      { $unwind: '$publisher' },
      { $replaceRoot: { newRoot: '$publisher' } },
      { $match: where },
    ]);
  },
  properties: {
    name: p.string(),
  },
});
```

  </TabItem>
  <TabItem value="reflect-metadata">

```ts title="./entities/Publisher.ts"
import { ExpressionParams, type EntityManager, type ExpressionOptions } from '@mikro-orm/mongodb';

@Entity({
  expression: (em: EntityManager, where, { params }: ExpressionOptions<{ genre: string }>) => {
    return em.aggregate(Book, [
      { $match: params ? { genre: params.genre } : {} },
      { $group: { _id: '$user' } },
      { $lookup: { from: 'user', localField: '_id', foreignField: '_id', as: 'publisher' } },
      { $unwind: '$publisher' },
      { $replaceRoot: { newRoot: '$publisher' } },
      { $match: where },
    ]);
  },
})
export class Publisher {

  [ExpressionParams]?: { genre: string };

  @Property()
  name!: string;

}
```

  </TabItem>
  <TabItem value="ts-morph">

```ts title="./entities/Publisher.ts"
import { ExpressionParams, type EntityManager, type ExpressionOptions } from '@mikro-orm/mongodb';

@Entity({
  expression: (em: EntityManager, where, { params }: ExpressionOptions<{ genre: string }>) => {
    return em.aggregate(Book, [
      { $match: params ? { genre: params.genre } : {} },
      { $group: { _id: '$user' } },
      { $lookup: { from: 'user', localField: '_id', foreignField: '_id', as: 'publisher' } },
      { $unwind: '$publisher' },
      { $replaceRoot: { newRoot: '$publisher' } },
      { $match: where },
    ]);
  },
})
export class Publisher {

  [ExpressionParams]?: { genre: string };

  @Property()
  name!: string;

}
```

  </TabItem>
</Tabs>

```ts
const publishers = await em.find(Publisher, {}, { params: { genre: 'non-fiction' } });
```

The `params` option works the same in SQL drivers, and in all the methods that support virtual entities, e.g. `em.findOne()`, `em.count()` or `em.stream()`. Note that `em.count()` and `em.findAndCount()` are not supported for virtual entities in MongoDB, with or without parameters. The values are part of the [result cache](./caching.md) key. Passing `params` to an entity that does not declare any is a type error.

The caller can always omit the `params` option as a whole, even if it has required keys, so `options.params` can be `undefined` in the callback. Provide a fallback as above, or throw an error if there is no reasonable one. The values are passed as they are, without any validation or conversion. If you build a raw SQL string in the callback, never interpolate them, use the `QueryBuilder` or the [`raw()` helper](./raw-queries.md) with parameters.

> If the column is returned from the expression, you don't need parameters. Define it as a [hidden property](./serializing.md) (e.g. `p.integer().hidden()`), then you can filter and order by it.

> Parameters are not passed down when populating relations, and they are not available in [view entities](./view-entities.md), as their expression is evaluated when the schema is created. Use a virtual entity if you need runtime input.
