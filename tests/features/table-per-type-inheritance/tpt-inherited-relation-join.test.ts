import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const City = defineEntity({
  name: 'City',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Person = defineEntity({
  name: 'Person',
  abstract: true,
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    city: () => p.manyToOne(City),
  },
});

const Employee = defineEntity({
  name: 'Employee',
  extends: Person,
  properties: {
    department: p.string(),
  },
});

const Manager = defineEntity({
  name: 'Manager',
  extends: Employee,
  properties: {
    level: p.integer(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [City, Person, Employee, Manager],
    dbName: ':memory:',
  });
  await orm.schema.create();

  orm.em.create(City, { id: 1, name: 'Prague' });
  orm.em.create(City, { id: 2, name: 'Brno' });
  orm.em.create(Manager, { id: 1, city: 1, department: 'a', level: 1 });
  orm.em.create(Manager, { id: 2, city: 2, department: 'b', level: 2 });
  orm.em.create(Manager, { id: 3, city: 1, department: 'c', level: 3 });
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

test('count and pagination can filter by a relation inherited from a TPT parent', async () => {
  const where = { city: { name: 'Prague' } };
  await expect(orm.em.count(Manager, where)).resolves.toBe(2);

  const [managers, total] = await orm.em.findAndCount(Manager, where, { limit: 1, orderBy: { id: 'asc' } });
  expect(managers.map(m => m.id)).toEqual([1]);
  expect(total).toBe(2);

  const cursor = await orm.em.findByCursor(Manager, { where, first: 1, orderBy: { id: 'asc' } });
  expect(cursor.items.map(m => m.id)).toEqual([1]);
  expect(cursor.totalCount).toBe(2);
});

test('query builder can join a relation inherited from a TPT parent', async () => {
  const managers = await orm.em
    .createQueryBuilder(Manager, 'm')
    .leftJoinAndSelect('m.city', 'c')
    .where({ 'c.name': 'Brno' })
    .getResult();
  expect(managers.map(m => [m.id, m.city.name])).toEqual([[2, 'Brno']]);
});
