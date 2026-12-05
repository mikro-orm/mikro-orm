import { MikroORM, defineEntity, p } from '@mikro-orm/mssql';

const Post = defineEntity({
  name: 'Post',
  tableName: 'post',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

let orm: MikroORM;

afterEach(() => orm?.close(true));

test.each([
  ['schema-qualified names', ['dbo.post', 'dbo.session']],
  ['schema-qualified regexp', [/^dbo\.(post|session)$/]],
])('%s skip introspected tables', async (_, skipTables) => {
  orm = await MikroORM.init({
    entities: [Post],
    dbName: 'mikro_orm_test_skip_tables_schema_qualified',
    password: 'Root.Root',
    schemaGenerator: { skipTables },
  });
  await orm.schema.ensureDatabase();
  await orm.schema.execute(`
    if object_id('dbo.post') is not null drop table dbo.post;
    if object_id('dbo.session') is not null drop table dbo.session;
    create table dbo.post (id int identity primary key, title nvarchar(255) not null);
    create table dbo.session (id int primary key);
  `);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
