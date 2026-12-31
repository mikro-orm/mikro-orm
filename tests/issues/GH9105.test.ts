import { MikroORM, defineEntity, p } from '@mikro-orm/sqlite';

const Parent = defineEntity({
  name: 'Parent',
  properties: {
    id: p.integer().primary(),
    kids: () => p.oneToMany(Kid).mappedBy('parent').orphanRemoval(),
    requiredKids: () => p.oneToMany(RequiredKid).mappedBy('parent').orphanRemoval(),
    profile: () => p.oneToOne(Profile).mappedBy('parent').orphanRemoval().nullable(),
  },
});

const Kid = defineEntity({
  name: 'Kid',
  properties: {
    id: p.integer().primary(),
    parent: () => p.manyToOne(Parent).nullable(),
  },
});

const RequiredKid = defineEntity({
  name: 'RequiredKid',
  properties: {
    id: p.integer().primary(),
    parent: () => p.manyToOne(Parent),
  },
});

const Profile = defineEntity({
  name: 'Profile',
  properties: {
    id: p.integer().primary(),
    parent: () => p.oneToOne(Parent).inversedBy('profile'),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Parent, Kid, RequiredKid, Profile],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.close(true);
});

test('GH 9105: orphanRemoval via collection.remove() inside transactional() on forked em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);
  await orm.em.fork().insertMany(RequiredKid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids', 'requiredKids'] });

  await em.transactional(async () => {
    parent.kids.remove(parent.kids[0]);
    parent.requiredKids.remove(parent.requiredKids[0]);
  });

  expect(await orm.em.fork().count(Kid)).toBe(1);
  expect(await orm.em.fork().count(RequiredKid)).toBe(1);
});

test('GH 9105: orphanRemoval via em.assign() inside transactional() on forked em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids'] });

  await em.transactional(async (tx) => {
    tx.assign(parent, { kids: [parent.kids[1].id] });
  });

  expect(await orm.em.fork().count(Kid)).toBe(1);
});

test('GH 9105: 1:1 orphanRemoval inside transactional() on forked em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Profile, [{ id: 1, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['profile'] });

  await em.transactional(async () => {
    parent.profile = null;
  });

  expect(await orm.em.fork().count(Profile)).toBe(0);
});

test('GH 9105: rolled-back transactional() restores orphanRemoval to outer em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids'] });

  await expect(
    em.transactional(async () => {
      parent.kids.remove(parent.kids[0]);
      throw new Error('rollback');
    }),
  ).rejects.toThrow('rollback');

  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 1, parent: { id: 1 } },
    { id: 2, parent: { id: 1 } },
  ]);

  // Flushing the outer em afterwards deletes the removed orphan rather than leaving an orphaned null FK
  await em.flush();
  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 2, parent: { id: 1 } },
  ]);
});

test('GH 9105: nested rollback restores orphanRemoval to outer transaction', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids'] });

  await em.transactional(async (tx) => {
    await expect(
      tx.transactional(async () => {
        parent.kids.remove(parent.kids[0]);
        throw new Error('inner rollback');
      }),
    ).rejects.toThrow('inner rollback');
  });

  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 2, parent: { id: 1 } },
  ]);
});

test('GH 9105: unrelated fork transaction does not steal orphanRemoval', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em1 = orm.em.fork();
  const parent = await em1.findOneOrFail(Parent, 1, { populate: ['kids'] });

  const em2 = orm.em.fork();
  await em2.transactional(async () => {
    parent.kids.remove(parent.kids[0]);
  });

  // Unrelated transaction did not delete kid 1
  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 1, parent: { id: 1 } },
    { id: 2, parent: { id: 1 } },
  ]);

  // Flushing em1 deletes kid 1
  await em1.flush();
  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 2, parent: { id: 1 } },
  ]);
});

test('GH 9105: flush inside transactional() followed by rollback restores orphanRemoval to outer em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids'] });

  await expect(
    em.transactional(async (tx) => {
      parent.kids.remove(parent.kids[0]);
      await tx.flush();
      throw new Error('rollback after flush');
    }),
  ).rejects.toThrow('rollback after flush');

  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 1, parent: { id: 1 } },
    { id: 2, parent: { id: 1 } },
  ]);

  await em.flush();
  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 2, parent: { id: 1 } },
  ]);
});

test('GH 9105: failed final flush in transactional() restores orphanRemoval to outer em', async () => {
  await orm.em.fork().insertMany(Parent, [{ id: 1 }]);
  await orm.em.fork().insertMany(Kid, [{ id: 1, parent: 1 }, { id: 2, parent: 1 }]);
  await orm.em.fork().insertMany(RequiredKid, [{ id: 1, parent: 1 }]);

  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids'] });

  await expect(
    em.transactional(async (tx) => {
      parent.kids.remove(parent.kids[0]);
      tx.persist(tx.create(RequiredKid, { id: 1, parent: 1 })); // duplicate PK causes flush failure
    }),
  ).rejects.toThrow();

  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 1, parent: { id: 1 } },
    { id: 2, parent: { id: 1 } },
  ]);

  await em.flush();
  expect(await orm.em.fork().find(Kid, {}, { orderBy: { id: 'asc' } })).toMatchObject([
    { id: 2, parent: { id: 1 } },
  ]);
});
