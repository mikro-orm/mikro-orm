import { MikroORM, defineEntity, p } from '@mikro-orm/postgresql';

// `app.user` is managed by the ORM, `public.user` and `public.session` belong to someone else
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

const TenantItem = defineEntity({
  name: 'TenantItem',
  tableName: 'tenant_item',
  schema: '*',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

let orm: MikroORM;

async function init(skipTables: (string | RegExp)[]) {
  orm = await MikroORM.init({
    entities: [User, Post, TenantItem],
    dbName: 'mikro_orm_test_skip_tables_schema_qualified',
    schemaGenerator: { skipTables },
  });
  await orm.schema.ensureDatabase();
  await orm.schema.execute(`
    drop schema if exists "app" cascade;
    drop table if exists "public"."user", "public"."session", "public"."post", "public"."tenant_item";
    create schema "app";
    create table "app"."user" ("id" serial primary key);
    create table "public"."post" ("id" serial primary key, "title" varchar(255) not null);
    create table "public"."user" ("id" serial primary key, "email" text not null);
    create table "public"."session" ("id" serial primary key, "token" text not null);
    create table "public"."tenant_item" ("id" serial primary key);
  `);
}

afterEach(() => orm?.close(true));

const alterAppUser = 'alter table "app"."user" add "name" varchar(255) not null;\n';

test.each([
  ['schema-qualified names', ['public.user', 'public.session']],
  ['schema-qualified regexp', [/^public\.(user|session)$/]],
  ['schema-qualified name of a managed table', ['public.post', 'public.user', 'public.session']],
])('%s skip the table only in that schema', async (_, skipTables) => {
  await init(skipTables);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe(alterAppUser);
});

test('bare names skip the table in every schema', async () => {
  await init(['user', 'session']);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});

test('schema-qualified names skip wildcard schema entities in the matching schema', async () => {
  await init(['public.user', 'public.session', 'public.tenant_item']);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false, schema: 'public' })).resolves.toBe('');

  await orm.close(true);
  await init(['public.user', 'public.session', 'other.tenant_item']);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false, schema: 'public' })).resolves.toBe(
    'alter table "tenant_item" add "name" varchar(255) not null;\n',
  );
});
