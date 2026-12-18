import { EntitySchema, type EntitySchemaMetadata, type MikroORM } from '@mikro-orm/core';
import { MikroORM as MariaDbORM } from '@mikro-orm/mariadb';
import { MikroORM as MySqlORM } from '@mikro-orm/mysql';
import { MikroORM as PostgreSqlORM } from '@mikro-orm/postgresql';

const item = (generated: string, comment: string, indexes: EntitySchemaMetadata<any>['indexes'] = []) =>
  new EntitySchema({
    name: 'Item',
    tableName: 'item',
    properties: {
      id: { type: 'integer', primary: true },
      qty: { type: 'integer', default: 1 },
      subtotal: { type: 'integer', default: 1 },
      total: { type: 'integer', generated, comment, index: 'item_total_idx' },
    },
    indexes,
    checks: [
      { name: 'item_total_check', expression: 'total >= 0' },
      { name: 'item_subtotal_check', expression: 'subtotal >= 0' },
    ],
  });

const dbName = 'mikro_orm_test_gh8944';
const drivers: Record<string, (entities: EntitySchema[]) => Promise<MikroORM>> = {
  postgresql: entities => PostgreSqlORM.init({ entities, dbName }),
  mysql: entities => MySqlORM.init({ entities, dbName, port: 3308 }),
  mariadb: entities => MariaDbORM.init({ entities, dbName, port: 3309 }),
};

describe.each(Object.keys(drivers))('GH #8944 [%s]', type => {
  async function update(from: EntitySchema, to: EntitySchema) {
    const orm = await drivers[type]([from]);

    try {
      await orm.schema.refresh({ dropDb: true });
      await orm.em.getConnection().execute('insert into item (id, qty) values (1, 5)');

      orm.discoverEntity(to, from);
      const sql = await orm.schema.getUpdateSchemaSQL({ wrap: false });
      await orm.schema.update();

      const [row] = await orm.em.getConnection().execute('select total from item');
      await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

      return { sql, total: row.total };
    } finally {
      await orm.schema.dropDatabase();
      await orm.close(true);
    }
  }

  test('generated column is recreated when its expression changes together with another property', async () => {
    const { sql, total } = await update(item('(qty * 2) stored', 'v1'), item('(qty * 10) stored', 'v2'));
    expect(sql).toMatch(/drop column .total.;\n.* add .total. int generated always as \(qty \* 10\) stored/);
    expect(total).toBe(50);
  });

  test('index and check on a recreated generated column are recreated too', async () => {
    const { sql, total } = await update(item('(qty * 2) stored', 'v1'), item('(qty * 10) stored', 'v1'));
    expect(sql).toMatch(/drop index[^\n]*item_total_idx[^]*drop column .total.[^]*index .item_total_idx./);
    expect(sql).toMatch(
      /drop constraint .item_total_check.[^]*drop column .total.[^]*add constraint .item_total_check./,
    );
    expect(sql).not.toMatch(/item_subtotal_check/);
    expect(total).toBe(50);
  });

  test.skipIf(type !== 'postgresql')('partial index referencing a recreated generated column', async () => {
    const indexes = [{ name: 'item_qty_idx', properties: ['qty'], where: 'total > 0' }];
    const { total } = await update(item('(qty * 2) stored', 'v1', indexes), item('(qty * 10) stored', 'v1', indexes));
    expect(total).toBe(50);
  });

  test.skipIf(type === 'mariadb')('expression index referencing a recreated generated column', async () => {
    const indexes = [{ name: 'item_expr_idx', expression: 'create index item_expr_idx on item ((total + 1))' }];
    const { total } = await update(item('(qty * 2) stored', 'v1', indexes), item('(qty * 10) stored', 'v1', indexes));
    expect(total).toBe(50);
  });

  test.skipIf(type === 'postgresql')('changing virtual to stored together with another property', async () => {
    const { total } = await update(item('(qty * 2) virtual', 'v1'), item('(qty * 2) stored', 'v2'));
    expect(total).toBe(10);
  });
});
