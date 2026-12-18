import { EntitySchema, type IDatabaseDriver, MikroORM } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { MariaDbDriver } from '@mikro-orm/mariadb';

const createSchema = (comment?: string) =>
  new EntitySchema({
    name: 'Item',
    tableName: 'item',
    properties: {
      id: { type: 'string', primary: true },
      seq: { type: 'integer', autoincrement: true, unique: true, comment },
    },
  });

describe.each([
  ['mysql', 3308, MySqlDriver],
  ['mariadb', 3309, MariaDbDriver],
] as const)('comment change on a non-primary autoincrement column [%s]', (_, port, driver) => {
  let orm: MikroORM;
  const initial = createSchema();

  const getIndexes = async () => {
    const indexes = await orm.em.getConnection().execute('show index from item');
    return indexes.map((index: { Key_name: string }) => index.Key_name).sort();
  };

  beforeAll(async () => {
    orm = await MikroORM.init<IDatabaseDriver>({
      entities: [initial],
      dbName: 'mikro_orm_test_autoincrement_column_comment',
      port,
      driver,
    });
    await orm.schema.refresh();
    // the inline `unique` of the create statement leaves a second index behind, drop it first
    await orm.schema.update();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  test('does not add another unique index', async () => {
    const indexes = await getIndexes();
    expect(indexes).toEqual(['PRIMARY', 'item_seq_unique']);

    orm.discoverEntity(createSchema('changed'), initial);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff).toBe("alter table `item` modify `seq` int unsigned not null auto_increment comment 'changed';\n");
    await orm.schema.execute(diff);

    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    await expect(getIndexes()).resolves.toEqual(indexes);
  });
});
