import { defineEntity, LoadStrategy, MikroORM, p } from '@mikro-orm/sqlite';

const Warranty = defineEntity({
  name: 'Warranty',
  properties: {
    id: p.integer().primary(),
    expired: p.boolean().default(false),
  },
});

const Car = defineEntity({
  name: 'Car',
  properties: {
    id: p.integer().primary(),
    deletedAt: p.datetime().nullable(),
    warranty: () => p.manyToOne(Warranty).ref().nullable(),
  },
});

const Driver = defineEntity({
  name: 'Driver',
  properties: {
    id: p.integer().primary(),
    car: () => p.manyToOne(Car).ref(),
  },
});

describe.each(Object.values(LoadStrategy))('GH #8902 (%s)', loadStrategy => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      dbName: ':memory:',
      entities: [Warranty, Car, Driver],
      loadStrategy,
      filters: {
        notDeleted: { cond: { deletedAt: null }, entity: ['Car'], default: true },
        notExpired: { cond: { expired: false }, entity: ['Warranty'], default: true },
      },
    });
    await orm.schema.create();

    const em = orm.em.fork();
    em.create(Driver, { id: 1, car: { id: 1 } });
    em.create(Driver, { id: 2, car: { id: 2, warranty: { id: 1 } } });
    em.create(Driver, { id: 3, car: { id: 3, warranty: { id: 2, expired: true } } });
    em.create(Driver, { id: 4, car: { id: 4, deletedAt: new Date() } });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test('populated M:1 is kept when its own nullable filtered M:1 is null', async () => {
    const drivers = await orm.em.fork().find(Driver, {}, { populate: ['car'], orderBy: { id: 'asc' } });
    expect(drivers.map(d => d.id)).toEqual([1, 2, 3]);
    expect(drivers.map(d => d.car.isInitialized())).toEqual([true, true, true]);
    expect(drivers.map(d => d.car.$.warranty?.id ?? null)).toEqual([null, 1, null]);
  });

  test('nested populate of the nullable filtered M:1', async () => {
    const drivers = await orm.em.fork().find(Driver, {}, { populate: ['car.warranty'], orderBy: { id: 'asc' } });
    expect(drivers.map(d => d.id)).toEqual([1, 2, 3]);
    expect(drivers.map(d => d.car.$.warranty?.isInitialized() ?? null)).toEqual([null, true, null]);
  });

  test('findOne', async () => {
    const driver = await orm.em.fork().findOneOrFail(Driver, 1, { populate: ['car'] });
    expect(driver.car.isInitialized()).toBe(true);
    expect(driver.car.$.warranty).toBeNull();
  });
});
