---
title: Encrypted Properties
sidebar_label: Encryption
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

MikroORM can encrypt the value of a property before it is sent to the database, and decrypt it when the entity is loaded. The encryption happens in your application, so the database, its backups, replicas and query logs only ever see the ciphertext, and the keys never leave the application. It is available with every driver, including MongoDB and SQLite. The few differences between them are noted below.

Values are encrypted with AES-256-GCM, which also authenticates them: a stored value that was modified, or copied from another column, fails to decrypt (see [what a value is bound to](#what-a-value-is-bound-to)). To query an encrypted property, you can maintain a [blind index](#querying-with-a-blind-index) next to it.

## Setup

First generate a key. Each key has 256 bits and can be provided as a base64 or hex encoded string, or as a `Uint8Array`:

```sh
npx mikro-orm encryption:generate-key
```

Then provide it in the ORM config, indexed by a key identifier of your choice. The identifier is stored with every encrypted value, so the ORM knows which key to decrypt it with:

```ts
await MikroORM.init({
  encryption: {
    keys: { 1: process.env.ENCRYPTION_KEY },
  },
});
```

Keep the keys out of your codebase and out of the database. The `keys` option also accepts a function, which can be async, e.g. to fetch the keys from a secret manager:

```ts
await MikroORM.init({
  encryption: {
    keys: async () => ({ 1: await secrets.get('orm-encryption-key') }),
  },
});
```

`MikroORM.init()` resolves the keys for you. If you create the ORM synchronously via its constructor and use an async function, call `await orm.encryption.loadKeys()` before working with the entities.

## Defining encrypted properties

Mark a property with the `encrypted` option:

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

```ts
import { defineEntity, p } from '@mikro-orm/core';

const UserSchema = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    ssn: p.string().encrypted(),
    salary: p.float().encrypted().nullable(),
    preferences: p.json<Preferences>().encrypted().nullable(),
  },
});

export class User extends UserSchema.class {}
UserSchema.setClass(User);
```

  </TabItem>
  <TabItem value="define-entity">

```ts
import { type InferEntity, defineEntity, p } from '@mikro-orm/core';

export const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    ssn: p.string().encrypted(),
    salary: p.float().encrypted().nullable(),
    preferences: p.json<Preferences>().encrypted().nullable(),
  },
});

export type IUser = InferEntity<typeof User>;
```

  </TabItem>
  <TabItem value="reflect-metadata">

```ts
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity()
export class User {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property({ encrypted: true })
  ssn!: string;

  @Property({ encrypted: true, nullable: true })
  salary?: number;

  @Property({ type: 'json', encrypted: true, nullable: true })
  preferences?: Preferences;

}
```

  </TabItem>
  <TabItem value="ts-morph">

```ts
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';

@Entity()
export class User {

  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property({ encrypted: true })
  ssn!: string;

  @Property({ encrypted: true })
  salary?: number;

  @Property({ type: 'json', encrypted: true })
  preferences?: Preferences;

}
```

  </TabItem>
</Tabs>

The same option is available in `EntitySchema`, e.g. `ssn: { type: 'string', encrypted: true }`.

Nothing changes in how you work with the entity. The property keeps its type, and the value is encrypted when it is written and decrypted when it is read:

```ts
const user = em.create(User, { name: 'Jon', ssn: '123-45-6789', salary: 1000 });
await em.flush();

const loaded = await em.fork().findOneOrFail(User, user.id);
console.log(loaded.ssn); // '123-45-6789'
console.log(loaded.salary); // 1000
```

Scalar properties of any type can be encrypted, including numbers, dates, JSON, arrays, enums, buffers and properties with a [custom type](./custom-types.md), as well as properties of inline [embeddables](./embeddables.md). The column is always created as `text` (`longtext` on MySQL and MariaDB, `nvarchar(max)` on MS SQL Server, `clob` on Oracle), regardless of the property type, as it holds the ciphertext:

```
enc:v1:1:xIVKTPpW0sZdg2qDxb2Cs6c36nf7VRTfzfk7SdU96iyT4M94Doko
```

An unchanged value keeps its ciphertext, so loading an entity and flushing it does not produce any update query. A changed value is encrypted again with a new random IV.

The following cannot be encrypted: primary keys, relations, versioning and concurrency check properties, generated columns, properties with a database default or a check constraint, and properties of embeddables stored as JSON (`object: true` or `array: true`), whose values are out of reach for conditions, indexes and re-encryption.

A column shared by several definitions has to be encrypted in all of them or in none. This applies to a property declared with the same name in the entities of one [single table inheritance](./inheritance-mapping.md) hierarchy, or in the variants of a polymorphic embeddable.

:::caution

Encryption protects the data at rest. The decrypted values are regular values of your entities, so they will be part of the serialized form, unless you mark the property as [hidden](./serializing.md#hidden-properties).

:::

## Querying with a blind index

Encrypting the same value twice gives a different ciphertext, which is what you want for confidentiality, but it also means the database cannot compare the values. To be able to search by an encrypted property, enable its blind index:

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

```ts
email: p.string().encrypted({ blindIndex: true }).unique(),
```

  </TabItem>
  <TabItem value="define-entity">

```ts
email: p.string().encrypted({ blindIndex: true }).unique(),
```

  </TabItem>
  <TabItem value="reflect-metadata">

```ts
@Property({ encrypted: { blindIndex: true }, unique: true })
email!: string;
```

  </TabItem>
  <TabItem value="ts-morph">

```ts
@Property({ encrypted: { blindIndex: true }, unique: true })
email!: string;
```

  </TabItem>
</Tabs>

The ORM then maintains a second column (`email_blind_index` here), which holds a keyed hash (HMAC-SHA256) of the value. Conditions on the property are transparently rewritten to use it:

```ts
const user = await em.findOne(User, { email: 'jon@snow.com' });
const users = await em.find(User, { email: { $in: ['jon@snow.com', 'arya@stark.com'] } });
const others = await em.find(User, { email: { $ne: 'jon@snow.com' } });
```

```sql
select ... from `user` as `u0` where `u0`.`email_blind_index` = '3d1d0efc36e152ff...' limit 1
```

This works everywhere a condition is accepted, including the `QueryBuilder`, nested conditions on relations and embeddables, filters, `em.nativeUpdate()` and `em.upsert()`.

Indexes and unique constraints defined on an encrypted property (via the `unique` and `index` options, or via entity-level `indexes` and `uniques`) are created on the blind index column, since indexing the ciphertext would be of no use.

A hash can only tell whether two values are the same, so:

- Only the equality operators are supported: `$eq`, `$ne`, `$in`, `$nin` and comparing with `null`. Using any other operator (`$like`, `$gt`, ...), or ordering by an encrypted property, throws an error. So does querying a property that has no blind index, other than comparing it with `null`.
- Equal values have equal blind indexes. Anyone with read access to the database can tell which rows share a value, and how common each value is. Do not enable the blind index for properties with only a few possible values (a boolean flag, a small enum) if that would reveal too much.

### Normalizing the value

Use the `normalize` option to adjust the value before it is hashed, e.g. to make the lookups case-insensitive. The stored value is not affected:

```ts
email: p.string().encrypted({
  blindIndex: { normalize: (email: string) => email.trim().toLowerCase() },
}),
```

After changing the `normalize` function, recompute the existing blind indexes via `orm.encryption.reencrypt({ force: true })`.

### Column name

The column name is derived from the property name suffixed with `BlindIndex` via the naming strategy. To use a different one, set the `fieldName` option:

```ts
email: p.string().encrypted({ blindIndex: { fieldName: 'email_hash' } }),
```

## Encrypting existing data

To encrypt a property that already holds data, enable the `allowPlaintext` option. With it, values that are not encrypted yet are returned as they are, and the blind index column is created as nullable:

```ts
await MikroORM.init({
  encryption: {
    keys: { 1: process.env.ENCRYPTION_KEY },
    allowPlaintext: true,
  },
});
```

1. Add the `encrypted` option to the property, enable `allowPlaintext`, and create and run a migration. It changes the column type to the one used for encrypted values and adds the blind index column.
2. Deploy the application. From now on, all new and updated values are encrypted.
3. Encrypt the remaining rows via `npx mikro-orm encryption:reencrypt` (or `orm.encryption.reencrypt()`).
4. Remove `allowPlaintext`, and create and run a migration that makes the blind index column required.

Reading, writing and querying keep working throughout. Until the third step is finished, a condition on a property with a blind index also matches the rows that are not encrypted yet, by comparing the column with the value itself:

```sql
select ... from `user` as `u0`
where (`u0`.`email_blind_index` = '3d1d0efc36e152ff...' and `u0`.`email_blind_index` is not null)
   or (`u0`.`email_blind_index` is null and `u0`.`email` = 'jon@snow.com')
```

This covers the equality operators with string and numeric values. It is not available on Oracle, where a `clob` column cannot be compared, so there the rows are found once they are encrypted. Note that such a query carries the plain value, so it can show up in the query log until the data are encrypted.

An entity loaded with a value that is not encrypted yet gets it encrypted the next time it is flushed.

If the column holds values encrypted by your own [custom type](./custom-types.md), decrypt them in a migration first, or rewrite them with a script that uses `orm.encryption.encrypt()` and `orm.encryption.blindIndex()`.

:::caution Limits of encrypting existing data

- **Uniqueness is not enforced between the two forms.** The unique index moves to the blind index column, which is empty for the rows that are not encrypted yet. Until they are, inserting a value such a row already holds succeeds, and `em.upsert()` matching on that value inserts a second row instead of updating the existing one. Finish the third step before relying on the constraint, or avoid such writes meanwhile.
- **Binary columns** (`bytea`, `varbinary`, `blob`) cannot be converted in place, the change of the column type does not keep their content readable. Add a new encrypted property instead, copy the values over with a script, and drop the old column.
- **Oracle** cannot change a `varchar2` column to a `clob` (`ORA-22858`), so the generated migration fails there. Add a new column, copy the data and rename it by hand. Lookups of the rows that are not encrypted yet are not available on Oracle either, as described above.
- **MS SQL Server** needs the indexes of a column to be dropped before it is made required, so the last step fails for a property with an index on its blind index in versions where the schema generator does not do that yet.

:::

## Rotating the keys

To replace a key, add the new one to `keys` and say which one encrypts via the `currentKey` option, the others are used only for decrypting the existing values. The option is required whenever there is more than one key, as the order of the keys in the object says nothing: JavaScript lists numeric keys first, in ascending order, regardless of how you wrote them.

```ts
await MikroORM.init({
  encryption: {
    keys: {
      1: process.env.ENCRYPTION_KEY_OLD,
      2: process.env.ENCRYPTION_KEY,
    },
    currentKey: 2,
  },
});
```

Reading, writing and querying keep working during the rotation. Values written with any of the keys can be read, and conditions on a blind index match the values hashed with any of them.

When the application runs in more instances, roll the key out in two steps: first add the new key to `keys` everywhere while `currentKey` still points to the old one, and switch `currentKey` only once every instance knows the new key. Otherwise the instances that were not updated yet cannot read what the updated ones write.

Then re-encrypt the existing data with the new key:

```sh
npx mikro-orm encryption:reencrypt
```

or programmatically:

```ts
const result = await orm.encryption.reencrypt();
// { User: 1250, Account: 0 }
```

The rows are processed in batches (500 by default, see the `batchSize` option), each in its own transaction that locks the rows it rewrites, so a concurrent update of the same row waits instead of being overwritten. Without transactions (on a standalone MongoDB server, or with `implicitTransactions` disabled), a row is rewritten only if it still holds the value that was read. Oracle cannot compare a `clob` column, so there the batches always run in a transaction. It is safe to run the command again if it gets interrupted. Once it reports no updated rows, the old key is no longer used and you can remove it.

Re-encryption covers the tables of the discovered entities in their configured schema, and it cannot be pointed to another one. With one schema per tenant (including entities with a wildcard schema), run it once per tenant, from an ORM instance that has the `schema` option set to that tenant.

:::info

During the rotation, a unique constraint on a blind index cannot see that two rows hold the same value when their blind indexes were computed with different keys. Inserting a value that an older row holds succeeds, and `em.upsert()` matching on that value inserts a second row instead of updating the existing one. Finish the rotation before relying on the constraint again.

:::

## What a value is bound to

Every value is bound to the table and the column it is stored in. Both names are authenticated together with the ciphertext and are part of what the blind index hashes, so:

- a ciphertext copied to another column or table does not decrypt,
- the same value has different blind indexes in different columns, so they cannot be correlated.

The schema is not part of it, so the values of a multi-tenant setup with one schema per tenant are interchangeable between the tenants. A value is not bound to its row either: copying a ciphertext to another row of the same column, or putting back an older one, is not detected.

For an embedded property, the column is the prefixed one (e.g. `address_street`). With single table inheritance, the table is the one of the root entity, and with table per type inheritance, the one of the entity that declares the property. In MongoDB, it is the collection and the field name.

:::caution Renaming a table or a column

The existing values stay bound to the old names. After a rename, they can no longer be decrypted and their blind indexes no longer match, unless you say what they were encrypted for via the `binding` option:

```ts
// the table was renamed from `user` to `customer`, the column from `email` to `mail`
mail: p.string().encrypted({
  blindIndex: true,
  binding: { tableName: 'user', fieldName: 'email' },
}),
```

Both keys are optional and default to the current name. Keep the option for as long as the data exist, or rewrite the data: there is no automated way to move the values to a new binding yet. The same applies to changing the prefix of an embedded property, as it changes the column names.

The option is part of the embeddable when set on its property, so every place the embeddable is used in gets the same binding. Set it there only when the embeddable is used once.

:::

## Raw queries

Queries that bypass the entity metadata, like `em.execute()`, a `raw()` fragment or the Kysely instance from `em.getKysely()`, are sent as they are: conditions are not rewritten to the blind index, and the blind index is not filled in on writes. Use the helpers on `orm.encryption` to work with the encrypted columns in them:

```ts
const hash = orm.encryption.blindIndex(User, 'email', 'jon@snow.com');
const [row] = await em.execute('select * from user where email_blind_index = ?', [hash]);
const email = orm.encryption.decrypt(User, 'email', row.email);

await em.execute('update user set ssn = ? where id = ?', [
  orm.encryption.encrypt(User, 'ssn', '123-45-6789'),
  row.id,
]);
```

## Good to know

- **[Result cache](./caching.md)** holds the encrypted values, the same as the database does.
- **Logging** of queries shows the ciphertext and the blind indexes. The plain value appears only in the lookups of data that are [not encrypted yet](#encrypting-existing-data). Error messages that print the condition you passed, like the one of `em.findOneOrFail()`, contain what you passed.
- **Length of the ciphertext** is about 1.4 times the length of the value plus 50 characters, so it reveals the approximate length of the value.
- **MongoDB** raw updates (`em.nativeUpdate()` and `em.upsert()`) encrypt the values given directly, via a dotted path, or in `$set` and `$setOnInsert`. Other update operators (`$inc`, `$rename`, ...) throw when used with an encrypted property.
- **Upserts** keep the blind index in sync: it follows its property in `onConflictMergeFields` and `onConflictExcludeFields` (and in `qb.merge()`), and an encrypted property in `onConflictFields` (or `qb.onConflict()`) is matched via its blind index, so it needs one.
- **Removing the `encrypted` option** does not decrypt anything, the column would keep the ciphertext and return it as the value. Decrypt the data first, with a script that reads the rows and writes them back via `orm.encryption.decrypt()`, then remove the option and drop the blind index column.
- **Oracle** cannot store a string longer than 4000 bytes through the driver, in any column, which leaves about 2800 characters for an encrypted value.
- **Losing a key** means losing the data encrypted with it. Back the keys up separately from the database.
- **Other applications** reading the same database need the key to decrypt the values. The format is `enc:v1:<key id>:<payload>`, where the payload is the base64url encoded 12-byte IV, the ciphertext and the 16-byte authentication tag. The AES key is derived from the configured key via HKDF-SHA256 with the info `mikro-orm:encryption` (and `mikro-orm:blind-index` for the HMAC key). The additional authenticated data are the JSON array of the table and the column name, e.g. `["user","email"]`, and the blind index is the HMAC-SHA256 of that array followed by the plain value. The plain value is prefixed with one character describing its type (`s` for strings, `j` for JSON, `d` for dates, `b` for base64 encoded binary data and `n` for bigints).
