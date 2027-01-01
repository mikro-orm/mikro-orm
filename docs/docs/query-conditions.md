---
title: Query Conditions
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

When you want to make complex queries, you can easily end up with a lot of boilerplate code full of curly brackets:

```ts
const res = await orm.em.find(Author, {
  $and: [
    { id: { $in: [1, 2, 7] } },
    { id: { $nin: [3, 4] } },
    { id: { $gt: 5 } },
    { id: { $lt: 10 } },
    { id: { $gte: 7 } },
    { id: { $lte: 8 } },
    { id: { $ne: 9 } },
  ],
});
```

For AND condition with single field, you can also do this:

```ts
const res = await orm.em.find(Author, {
  id: {
    $in: [1, 2, 7],
    $nin: [3, 4],
    $gt: 5,
    $lt: 10,
    $gte: 7,
    $lte: 8,
    $ne: 9,
  },
});
```

There is also shortcut for `$in` - simply provide array as value, and it will be converted automatically:

```ts
const res = await orm.em.find(Author, { favouriteBook: [1, 2, 7] });
```

A `null` in the `$in` list also matches rows where the value is `null`, and a `null` in the `$nin` list excludes them.

On array properties (`type: 'string[]'` and other `ArrayType` columns), `$in` and `$nin` work like in MongoDB. A list of arrays matches whole arrays, so `{ tags: { $in: [['a', 'b'], ['c']] } }` finds rows whose `tags` equal `['a', 'b']` or `['c']`. A flat list matches any of the elements, so `{ tags: ['a', 'b'] }` finds rows whose `tags` contain `'a'` or `'b'`. SQL drivers support the flat list only on PostgreSQL (it maps to the `&&` operator) and throw elsewhere. Use `$eq` to match an exact array.

For primary key lookup, you can provide the array directly to `em.find()`:

```ts
const res = await orm.em.find(Author, [1, 2, 7]);
```

## List of supported operators

### Comparison

