import { AbstractSqlDriver, MikroORM, Utils } from '@mikro-orm/sql';
import {
  Embeddable,
  Embedded,
  Entity,
  ManyToOne,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';
import { PLATFORMS } from '../bootstrap.js';
import { mockLogger } from '../helpers.js';

@Embeddable()
class Period {
  @Property({ type: 'date' })
  start!: Date;

  @Property({ type: 'date', nullable: true })
  end?: Date | null;
}

@Entity()
class Order {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @Property({ type: 'date' })
  deliveryDate!: Date;

  @Property({ columnType: 'date', nullable: true })
  returnDate?: Date;

  @Property({ type: 'date' })
  label!: string;

  @Embedded(() => Period)
  inline!: Period;

  @Embedded(() => Period, { object: true })
  json!: Period;

  @Embedded(() => Period, { array: true })
  list!: Period[];
}

@Entity()
class Holiday {
  @PrimaryKey({ type: 'date' })
  day!: Date;

  @Property({ type: 'string' })
  name!: string;
}

@Entity()
class Closure {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @ManyToOne(() => Holiday)
  holiday!: Holiday;
}

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName: '8974', port: 3308 },
  postgresql: { dbName: '8974' },
  mssql: { dbName: '8974', password: 'Root.Root' },
};

const date = (value: string) => new Date(`${value}T00:00:00.000Z`);

describe.each(Utils.keys(options))('GH #8974 [%s]', type => {
  let orm: MikroORM<AbstractSqlDriver>;

  beforeAll(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      metadataProvider: ReflectMetadataProvider,
      entities: [Order, Closure, Holiday],
      driver: PLATFORMS[type],
      timezone: 'Z',
      ...options[type],
    });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    em.create(Order, {
      id: 1,
      deliveryDate: date('2026-07-01'),
      returnDate: date('2026-07-02'),
      label: '2026-07-03',
      inline: { start: date('2026-07-04'), end: date('2026-07-05') },
      json: { start: date('2026-07-06'), end: date('2026-07-07') },
      list: [{ start: date('2026-07-08'), end: null }],
    });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  test('loaded entity is not dirty', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    expect(order.deliveryDate).toBeInstanceOf(Date);
    expect(order.returnDate).toBeInstanceOf(Date);
    expect(order.inline.start).toBeInstanceOf(Date);
    expect(order.label).toBe('2026-07-03');

    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();
  });

  test('assigning an equal date is not a change, a different one or null is', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);
    order.deliveryDate = new Date(order.deliveryDate);
    em.getUnitOfWork().computeChangeSets();
    expect(em.getUnitOfWork().getChangeSets()).toHaveLength(0);

    order.deliveryDate = date('2027-01-01');
    order.returnDate = null!;
    order.label = '2027-01-02';
    await em.flush();

    const reloaded = await orm.em.fork().findOneOrFail(Order, 1);
    expect(reloaded.deliveryDate).toEqual(date('2027-01-01'));
    expect(reloaded.returnDate).toBeNull();
    expect(reloaded.label).toBe('2027-01-02');
  });

  test('in-place mutation is detected, also after a previous flush', async () => {
    const em = orm.em.fork();
    const order = await em.findOneOrFail(Order, 1);

    for (const year of [2027, 2028]) {
      order.deliveryDate.setUTCFullYear(year);
      order.inline.start.setUTCFullYear(year);
      await em.flush();

      const reloaded = await orm.em.fork().findOneOrFail(Order, 1);
      expect(reloaded.deliveryDate).toEqual(date(`${year}-07-01`));
      expect(reloaded.inline.start).toEqual(date(`${year}-07-04`));
    }
  });

  test('entities with a date primary key and relations to them are not dirty', async () => {
    const em = orm.em.fork();
    em.create(Closure, { id: 1, holiday: { day: date('2026-12-25'), name: 'Christmas' } });
    await em.flush();

    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();

    const em2 = orm.em.fork();
    const closure = await em2.findOneOrFail(Closure, 1, { populate: ['holiday'] });
    expect(closure.holiday.day).toEqual(date('2026-12-25'));
    mock.mockReset();
    await em2.flush();
    expect(mock).not.toHaveBeenCalled();
  });
});
