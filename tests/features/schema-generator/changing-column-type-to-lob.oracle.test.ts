import { defineEntity, MikroORM, p } from '@mikro-orm/oracledb';

const createArticle = (lob: boolean, collation?: string) => {
  const note = (lob ? p.text() : p.string()).nullable();

  return defineEntity({
    name: 'LobArticle',
    properties: {
      id: p.integer().primary(),
      title: p.string(),
      body: (lob ? p.text() : p.string()).comment('the content'),
      note: collation ? note.collation(collation) : note,
      status: (lob ? p.text() : p.string()).default('draft'),
    },
  });
};

const StringArticle = createArticle(false);
const LobArticle = createArticle(true);

describe('changing column type to and from a lob [oracledb]', () => {
  let orm: MikroORM;

  beforeEach(async () => {
    orm = await MikroORM.init({
      entities: [StringArticle],
      dbName: 'mikro_orm_test_type_change_lob',
      password: 'oracle123',
      schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' },
    });
    await orm.schema.refresh();
    await orm.em.insert(StringArticle, { id: 1, title: 'foo', body: 'bar', note: null });
  });

  afterEach(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  const getComment = async () => {
    const sql = `select comments from all_col_comments where table_name = 'lob_article' and column_name = 'body'`;
    const [row] = await orm.em.execute(sql);
    return row.comments;
  };

  test('string column is changed to a lob and back, keeping the data', async () => {
    orm.discoverEntity(LobArticle, StringArticle);
    await orm.schema.update();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    await expect(orm.em.fork().findOneOrFail(LobArticle, 1)).resolves.toMatchObject({
      body: 'bar',
      note: null,
      status: 'draft',
    });
    await expect(orm.em.insert(LobArticle, { id: 2, title: 'foo', body: null as any })).rejects.toThrow('ORA-01400');
    await orm.em.insert(LobArticle, { id: 3, title: 'foo', body: 'baz' });
    await expect(orm.em.fork().findOneOrFail(LobArticle, 3)).resolves.toMatchObject({ status: 'draft' });
    await expect(getComment()).resolves.toBe('the content');

    orm.discoverEntity(StringArticle, LobArticle);
    await orm.schema.update();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    await expect(orm.em.fork().findOneOrFail(StringArticle, 1)).resolves.toMatchObject({
      body: 'bar',
      note: null,
      status: 'draft',
    });
    await expect(orm.em.insert(StringArticle, { id: 2, title: 'foo', body: null as any })).rejects.toThrow('ORA-01400');
    await expect(getComment()).resolves.toBe('the content');
  });

  test('collation is kept on the new column', async () => {
    orm.discoverEntity(createArticle(true, 'BINARY_CI'), StringArticle);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff).toContain('alter table "lob_article" add "note__tmp" clob collate BINARY_CI;');
  });
});
