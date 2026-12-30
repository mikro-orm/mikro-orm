import { MariaDbDriver } from '@mikro-orm/mariadb';
import { defineEntity, MikroORM, p, SqliteDriver } from '@mikro-orm/sqlite';

const Pet = defineEntity({
  name: 'Pet',
  properties: {
    id: p.integer().primary(),
    owner: () => p.manyToOne(Person),
  },
});

const Person = defineEntity({
  name: 'Person',
  abstract: true,
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    boss: () => p.manyToOne(Person).nullable(),
    pets: () => p.oneToMany(Pet).mappedBy('owner'),
  },
});

const Employee = defineEntity({
  name: 'Employee',
  extends: Person,
  properties: {
    dept: p.string(),
  },
});

describe.each([
  { driver: SqliteDriver, dbName: ':memory:' },
  { driver: MariaDbDriver, dbName: 'tpt_paginate_to_many', port: 3309 },
])('$driver.name', config => {
  let orm: MikroORM;

  beforeEach(async () => {
    orm = await MikroORM.init({ ...config, entities: [Pet, Person, Employee] } as any);
    await orm.schema.refresh();

    for (const id of [1, 2, 3, 4]) {
      orm.em.create(Employee, { id, name: `n${id}`, dept: id % 2 ? 'odd' : 'even', boss: id > 1 ? 1 : null });
      orm.em.create(Pet, { id: id * 2, owner: id });
      orm.em.create(Pet, { id: id * 2 + 1, owner: id });
    }

    await orm.em.flush();
    orm.em.clear();
  });

  afterEach(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  test.each([
    { where: { dept: 'odd' }, options: { limit: 10 }, ids: [1, 3], total: 2 },
    { where: { name: 'n2' }, options: { limit: 10 }, ids: [2], total: 1 },
    { where: {}, options: { limit: 2 }, ids: [1, 2], total: 4 },
    { where: { dept: 'odd' }, options: { limit: 1, offset: 1 }, ids: [3], total: 2 },
    { where: { dept: 'odd' }, options: { limit: 1, orderBy: { name: 'desc' } }, ids: [3], total: 2 },
  ] as const)('page of a TPT child with a joined to-many: $where $options', async ({ where, options, ids, total }) => {
    const [res, count] = await orm.em.findAndCount(Employee, where, {
      orderBy: { id: 'asc' },
      ...options,
      populate: ['pets'],
      strategy: 'joined',
    });

    expect(res.map(e => e.id)).toEqual(ids);
    expect(res.every(e => e.pets.length === 2)).toBe(true);
    expect(count).toBe(total);
  });

  test('update and delete of a TPT child filtered by a relation', async () => {
    await orm.em.nativeUpdate(Employee, { boss: { name: 'n1' } }, { dept: 'new' });
    const res = await orm.em.fork().findAll(Employee, { orderBy: { id: 'asc' } });
    expect(res.map(e => e.dept)).toEqual(['odd', 'new', 'new', 'new']);

    expect(await orm.em.nativeDelete(Employee, { boss: { name: 'n1' } })).toBe(3);
  });
});
