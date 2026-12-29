import { defineEntity, IDatabaseDriver, MikroORM, p, Utils } from '@mikro-orm/core';
import { PLATFORMS } from '../bootstrap.js';

const Period = defineEntity({
  name: 'Period',
  embeddable: true,
  properties: { startsAt: p.datetime() },
});

const Booking = defineEntity({
  name: 'Booking',
  properties: {
    id: p.integer().primary(),
    period: p.embedded(Period).object(),
    periods: p.embedded(Period).array(),
  },
});

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName: 'mikro_orm_gh9003', port: 3308 },
  mariadb: { dbName: 'mikro_orm_gh9003', port: 3309 },
  postgresql: { dbName: 'mikro_orm_gh9003' },
  mssql: { dbName: 'mikro_orm_gh9003', password: 'Root.Root' },
  oracledb: {
    dbName: 'mikro_orm_gh9003',
    password: 'oracle123',
    schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' },
  },
};

const [january, june, december] = [new Date('2020-01-01'), new Date('2020-06-01'), new Date('2020-12-01')];

describe.each(Utils.keys(options))('date filters on JSON embeddables [%s]', type => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<IDatabaseDriver>({
      entities: [Period, Booking],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.refresh();

    const em = orm.em.fork();
    em.create(Booking, { id: 1, period: { startsAt: january }, periods: [{ startsAt: january }] });
    em.create(Booking, { id: 2, period: { startsAt: june }, periods: [{ startsAt: june }] });
    em.create(Booking, { id: 3, period: { startsAt: december }, periods: [{ startsAt: december }] });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test.each([
    [june, [2]],
    [{ $eq: june }, [2]],
    [{ $ne: june }, [1, 3]],
    [{ $lt: june }, [1]],
    [{ $lte: june }, [1, 2]],
    [{ $gt: june }, [3]],
    [{ $gte: june }, [2, 3]],
    [{ $gt: january, $lt: december }, [2]],
    [{ $in: [june] }, [2]],
  ])('object embeddable: %j', async (startsAt, ids) => {
    const rows = await orm.em.fork().find(Booking, { period: { startsAt } }, { orderBy: { id: 1 } });
    expect(rows.map(b => b.id)).toEqual(ids);
  });

  // mariadb does not unquote `json_extract()` results for `in` with more than one item
  test.skipIf(type === 'mariadb')('object embeddable: $in with multiple items', async () => {
    const where = { period: { startsAt: { $in: [january, december] } } };
    const rows = await orm.em.fork().find(Booking, where, { orderBy: { id: 1 } });
    expect(rows.map(b => b.id)).toEqual([1, 3]);
  });

  test.each([
    [june, [2]],
    [{ $ne: june }, [1, 3]],
    [{ $lt: june }, [1]],
    [{ $gte: june }, [2, 3]],
    [{ $in: [january, december] }, [1, 3]],
  ])('array embeddable: %j', async (startsAt, ids) => {
    const rows = await orm.em.fork().find(Booking, { periods: { startsAt } }, { orderBy: { id: 1 } });
    expect(rows.map(b => b.id)).toEqual(ids);
  });
});
