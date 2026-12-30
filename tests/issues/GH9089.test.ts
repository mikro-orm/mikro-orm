import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
  },
});

const Team = defineEntity({
  name: 'Team',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    deleted: p.boolean(),
  },
  filters: {
    alive: { name: 'alive', cond: { deleted: false }, default: true },
  },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    team: () => p.manyToOne(Team).nullable(),
    tags: () => p.manyToMany(Tag).owner(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Tag, Team, User],
    dbName: ':memory:',
  });
});

beforeEach(async () => {
  await orm.schema.refresh();
  const em = orm.em.fork();
  await em.insertMany(Tag, [{ id: 1 }, { id: 2 }]);
  await em.insertMany(Team, [
    { id: 1, name: 'Red', deleted: true },
    { id: 2, name: 'Red', deleted: false },
  ]);
  await em.insertMany(User, [
    { id: 1, name: 'a', team: 1, tags: [1] },
    { id: 2, name: 'b', team: 2, tags: [1] },
  ]);
});

afterAll(() => orm.close(true));

async function state() {
  const users = await orm.em.fork().findAll(User, { populate: ['tags'], orderBy: { id: 'asc' } });
  return users.map(user => [user.name, ...user.tags.getIdentifiers()]);
}

test('nativeUpdate keeps M:N items of rows excluded by a relation filter', async () => {
  const affected = await orm.em.fork().nativeUpdate(User, { team: { name: 'Red' } }, { name: 'z', tags: [2] });
  expect(affected).toBe(1);
  await expect(state()).resolves.toEqual([
    ['a', 1],
    ['z', 2],
  ]);
});

test('nativeUpdate with only the M:N property respects a relation filter', async () => {
  await orm.em.fork().nativeUpdate(User, { team: { name: 'Red' } }, { tags: [2] });
  await expect(state()).resolves.toEqual([
    ['a', 1],
    ['b', 2],
  ]);
});

test('nativeUpdate replaces M:N items of all matched rows when the relation filter is disabled', async () => {
  const affected = await orm.em
    .fork()
    .nativeUpdate(User, { team: { name: 'Red' } }, { name: 'z', tags: [2] }, { filters: { alive: false } });
  expect(affected).toBe(2);
  await expect(state()).resolves.toEqual([
    ['z', 2],
    ['z', 2],
  ]);
});
