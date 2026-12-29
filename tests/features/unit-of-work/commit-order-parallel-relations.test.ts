import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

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
  orm = await MikroORM.init({ entities: [User, Post], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('required relation wins over a nullable one to the same entity', async () => {
  const em = orm.em.fork();
  const user = em.create(User, { id: 1 });
  user.pinned = em.create(Post, { id: 1, author: user });
  await em.flush();

  const found = await orm.em.fork().findOneOrFail(User, 1);
  expect(found.pinned?.id).toBe(1);
});
