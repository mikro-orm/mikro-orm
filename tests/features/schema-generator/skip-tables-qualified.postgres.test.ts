import { MikroORM, defineEntity, p } from '@mikro-orm/postgresql';

// `app.user` is managed by the ORM, while `public.user` and `public.session` belong to another library
const User = defineEntity({
  name: 'User',
  tableName: 'user',
  schema: 'app',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Post = defineEntity({
  name: 'Post',
  tableName: 'post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

async function init(skipTables: string[]) {
  const orm = await MikroORM.init({
    entities: [User, Post],
    dbName: 'mikro_orm_test_skip_tables_qualified',
    schemaGenerator: { skipTables },
  });
  await orm.schema.ensureDatabase();
  await orm.schema.execute('drop schema if exists "app" cascade');
  await orm.schema.execute('drop table if exists "public"."user", "public"."session", "public"."post"');
  await orm.schema.execute('create schema "app"');
  await orm.schema.execute('create table "app"."user" ("id" serial primary key, "name" varchar(255) not null)');
  await orm.schema.execute('create table "public"."post" ("id" serial primary key, "title" varchar(255) not null)');
  await orm.schema.execute('create table "public"."user" ("id" serial primary key, "email" text not null)');
  await orm.schema.execute('create table "public"."session" ("id" serial primary key, "token" text not null)');

  return orm;
}

describe('skipTables with schema-qualified names', () => {
  let orm: MikroORM;

  afterEach(() => orm?.close(true));

  test('a schema-qualified pattern skips the introspected table only in that schema', async () => {
    orm = await init(['public.user', 'public.session']);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff).toBe('');
  });

  test('a bare pattern skips the table in every schema', async () => {
    orm = await init(['user', 'session']);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff).toBe('');
  });
});