| operator       | name             | description                                                                                 |
| -------------- | ---------------- | ------------------------------------------------------------------------------------------- |
| `$eq`          | equals           | Matches values that are equal to a specified value.                                         |
| `$gt`          | greater          | Matches values that are greater than a specified value.                                     |
| `$gte`         | greater or equal | Matches values that are greater than or equal to a specified value.                         |
| `$in`          | contains         | Matches any of the values specified in an array.                                            |
| `$lt`          | lower            | Matches values that are less than a specified value.                                        |
| `$lte`         | lower or equal   | Matches values that are less than or equal to a specified value.                            |
| `$ne`          | not equal        | Matches all values that are not equal to a specified value.                                 |
| `$nin`         | not contains     | Matches none of the values specified in an array.                                           |
| `$all`         | all              | Matches collections (and mongo arrays) that contain all the values specified in an array.   |
| `$like`        | like             | Uses LIKE operator                                                                          |
| `$re`          | regexp           | Uses REGEXP operator. See info [below](#regular-expressions)                                |
| `$fulltext`    | full text        | A driver specific full text search function. See requirements [below](#full-text-searching) |
| `$ilike`       | ilike            | (postgres only)                                                                             |
| `$overlap`     | &&               | (postgres only)                                                                             |
| `$contains`    | @>               | (postgres only)                                                                             |
| `$contained`   | \<@              | (postgres only)                                                                             |
| `$hasKey`      | ?                | (postgres only)                                                                             |
| `$hasSomeKeys` | ?&#x7c;          | (postgres only)                                                                             |
| `$hasKeys`     | ?&               | (postgres only)                                                                             |

### Logical

| operator | description                                                                                             |
| -------- | ------------------------------------------------------------------------------------------------------- |
| `$and`   | Joins query clauses with a logical AND returns all documents that match the conditions of both clauses. |
| `$not`   | Inverts the effect of a query expression and returns documents that do not match the query expression.  |
| `$or`    | Joins query clauses with a logical OR returns all documents that match the conditions of either clause. |

### Collection

In addition to the regular operators that translate to a real SQL operator expression (e.g. `>=`), you can also use the following collection operators:

| operator | description                                                     |
| -------- | --------------------------------------------------------------- |
| `$some`  | Finds collections that have some record matching the condition. |
| `$none`  | Finds collections that have no records matching the condition.  |
| `$every` | Finds collections where every record is matching the condition. |
| `$size`  | Finds collections based on the number of related records.       |
| `$all`   | Finds collections that contain all of the given records.        |

This will be resolved as a subquery condition:

```ts
// finds all authors that have some book called `Foo`
const res1 = await em.find(Author, {
  books: { $some: { title: 'Foo' } },
});

// finds all authors that have no books called `Foo`
const res2 = await em.find(Author, {
  books: { $none: { title: 'Foo' } },
});

// finds all authors that have every book called `Foo`
const res3 = await em.find(Author, {
  books: { $every: { title: 'Foo' } },
});
```

The `$all` operator takes an array and requires every item to be present in the collection, each item being a primary key or a condition:

```ts
// finds all authors that have both a book called `Foo` and a book called `Bar`
const res = await em.find(Author, {
  books: { $all: [{ title: 'Foo' }, { title: 'Bar' }] },
});
```

An empty array matches nothing, mirroring the MongoDB behavior. On mongo, `$all` works on array properties too, while in SQL drivers it is supported only on collection properties - use `$contains` for array columns there.

The condition object can be also empty:

```ts
// finds all authors that have at least one book
const res1 = await em.find(Author, {
  books: { $some: {} },
});

// finds all authors that have no books
const res2 = await em.find(Author, {
  books: { $none: {} },
});
```

The `$size` operator allows filtering entities based on the count of related items. It accepts either a number for exact match or an object with comparison operators:

```ts
// finds all authors with no books
const res1 = await em.find(Author, {
  books: { $size: 0 },
});

// finds all authors with exactly 5 books
const res2 = await em.find(Author, {
  books: { $size: 5 },
});

// finds all authors with at least 3 books
const res3 = await em.find(Author, {
  books: { $size: { $gte: 3 } },
});

// finds all authors with between 1 and 5 books
const res4 = await em.find(Author, {
  books: { $size: { $gt: 0, $lte: 5 } },
});
```

### Collections as values

> Added in v7.3

A primary key or a relation can be compared with a `Collection` of the same entity. The collection does not have to be loaded, only its owner does:

```ts
const user = await em.findOneOrFail(User, 1);

await em.find(Workspace, { id: user.workspaces });
await em.find(Workspace, { $or: [{ id: { $in: ids } }, { id: user.workspaces }] });
await em.find(Workspace, { id: { $nin: user.workspaces } });
await em.find(Task, { workspace: user.workspaces });
await em.nativeUpdate(Task, { id: user.tasks }, { archived: true });
```

Plain value and `$eq` work the same as `$in`, `$ne` works the same as `$nin`. Use `{ $in: collection }` on the top level for entities with a composite primary key. The collection is type-checked, so `{ id: user.tasks }` is an error when querying `Workspace`.

| Collection | SQL | MongoDB |
|---|---|---|
| loaded | `id in (1, 2)` | `{ _id: { $in: [1, 2] } }` |
| 1:M | `owner_id = 1` | `{ owner: 1 }` |
| M:N, owning side | `id in (select workspace_id from user_workspaces where user_id = 1)` | `{ _id: { $in: [1, 2] } }`, the ids are part of the owner |
| M:N, inverse side | same as the owning side | `{ workspaces: 1 }` |

Conditions on relations, negated conditions and relations with `where` use a sub-query in SQL for 1:M too.

- A loaded collection is used as is, the condition compares only the items it holds. See [below](#collections-loaded-with-a-condition) for what that means for collections loaded with a custom `where`.
- A collection with unflushed changes is resolved from the database, so the changes are not reflected, and neither is any `where` it was loaded with.
- The `where` option of the relation is always respected. [Filters](./filters.md) apply to the queried entity as usual, but not to the sub-query, the same as with other conditions on relations.
- The owner needs a primary key, a `ValidationError` is thrown otherwise. References created via `em.getReference()` have no collections, so load the owner first.
- MongoDB has no sub-queries, so `{ workspace: user.workspaces }` works only when the ids are known: with a loaded collection, or the owning side of M:N. Other collections need to be loaded first, a `ValidationError` tells you when.
- Collections of entities with a composite primary key need to be loaded first in MS SQL Server and Oracle, unless the 1:M shortcut above applies.

#### Collections loaded with a condition

When only some of the items were loaded, e.g. via `init({ where })`, `matching({ store: true })`, `populateWhere`, a populate `limit` or [filters](./filters.md), the condition respects that and works with those items only. Be careful with `$nin` and `$ne`, as they also match the items that are in the relation but were not loaded:

```ts
// the user is in workspaces 1 and 2, but only the first one is loaded
await user.workspaces.init({ where: { name: 'first' } });

await em.find(Workspace, { id: user.workspaces }); // only workspace 1
await em.find(Workspace, { id: { $nin: user.workspaces } }); // includes workspace 2
```

To work with the whole relation regardless of what is loaded, use `collection.asQuery()`. It is a value for query conditions, accepted in the same places as the collection, and it behaves as if the collection was not loaded:

```ts
await em.find(Workspace, { id: { $nin: user.workspaces.asQuery() } }); // neither workspace 1 nor 2
await em.find(Task, { workspace: user.workspaces.asQuery() });
```

There is no additional query and nothing is loaded, the sub-query (or a condition on the owner) becomes part of the query it is used in. The collection stays as is, including its items and unflushed changes, and other collections in the same condition are not affected. The `where` option from the definition of the relation still applies, the one used to load the collection does not.

MongoDB has no sub-queries, so some conditions throw a `ValidationError` there:

- The owning side of M:N needs the ids stored in the owner. They are usually known even when only some of the items are loaded, reload the owner via `em.refresh(user)` if not, e.g. when it was loaded without the property.
- Conditions on relations, like `{ workspace: user.workspaces.asQuery() }`, work only for the owning side of M:N. For other relations, load the whole collection via `init()` and use it without `asQuery()`. The same applies to `$nin` with a 1:M relation that is polymorphic or has a `where`, and to composite primary keys in MS SQL Server and Oracle.

You can also use a condition on the other side of the relation, e.g. `{ users: user }`. Unlike `asQuery()`, it does not know about the collection, so the `where` option of `User.workspaces` is ignored.

## Regular Expressions

The `$re` operator takes a string as input value, and by default uses the case-sensitive operator. If you would like to use a `RegExp` object, i.e. to be able to set flags, then search directly on the field name without using the operator:

```ts
const res = await em.find(Painter, {
  lastName: /m[oa]net/i, // or `new RegExp('m[oa]net', 'i')`
});
```

## Full text searching

Full-text search refers to searching some text inside extensive text data stored and returning results that contain some or all of the words from the query. In contrast, traditional search would return exact matches.

The implementation and requirements differs per driver so it's important that fields are set up correctly.

### PostgreSQL

PostgreSQL allows to execute queries (pg-query) on the type pg-vector. The pg-vector type can be a column (more performant) or be created in the query (no excess columns in the database). When using a column, advanced functionality such as [a custom `regconfig` or `setweight`](https://www.postgresql.org/docs/current/textsearch-controls.html) (the default `regconfig` is `simple`) is also supported.

Refer to the [PostgreSQL documentation](https://www.postgresql.org/docs/current/functions-textsearch.html) for possible queries.

<Tabs
groupId="postgres-full-text"
defaultValue="as-column"
values={[
{label: 'Using a column', value: 'as-column'},
{label: 'Using an index', value: 'in-query'},
]
}>
<TabItem value="as-column">

```ts title="./entities/Book.ts"
import { FullTextType, WeightedFullTextValue } from '@mikro-orm/postgresql';

@Entity()
export class Book {
  @Property()
  title!: string;

  // example when using default settings
  @Index({ type: 'fulltext' })
  @Property({ type: FullTextType, onUpdate: book => book.title })
  searchableTitle!: string;

  // example when using a custom regconfig
  @Index({ type: 'fulltext' })
  @Property({ type: new FullTextType('english'), onUpdate: book => book.title })
  searchableTitle!: string;

  // example when using weights
  @Index({ type: 'fulltext' })
  @Property({ type: FullTextType, onUpdate: book => ({ A: book.title, B: book.description }) })
  searchableTitle!: WeightedFullTextValue;
}
```

And to find results: `repository.findOne({ searchableTitle: { $fulltext: 'query' } })`.

  </TabItem>
  <TabItem value="in-query">

```ts title="./entities/Book.ts"
@Entity()
export class Book {
  @Index({ type: 'fulltext' })
  @Property()
  title!: string;
}
```

And to find results: `repository.findOne({ title: { $fulltext: 'query' } })`

  </TabItem>
</Tabs>

### MySQL, MariaDB

MySQL and MariaDB allow full text searches on all columns with a fulltext index.

Refer to the [MySQL documentation](https://dev.mysql.com/doc/refman/8.0/en/fulltext-boolean.html) or [MariaDB documentation](https://mariadb.com/kb/en/full-text-index-overview/#in-boolean-mode) for possible queries.

```ts title="./entities/Book.ts"
@Entity()
export class Book {
  @Index({ type: 'fulltext' })
  @Property()
  title!: string;
}
```

And to find results: `repository.findOne({ title: { $fulltext: 'query' } })`

### MongoDB

MongoDB allows full text searches on all columns with a text index. However, when executing a full text search, it selects matches based on all fields with a text index: it's only possible to add one query and only on the top-level of the query object. Refer to the [MongoDB documentation](https://www.mongodb.com/docs/manual/reference/operator/query/text/#behavior) for more information on this behavior.

Refer to the [MongoDB documentation](https://www.mongodb.com/docs/manual/reference/operator/query/text/#definition) for possible queries.

```ts title="./entities/Book.ts"
@Entity()
export class Book {
  @Index({ type: 'fulltext' })
  @Property()
  title!: string;
}
```

### SQLite

In SQLite, full text searches can only be executed on [FTS5 virtual tables](https://www.sqlite.org/fts5.html#overview_of_fts5). MikroORM can't create this table, and has to be done [manually](https://www.sqlite.org/fts5.html#fts5_table_creation_and_initialization). Simple tables can be created with this query:

`CREATE VIRTUAL TABLE <table name> USING fts5(<column1>, <column2>, ...);`

Afterwards an entity can create normally for the structure of this table. The `@Index` is not necessary for full text searches in SQLite.

Refer to the [SQLite documentation](https://www.sqlite.org/fts5.html#full_text_query_syntax) for possible queries.

```ts title="./entities/Book.ts"
@Entity()
export class Book {
  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;
}
```

And to find results: `repository.findOne({ title: { $fulltext: 'query' } })`
