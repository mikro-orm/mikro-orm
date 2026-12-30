import { defineEntity, MikroORM, p } from '@mikro-orm/core';
import { MariaDbDriver } from '@mikro-orm/mariadb';
import { MsSqlDriver } from '@mikro-orm/mssql';
import { MySqlDriver } from '@mikro-orm/mysql';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqliteDriver } from '@mikro-orm/sqlite';

const City = defineEntity({
  name: 'City',
  properties: {
    id: p.integer().primary().autoincrement(false),
    name: p.string(),
  },
});

const Person = defineEntity({
  name: 'Person',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary().autoincrement(false),
    name: p.string(),
    city: () => p.manyToOne(City),
    pets: () => p.oneToMany(Pet).mappedBy('owner'),
  },
});

const Employee = defineEntity({
  name: 'Employee',
  extends: Person,
  properties: {
    dept: p.string(),
    badges: () => p.oneToMany(Badge).mappedBy('employee'),
  },
});

const Manager = defineEntity({
  name: 'Manager',
  extends: Employee,
  properties: {
    level: p.integer(),
  },
});

const Pet = defineEntity({
  name: 'Pet',
  properties: {
    id: p.integer().primary(),
    owner: () => p.manyToOne(Person).deleteRule('cascade'),
  },
});

const Badge = defineEntity({
  name: 'Badge',
  properties: {
    id: p.integer().primary(),
    employee: () => p.manyToOne(Employee).deleteRule('cascade'),
  },
});

const dbName = 'mikro_orm_test_tpt_pagination';

describe.each([
  ['sqlite', { driver: SqliteDriver, dbName: ':memory:' }],
  ['postgresql', { driver: PostgreSqlDriver, dbName }],
  ['mysql', { driver: MySqlDriver, dbName, port: 3308 }],
  ['mariadb', { driver: MariaDbDriver, dbName, port: 3309 }],
  ['mssql', { driver: MsSqlDriver, dbName, password: 'Root.Root' }],
] as const)('TPT pagination and sub-query modifications [%s]', (type, options) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      entities: [City, Person, Employee, Manager, Pet, Badge],
      ...(options as { driver: typeof SqliteDriver; dbName: string }),
    });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    const cities = [em.create(City, { id: 1, name: 'Brno' }), em.create(City, { id: 2, name: 'Praha' })];

    for (let id = 1; id <= 12; id++) {
      // the names sort in the opposite order than the ids
      const data = { id, name: `n${40 - id}`, city: cities[id % 2], dept: id % 2 ? 'odd' : 'even' };
      const person = id > 6 ? em.create(Manager, { ...data, level: id }) : em.create(Employee, data);
      person.pets.add(em.create(Pet, { owner: person }), em.create(Pet, { owner: person }));
      person.badges.add(em.create(Badge, { employee: person }), em.create(Badge, { employee: person }));
    }

    await em.flush();
  });

  afterAll(async () => {
    if (type !== 'sqlite') {
      await orm.schema.dropDatabase();
    }

    await orm.close(true);
  });

  test.each(['pets', 'badges'] as const)('paginates a child entity with joined `%s`', async populate => {
    const options = { populate: [populate], strategy: 'joined', orderBy: { name: 'asc' } } as const;
    const where = { dept: 'odd' };

    const [page, total] = await orm.em.fork().findAndCount(Employee, where, { ...options, limit: 3, offset: 1 });
    expect(page.map(e => e.id)).toEqual([9, 7, 5]);
    expect(page.map(e => e[populate].count())).toEqual([2, 2, 2]);
    expect(total).toBe(6);

    const managers = await orm.em.fork().find(Manager, where, { ...options, limit: 2 });
    expect(managers.map(e => e.id)).toEqual([11, 9]);

    const partial = await orm.em.fork().find(Employee, where, { ...options, fields: ['dept', populate], limit: 2 });
    expect(partial.map(e => e.id)).toEqual([11, 9]);

    const people = await orm.em.fork().find(Person, {}, { ...options, populate: ['pets'], limit: 2 });
    expect(people.map(e => e.id)).toEqual([12, 11]);
    expect(people[0]).toMatchObject({ dept: 'even', level: 12 });

    const first = await orm.em.fork().findByCursor(Employee, { where, ...options, first: 4 });
    expect(first.items.map(e => e.id)).toEqual([11, 9, 7, 5]);
    const second = await orm.em.fork().findByCursor(Employee, { where, ...options, first: 4, after: first });
    expect(second.items.map(e => e.id)).toEqual([3, 1]);
  });

  test('updates and deletes a child entity by a relation', async () => {
    const em = orm.em.fork();
    await em.nativeUpdate(Employee, { city: { name: 'Praha' } }, { dept: 'moved' });
    const moved = await em.find(Employee, { dept: 'moved' }, { orderBy: { id: 'asc' } });
    expect(moved.map(e => e.id)).toEqual([1, 3, 5, 7, 9, 11]);

    await em.nativeDelete(Manager, { city: { name: 'Praha' } });
    const managers = await em.fork().find(Manager, {}, { orderBy: { id: 'asc' } });
    expect(managers.map(e => e.id)).toEqual([8, 10, 12]);
  });
});
