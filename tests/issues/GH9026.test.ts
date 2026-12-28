import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Tag = defineEntity({
  name: 'Tag',
  properties: { id: p.integer().primary() },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    tags: () => p.manyToMany(Tag).owner(),
  },
  filters: {
    named: { name: 'named', cond: { name: { $ne: 'hidden' } }, default: false },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Tag, User], dbName: ':memory:' });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  em.create(Tag, { id: 1 });
  em.create(Tag, { id: 2 });
  em.create(User, { id: 1, name: 'a', tags: [1] });
  em.create(User, { id: 2, name: 'b', tags: [1] });
  em.create(User, { id: 3, name: 'hidden', tags: [1] });
  await em.flush();
});

afterAll(() => orm.close(true));

async function state() {
  const users = await orm.em.fork().findAll(User, { populate: ['tags'], orderBy: { id: 'asc' }, filters: false });
  return users.map(user => [user.id, user.name, user.tags.getIdentifiers()]);
}

test('nativeUpdate replaces the M:N collection of the row matched by its PK', async () => {
  await expect(orm.em.fork().nativeUpdate(User, { id: 1 }, { name: 'z', tags: [2] })).resolves.toBe(1);
  await expect(state()).resolves.toEqual([
    [1, 'z', [2]],
    [2, 'b', [1]],
    [3, 'hidden', [1]],
  ]);
});

test.each([
  ['a PK operator', { id: { $in: [1, 2] } }],
  ['a non-PK condition', { name: { $in: ['a', 'b'] } }],
  ['a PK combined with another condition', { id: { $ne: 3 }, name: { $ne: 'hidden' } }],
])('nativeUpdate replaces the M:N collection of every row matched by %s', async (_, where) => {
  await expect(orm.em.fork().nativeUpdate(User, where, { name: 'z', tags: [2] })).resolves.toBe(2);
  await expect(state()).resolves.toEqual([
    [1, 'z', [2]],
    [2, 'z', [2]],
    [3, 'hidden', [1]],
  ]);
});

test('nativeUpdate replaces the M:N collection of every row when the condition is empty', async () => {
  await expect(orm.em.fork().nativeUpdate(User, {}, { name: 'z', tags: [2] })).resolves.toBe(3);
  await expect(state()).resolves.toEqual([
    [1, 'z', [2]],
    [2, 'z', [2]],
    [3, 'z', [2]],
  ]);
});

test('nativeUpdate replaces the M:N collection when no other property is updated', async () => {
  await orm.em.fork().nativeUpdate(User, { name: 'b' }, { tags: [1, 2] });
  await expect(state()).resolves.toEqual([
    [1, 'a', [1]],
    [2, 'b', [1, 2]],
    [3, 'hidden', [1]],
  ]);
});

test('nativeUpdate keeps the M:N collections when the condition matches no row', async () => {
  await expect(orm.em.fork().nativeUpdate(User, { id: 1, name: 'nope' }, { name: 'z', tags: [2] })).resolves.toBe(0);
  await expect(state()).resolves.toEqual([
    [1, 'a', [1]],
    [2, 'b', [1]],
    [3, 'hidden', [1]],
  ]);
});

test('nativeUpdate replaces the M:N collection with an active filter', async () => {
  const em = orm.em.fork();
  await expect(em.nativeUpdate(User, { id: 1 }, { name: 'z', tags: [2] }, { filters: ['named'] })).resolves.toBe(1);
  await expect(em.nativeUpdate(User, { id: 3 }, { name: 'z', tags: [2] }, { filters: ['named'] })).resolves.toBe(0);
  await expect(state()).resolves.toEqual([
    [1, 'z', [2]],
    [2, 'b', [1]],
    [3, 'hidden', [1]],
  ]);
});
