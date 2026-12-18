import { EntitySchema, type IDatabaseDriver, MikroORM } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { MariaDbDriver } from '@mikro-orm/mariadb';

const options = {
  mysql: { port: 3308, driver: MySqlDriver, now: 'current_timestamp' },
  // MariaDB reports `on update current_timestamp()`, so use the same form to keep the diff stable
  mariadb: { port: 3309, driver: MariaDbDriver, now: 'current_timestamp()' },
};

const createSchema = (now: string, comment?: string, renamed = false) =>
  new EntitySchema({
    name: 'Item',
    tableName: 'item',
    properties: {
      id: { type: 'integer', primary: true, comment },
      qty: { type: 'integer', default: 1 },
      price: { type: 'integer', default: 0 },
      stock: { type: 'integer', unsigned: true, default: 5, comment, fieldName: renamed ? 'in_stock' : 'stock' },
      totalStored: {
        type: 'integer',
        generated: '(qty * price) stored',
        comment,
        fieldName: renamed ? 'sum_stored' : 'total_stored',
      },
      totalVirtual: {
        type: 'integer',
        generated: '(qty * price) virtual',
        comment,
        fieldName: renamed ? 'sum_virtual' : 'total_virtual',
      },
      updatedAt: {
        type: 'datetime',
        defaultRaw: 'current_timestamp',
        extra: `on update ${now}`,
        comment,
        fieldName: renamed ? 'modified_at' : 'updated_at',
      },
      updatedAtMs: {
        type: 'datetime',
        length: 3,
        defaultRaw: 'current_timestamp(3)',
        extra: 'on update current_timestamp(3)',
        comment,
        fieldName: renamed ? 'modified_at_ms' : 'updated_at_ms',
      },
      body: { type: 'text', default: 'abc', comment, fieldName: renamed ? 'content' : 'body' },
      note: { type: 'text', nullable: true, default: null, comment, fieldName: renamed ? 'remark' : 'note' },
    },
  });

describe.each(['mysql', 'mariadb'] as const)('GH #8943 [%s]', type => {
  const { port, driver, now } = options[type];
  const schema = (comment?: string, renamed?: boolean) => createSchema(now, comment, renamed);
  let orm: MikroORM;
  let current: EntitySchema;

  // swap the entity definition the next schema diff is computed against
  const use = (next: EntitySchema) => {
    orm.discoverEntity(next, current);
    current = next;
  };

  beforeAll(async () => {
    current = schema();
    orm = await MikroORM.init<IDatabaseDriver>({
      entities: [current],
      dbName: 'mikro_orm_test_gh8943',
      port,
      driver,
    });
    await orm.schema.ensureDatabase();
  });

  beforeEach(async () => {
    use(schema());
    await orm.schema.execute('drop table if exists item');
    await orm.schema.create();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  async function updateAndCheck() {
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    await orm.schema.execute(diff);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    return diff;
  }

  test('comment-only change keeps the generated expression, extra, unsigned and defaults', async () => {
    use(schema('changed'));
    expect(await updateAndCheck()).toMatchSnapshot();
  });

  test('column rename keeps the generated expression, extra, unsigned and defaults', async () => {
    use(schema(undefined, true));
    expect(await updateAndCheck()).toMatchSnapshot();
  });

  test('column rename keeps the comment as well', async () => {
    use(schema('changed'));
    await orm.schema.update();
    use(schema('changed', true));
    expect(await updateAndCheck()).toMatchSnapshot();
  });
});
