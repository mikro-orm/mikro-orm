import { defineEntity, LoadStrategy, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const Warranty = defineEntity({
  name: 'Warranty',
  properties: {
    id: p.integer().primary(),
    expiresAt: p.datetime(),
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

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Warranty, Car, Driver],
    loadStrategy: LoadStrategy.SELECT_IN,
    filters: {
      notDeleted: { cond: { deletedAt: null }, entity: ['Car'], default: true },
      notExpired: { cond: () => ({ expiresAt: { $gt: new Date() } }), entity: ['Warranty'], default: true },
    },
  });
  await orm.schema.create();

  const expiredWarranty = orm.em.create(Warranty, { id: 1, expiresAt: new Date(Date.now() - 60_000) });
  const validWarranty = orm.em.create(Warranty, { id: 2, expiresAt: new Date(Date.now() + 60_000) });

  const carWithoutWarranty = orm.em.create(Car, { id: 1 });
  const carWithExpiredWarranty = orm.em.create(Car, { id: 2, warranty: expiredWarranty });
  const carWithValidWarranty = orm.em.create(Car, { id: 3, warranty: validWarranty });
  const deletedCar = orm.em.create(Car, { id: 4, deletedAt: new Date() });

  orm.em.create(Driver, { id: 1, car: carWithoutWarranty });
  orm.em.create(Driver, { id: 2, car: carWithExpiredWarranty });
  orm.em.create(Driver, { id: 3, car: carWithValidWarranty });
  orm.em.create(Driver, { id: 4, car: deletedCar });

  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

test.each(Object.values(LoadStrategy))(
  '%s populating a filtered M:1 whose target has a null or expired filtered M:1',
  async strategy => {
    const driver1 = await orm.em.fork().findOneOrFail(Driver, 1, { strategy, populate: ['car'] });
    expect(driver1.car).not.toBeNull();
    expect(driver1.car.isInitialized()).toBe(true);
    expect(driver1.car.unwrap().id).toBe(1);
    expect(driver1.car.unwrap().warranty).toBeNull();

    const driver2 = await orm.em.fork().findOneOrFail(Driver, 2, { strategy, populate: ['car'] });
    expect(driver2.car).not.toBeNull();
    expect(driver2.car.isInitialized()).toBe(true);
    expect(driver2.car.unwrap().id).toBe(2);
    expect(driver2.car.unwrap().warranty).toBeNull();

    const driver3 = await orm.em.fork().findOneOrFail(Driver, 3, { strategy, populate: ['car.warranty'] });
    expect(driver3.car).not.toBeNull();
    expect(driver3.car.unwrap().id).toBe(3);
    expect(driver3.car.unwrap().warranty?.unwrap().id).toBe(2);

    const driver4 = await orm.em.fork().findOne(Driver, 4, { strategy, populate: ['car'] });
    expect(driver4).toBeNull();
  },
);

test('select-in does not leak nested relation filters into root or target WHERE clause', async () => {
  const mock = mockLogger(orm, ['query']);
  const driver = await orm.em.fork().findOneOrFail(Driver, 1, { populate: ['car'] });

  expect(driver.car).not.toBeNull();
  expect(driver.car.unwrap().id).toBe(1);
  expect(mock.mock.calls).toHaveLength(2);
  expect(mock.mock.calls[0][0]).not.toMatch(/`warranty`/);
  expect(mock.mock.calls[1][0]).not.toMatch(/where .*`w\d+`\.`expires_at`/);
});

test('select-in splits $and populateFilter across own and nested relation conditions', async () => {
  const driver = await orm.em.fork().findOneOrFail(Driver, 1, {
    strategy: LoadStrategy.SELECT_IN,
    filters: false,
    populate: ['car.warranty'],
    populateFilter: {
      car: {
        $and: [{ deletedAt: null }, { warranty: { expiresAt: { $gt: new Date() } } }],
      },
    },
  });

  expect(driver.car).not.toBeNull();
  expect(driver.car.unwrap().id).toBe(1);
  expect(driver.car.unwrap().warranty).toBeNull();
});
