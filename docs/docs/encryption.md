---
title: Encrypted Properties
sidebar_label: Encryption
---

import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

MikroORM can encrypt the value of a property before it is sent to the database, and decrypt it when the entity is loaded. The encryption happens in your application, so the database, its backups, replicas and query logs only ever see the ciphertext, and the keys never leave the application. It works the same way with every driver, including MongoDB and SQLite.

Values are encrypted with AES-256-GCM, which also detects any tampering with the stored value. To query an encrypted property, you can maintain a [blind index](#querying-with-a-blind-index) next to it.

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

Any scalar property can be encrypted, including numbers, dates, JSON, arrays, enums, buffers and properties with a [custom type](./custom-types.md), as well as properties of [embeddables](./embeddables.md). The column is always created as `text`, regardless of the property type, as it holds the ciphertext:

```
enc:v1:1:xIVKTPpW0sZdg2qDxb2Cs6c36nf7VRTfzfk7SdU96iyT4M94Doko
```

An unchanged value keeps its ciphertext, so loading an entity and flushing it does not produce any update query. A changed value is encrypted again with a new random IV.

The following cannot be encrypted: primary keys, relations, versioning and concurrency check properties, generated columns, and properties with a database default or a check constraint.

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

1. Add the `encrypted` option to the property, enable `allowPlaintext`, and create and run a migration. It changes the column type to `text` and adds the blind index column.
2. Deploy the application. From now on, all new and updated values are encrypted.
3. Encrypt the remaining rows via `npx mikro-orm encryption:reencrypt` (or `orm.encryption.reencrypt()`).
4. Remove `allowPlaintext`, and create and run a migration that makes the blind index column required.

The application keeps working throughout. Until the third step is finished, a condition on a property with a blind index also matches the rows that are not encrypted yet, by comparing the column with the value itself:

```sql
select ... from `user` as `u0`
where (`u0`.`email_blind_index` = '3d1d0efc36e152ff...' and `u0`.`email_blind_index` is not null)
   or (`u0`.`email_blind_index` is null and `u0`.`email` = 'jon@snow.com')
```

This covers the equality operators with string and numeric values. It is not available on MS SQL Server and Oracle, where a `text` or `clob` column cannot be compared, so there the rows are found once they are encrypted.

An entity loaded with a value that is not encrypted yet gets it encrypted the next time it is flushed.

If the column holds values encrypted by your own [custom type](./custom-types.md), decrypt them in a migration first, or rewrite them with a script that uses `orm.encryption.encrypt()` and `orm.encryption.blindIndex()`.

## Rotating the keys

To replace a key, add the new one to `keys`. The last key is used for encrypting, the others only for decrypting the existing values. Use the `currentKey` option if you want to pick the encryption key explicitly:

```ts
await MikroORM.init({
  encryption: {
    keys: {
      1: process.env.ENCRYPTION_KEY_OLD,
      2: process.env.ENCRYPTION_KEY,
    },
  },
});
```

The application keeps working during the rotation. Values written with any of the keys can be read, and conditions on a blind index match the values hashed with any of them. Then re-encrypt the existing data with the new key:

```sh
npx mikro-orm encryption:reencrypt
```

or programmatically:

```ts
const result = await orm.encryption.reencrypt();
// { User: 1250, Account: 0 }
```

The rows are processed in batches (500 by default, see the `batchSize` option), each in its own transaction, and it is safe to run the command again if it gets interrupted. Once it finishes, the old key is no longer used and you can remove it.

:::info

During the rotation, a unique constraint on a blind index cannot see that two rows hold the same value when their blind indexes were computed with different keys. Finish the rotation before relying on the constraint again.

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
- **Logging** of queries shows the ciphertext and the blind indexes, never the plain values.
- **Length of the ciphertext** is about 1.4 times the length of the value plus 50 characters, so it reveals the approximate length of the value.
- **Losing a key** means losing the data encrypted with it. Back the keys up separately from the database.
- **Other applications** reading the same database need the key to decrypt the values. The format is `enc:v1:<key id>:<payload>`, where the payload is the base64url encoded 12-byte IV, the ciphertext and the 16-byte authentication tag. The AES key is derived from the configured key via HKDF-SHA256 with the info `mikro-orm:encryption` (and `mikro-orm:blind-index` for the HMAC key), and the plain value is prefixed with one character describing its type (`s` for strings, `j` for JSON, `d` for dates, `b` for base64 encoded binary data and `n` for bigints).
