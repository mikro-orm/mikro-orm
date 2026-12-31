import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM as MsSqlMikroORM } from '@mikro-orm/mssql';
import { MikroORM as OracleMikroORM } from '@mikro-orm/oracledb';
import { MikroORM as SqliteMikroORM } from '@mikro-orm/sqlite';

const Slot = defineEntity({
  name: 'Slot',
  properties: { shelf: p.integer().primary(), position: p.integer().primary() },
});

const Item = defineEntity({
  name: 'Item',
  properties: { id: p.integer().primary(), note: p.string().nullable(), slot: () => p.manyToOne(Slot) },
});

const entities = [Slot, Item];
const dbName = 'mikro_orm_test_tuple_operators';

// SQL Server and Oracle can't compare tuples, SQLite is here to verify the results are the same
describe.each([
  ['sqlite', () => SqliteMikroORM.init({ entities, dbName: ':memory:' })],
  ['mssql', () => MsSqlMikroORM.init({ entities, dbName, password: 'Root.Root' })],
  [
    'oracle',
    () =>
      OracleMikroORM.init({
        entities,
        dbName,
        password: 'oracle123',
        schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' },
      }),
  ],
])('comparing composite keys [%s]', (_, init) => {
  let orm: Awaited<ReturnType<typeof init>>;

  beforeAll(async () => {
    orm = await init();
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    [
      [1, 1],
      [1, 2],
      [1, 3],
      [2, 1],
      [2, 2],
      [0, 3],
    ].forEach(([shelf, position], idx) => {
      em.create(Item, { id: idx + 1, slot: em.create(Slot, { shelf, position }) });
    });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test.each([
    ['$eq', [2]],
    ['$ne', [1, 3, 4, 5, 6]],
    ['$gt', [3, 4, 5]],
    ['$gte', [2, 3, 4, 5]],
    ['$lt', [1, 6]],
    ['$lte', [1, 2, 6]],
  ])('%s', async (op, expected) => {
    const items = await orm.em.fork().find(Item, { slot: { [op]: [1, 2] } } as any, { orderBy: { id: 'asc' } });
    expect(items.map(item => item.id)).toEqual(expected);
  });

  test('combined with other conditions', async () => {
    const where = { slot: { $ne: [1, 2], $gte: [1, 2] }, id: { $lt: 5 } };
    const items = await orm.em.fork().find(Item, where as any, { orderBy: { id: 'asc' } });
    expect(items.map(item => item.id)).toEqual([3, 4]);
  });

  test('native update and delete', async () => {
    const em = orm.em.fork();
    await em.nativeUpdate(Item, { slot: [1, 1] } as any, { note: 'x' });
    await expect(em.count(Item, { id: 1, note: 'x' })).resolves.toBe(1);
    await em.nativeDelete(Item, { slot: { $in: [[1, 1]] } } as any);
    await expect(em.count(Item)).resolves.toBe(5);
    await em.nativeDelete(Item, { slot: { $ne: [1, 2] } } as any);
    const items = await em.find(Item, {});
    expect(items.map(item => item.id)).toEqual([2]);
  });
});
