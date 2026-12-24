import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Post1 = defineEntity({
  name: 'Post',
  properties: { id: p.integer().primary(), title: p.string() },
});

const Post2 = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    createdAt: p.datetime().defaultRaw('current_timestamp'),
  },
});

const Post3 = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    titleLength: p.integer().generated('(length(title)) stored'),
  },
});

const Post4 = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    titleLength: p.integer().generated('(length(title)) virtual'),
    views: p.integer().default(0),
  },
});

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({ entities: [Post1], dbName: ':memory:' });
  await orm.schema.create();
  await orm.em.insert(Post1, { title: 'hello' });
});

afterEach(() => orm.close(true));

async function update(entity: any) {
  orm.discoverEntity(entity, Post1);
  const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  await orm.schema.update();
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  return sql;
}

test('adding a column with non-constant default to a table with rows', async () => {
  await update(Post2);
  const rows = await orm.em.getConnection().execute('select * from post');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ id: 1, title: 'hello' });
  expect(rows[0].created_at).toBeTruthy();
});

test('adding a stored generated column to a table with rows', async () => {
  await update(Post3);
  const rows = await orm.em.getConnection().execute('select * from post');
  expect(rows).toEqual([{ id: 1, title: 'hello', title_length: 5 }]);
});

test('adding a virtual generated column or a constant default still uses alter table', async () => {
  const sql = await update(Post4);
  expect(sql).not.toContain('__temp_alter');
  expect(sql).toContain('add column `title_length`');
  expect(sql).toContain('add column `views`');
});
