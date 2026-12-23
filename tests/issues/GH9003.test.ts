import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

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

const [january, june, december] = [new Date('2020-01-01'), new Date('2020-06-01'), new Date('2020-12-01')];

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Period, Booking], dbName: ':memory:' });
  await orm.schema.create();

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
  [{ $in: [january, december] }, [1, 3]],
])('GH #9003 - date filter on object and array embeddables: %j', async (startsAt, ids) => {
  const em = orm.em.fork();
  const inObject = await em.find(Booking, { period: { startsAt } }, { orderBy: { id: 1 } });
  const inArray = await em.find(Booking, { periods: { startsAt } }, { orderBy: { id: 1 } });

  expect(inObject.map(b => b.id)).toEqual(ids);
  expect(inArray.map(b => b.id)).toEqual(ids);
});
