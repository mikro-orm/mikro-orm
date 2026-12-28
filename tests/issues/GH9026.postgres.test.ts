import { defineEntity, MikroORM, p } from '@mikro-orm/postgresql';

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
    dbName: 'mikro_orm_test_gh_9026',
  });
});

beforeEach(async () => {
  await orm.schema.refresh();
  const em = orm.em.fork();
  await em.insertMany(Tag, [{ id: 1 }, { id: 2 }, { id: 3 }]);
  await em.insert(Team, { id: 1, name: 't1' });
  await em.insertMany(User, [
    { id: 1, name: 'a', team: 1, tags: [1] },
    { id: 2, name: 'b', tags: [1] },
    { id: 3, name: 'c', tags: [1] },
  ]);
});

afterAll(() => orm.close(true));

async function state() {
  const users = await orm.em.fork().findAll(User, { populate: ['tags'], orderBy: { id: 'asc' } });
  return users.map(user => [user.name, ...user.tags.getIdentifiers()]);
}

test('concurrent nativeUpdate calls keep only the M:N items of the one that updated the row', async () => {
  const affected = await Promise.all(
    [2, 3].map(tag => orm.em.fork().nativeUpdate(User, { id: 1, name: 'a' }, { name: `z${tag}`, tags: [tag] })),
  );
  const winner = affected[0] === 1 ? 2 : 3;
  expect(affected.toSorted()).toEqual([0, 1]);
  expect((await state())[0]).toEqual([`z${winner}`, winner]);
});

test('nativeUpdate with M:N property and a condition on a nullable relation', async () => {
  await orm.em.fork().nativeUpdate(User, { $or: [{ team: { name: 't1' } }, { name: 'b' }] }, { name: 'z', tags: [2] });
  await expect(state()).resolves.toEqual([
    ['z', 2],
    ['z', 2],
    ['c', 1],
  ]);
});

test('nativeUpdate with M:N property and unionWhere', async () => {
  await orm.em.fork().nativeUpdate(User, {}, { name: 'z', tags: [2] }, { unionWhere: [{ id: 1 }, { name: 'c' }] });
  await expect(state()).resolves.toEqual([
    ['z', 2],
    ['b', 1],
    ['z', 2],
  ]);
});
