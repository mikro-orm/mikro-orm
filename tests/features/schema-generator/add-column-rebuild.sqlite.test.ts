import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const PostV1 = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

const PostWithCurrentTimestamp = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    createdAt: p.datetime().defaultRaw('current_timestamp'),
  },
});

const PostWithExpressionDefault = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    createdAt: p.datetime().defaultRaw(`(datetime('now'))`),
  },
});

const PostWithStoredGenerated = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    titleLength: p.integer().generated('(length(title)) stored'),
  },
});

const PostWithConstantDefaultAndVirtual = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    status: p.string().default('draft'),
    views: p.integer().default(0),
    titleLength: p.integer().generated('(length(title)) virtual'),
  },
});

test('rebuilds table when adding a column with defaultRaw("current_timestamp") on a non-empty SQLite table', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [PostV1] });
  try {
    await orm.schema.create();
    await orm.em.getConnection().execute(`insert into post (title) values ('hello')`);

    orm.discoverEntity(PostWithCurrentTimestamp, PostV1);
    const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(sql).toContain('post__temp_alter');
    expect(sql).not.toContain('add column');

    await orm.schema.update();

    const rows = await orm.em
      .getConnection()
      .execute<{ id: number; title: string; created_at: string }[]>('select id, title, created_at from post');
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('hello');
    expect(rows[0].created_at).toBeTruthy();

    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  } finally {
    await orm.close(true);
  }
});

test('rebuilds table when adding a column with a non-constant parenthesized default expression on a non-empty SQLite table', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [PostV1] });
  try {
    await orm.schema.create();
    await orm.em.getConnection().execute(`insert into post (title) values ('hello')`);

    orm.discoverEntity(PostWithExpressionDefault, PostV1);
    const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(sql).toContain('post__temp_alter');
    expect(sql).not.toContain('add column');

    await orm.schema.update();

    const rows = await orm.em
      .getConnection()
      .execute<{ title: string; created_at: string }[]>('select title, created_at from post');
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('hello');
    expect(rows[0].created_at).toBeTruthy();

    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  } finally {
    await orm.close(true);
  }
});

test('rebuilds table when adding a STORED generated column on a non-empty SQLite table', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [PostV1] });
  try {
    await orm.schema.create();
    await orm.em.getConnection().execute(`insert into post (title) values ('hello')`);

    orm.discoverEntity(PostWithStoredGenerated, PostV1);
    const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(sql).toContain('post__temp_alter');
    expect(sql).not.toContain('add column');

    await orm.schema.update();

    const rows = await orm.em
      .getConnection()
      .execute<{ title: string; title_length: number }[]>('select title, title_length from post');
    expect(rows).toHaveLength(1);
    expect(rows[0].title).toBe('hello');
    expect(rows[0].title_length).toBe(5);

    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  } finally {
    await orm.close(true);
  }
});

test('keeps using ALTER TABLE ADD COLUMN for constant defaults and VIRTUAL generated columns', async () => {
  const orm = await MikroORM.init({ dbName: ':memory:', entities: [PostV1] });
  try {
    await orm.schema.create();
    await orm.em.getConnection().execute(`insert into post (title) values ('hello')`);

    orm.discoverEntity(PostWithConstantDefaultAndVirtual, PostV1);
    const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(sql).toContain('alter table `post` add column');
    expect(sql).not.toContain('post__temp_alter');

    await orm.schema.update();

    const rows = await orm.em
      .getConnection()
      .execute<{ title: string; status: string; views: number; title_length: number }[]>(
        'select title, status, views, title_length from post',
      );
    expect(rows).toHaveLength(1);
    expect(rows[0]).toEqual({ title: 'hello', status: 'draft', views: 0, title_length: 5 });

    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  } finally {
    await orm.close(true);
  }
});
