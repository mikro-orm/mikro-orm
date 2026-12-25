import { AbstractSqlDriver, MikroORM, Utils } from '@mikro-orm/sql';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { PLATFORMS } from '../bootstrap.js';
import { mockLogger } from '../helpers.js';

@Entity()
class Order {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @Property({ type: 'date' })
  deliveryDate!: Date;
}

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName: 'mikro_orm_test_gh_8974', port: 3308 },
  postgresql: { dbName: 'mikro_orm_test_gh_8974' },
};

describe.each(Utils.keys(options))('GH #8974 [%s]', type => {
  let orm: MikroORM<AbstractSqlDriver>;

  beforeAll(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      metadataProvider: ReflectMetadataProvider,
      entities: [Order],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    await orm.em.fork().insert(Order, { id: 1, deliveryDate: new Date('2026-07-01') });
  });

  afterAll(() => orm.close(true));

  test('unchanged date property typed as Date is not flushed', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    expect(order.deliveryDate).toBeInstanceOf(Date);
    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();
  });

  test('assigning an equal date is not flushed', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    order.deliveryDate = new Date(order.deliveryDate);
    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();
  });

  test('assigning a different date is flushed', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    order.deliveryDate = new Date('2026-08-01');
    await em.flush();

    const reloaded = await orm.em.fork().findOneOrFail(Order, 1);
    expect(reloaded.deliveryDate.getUTCMonth()).toBe(7);
  });

  test('in-place mutation is flushed', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    order.deliveryDate.setUTCFullYear(2027);
    await em.flush();

    const reloaded = await orm.em.fork().findOneOrFail(Order, 1);
    expect(reloaded.deliveryDate.getUTCFullYear()).toBe(2027);
  });
});
