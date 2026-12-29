import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Animal = defineEntity({
  name: 'Animal',
  inheritance: 'tpt',
  properties: { id: p.integer().primary() },
});
const Dog = defineEntity({
  name: 'Dog',
  extends: Animal,
  properties: { walker: () => p.manyToOne(Owner).nullable() },
});
const Owner = defineEntity({
  name: 'Owner',
  properties: {
    id: p.integer().primary(),
    dog: () => p.manyToOne(Dog),
    pet: () => p.manyToOne(Animal).nullable(),
  },
});
const User = defineEntity({
  name: 'User',
  properties: { id: p.integer().primary(), pinned: () => p.manyToOne(Post).nullable() },
});
const Post = defineEntity({
  name: 'Post',
  properties: {
    id: p.integer().primary(),
    author: () => p.manyToOne(User),
    editor: () => p.manyToOne(User).nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Animal, Dog, Owner, User, Post], dbName: ':memory:' });
});

beforeEach(() => orm.schema.refresh());
afterAll(() => orm.close(true));

test('required relation wins over a nullable one to the same entity', async () => {
  const em = orm.em.fork();
  const user = em.create(User, { id: 1 });
  user.pinned = em.create(Post, { id: 1, author: user });
  await em.flush();

  const found = await orm.em.fork().findOneOrFail(User, 1);
  expect(found.pinned?.id).toBe(1);
});

test('required relation to a TPT subclass wins over a nullable one to its parent', async () => {
  const em = orm.em.fork();
  const existing = em.create(Dog, { id: 1 });
  await em.flush();

  // the first change set is an Owner, so its node is visited first by the commit order calculator
  em.create(Owner, { id: 1, dog: existing });
  const dog = em.create(Dog, { id: 2 });
  em.create(Owner, { id: 2, dog });
  await em.flush();

  expect(await orm.em.fork().count(Owner)).toBe(2);
});
