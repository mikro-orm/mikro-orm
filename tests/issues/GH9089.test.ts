import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Team = defineEntity({
  name: 'Team',
  filters: { alive: { name: 'alive', cond: { deleted: false }, default: true } },
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    deleted: p.boolean(),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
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
    entities: [Team, Tag, User],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  em.create(Tag, { id: 1 });
  em.create(Tag, { id: 2 });
  em.create(Team, { id: 1, name: 'Red', deleted: true });
  em.create(Team, { id: 2, name: 'Red', deleted: false });
  em.create(User, { id: 1, name: 'a', team: 1, tags: [1] });
  em.create(User, { id: 2, name: 'b', team: 2, tags: [1] });
  await em.flush();
});

async function getTags() {
  const users = await orm.em.fork().find(User, {}, { populate: ['tags'], filters: false, orderBy: { id: 1 } });
  return users.map(user => user.tags.getIdentifiers());
}

test('nativeUpdate keeps M:N items of rows excluded by a filter of a joined relation', async () => {
  const affected = await orm.em.fork().nativeUpdate(User, { team: { name: 'Red' } }, { name: 'z', tags: [2] });
  expect(affected).toBe(1);
  expect(await getTags()).toEqual([[1], [2]]);
});

test('nativeUpdate replaces M:N items of all matched rows when the filters are disabled', async () => {
  const affected = await orm.em
    .fork()
    .nativeUpdate(User, { team: { name: 'Red' } }, { name: 'z', tags: [2] }, { filters: false });
  expect(affected).toBe(2);
  expect(await getTags()).toEqual([[2], [2]]);
});
