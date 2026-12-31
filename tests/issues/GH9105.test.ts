import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Parent = defineEntity({
  name: 'Parent',
  properties: {
    id: p.integer().primary(),
    kids: () => p.oneToMany(Kid).mappedBy('parent').orphanRemoval(),
    pets: () => p.oneToMany(Pet).mappedBy('parent').orphanRemoval(),
    profile: () => p.oneToOne(Profile).mappedBy('parent').orphanRemoval().nullable(),
  },
});

const Kid = defineEntity({
  name: 'Kid',
  properties: {
    id: p.integer().primary(),
    name: p.string().unique().nullable(),
    parent: () => p.manyToOne(Parent).nullable(),
  },
});

const Pet = defineEntity({
  name: 'Pet',
  properties: { id: p.integer().primary(), parent: () => p.manyToOne(Parent) },
});

const Profile = defineEntity({
  name: 'Profile',
  properties: { id: p.integer().primary(), parent: () => p.oneToOne(Parent).owner().nullable() },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ dbName: ':memory:', entities: [Parent, Kid, Pet, Profile] });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const em = orm.em.fork();
  await em.insertMany(Parent, [{ id: 1 }]);
  await em.insertMany(Kid, [
    { id: 1, name: 'k1', parent: 1 },
    { id: 2, name: 'k2', parent: 1 },
  ]);
  await em.insertMany(Pet, [
    { id: 1, parent: 1 },
    { id: 2, parent: 1 },
  ]);
  await em.insertMany(Profile, [{ id: 1, parent: 1 }]);
});

afterAll(() => orm.close(true));

async function load() {
  const em = orm.em.fork();
  const parent = await em.findOneOrFail(Parent, 1, { populate: ['kids', 'pets', 'profile'] });

  return { em, parent };
}

async function kids() {
  const rows = await orm.em.fork().find(Kid, { parent: 1 }, { orderBy: { id: 1 } });
  // detached rows would mean the orphan was not removed
  await expect(orm.em.fork().count(Kid, { parent: null })).resolves.toBe(0);

  return rows.map(k => k.id);
}

test('removing from a collection', async () => {
  const { em, parent } = await load();
  await em.transactional(async () => {
    parent.kids.remove(parent.kids[0]);
    parent.pets.remove(parent.pets[0]);
  });
  await expect(kids()).resolves.toEqual([2]);
  await expect(orm.em.fork().count(Pet)).resolves.toBe(1);
  expect(em.getUnitOfWork().getOrphanRemoveStack().size).toBe(0);
  expect(em.getUnitOfWork().getById(Kid, 1)).toBeUndefined();
});

test('em.assign()', async () => {
  const { em, parent } = await load();
  await em.transactional(async tx => {
    tx.assign(parent, { kids: [2], pets: [2] });
  });
  await expect(kids()).resolves.toEqual([2]);
  await expect(orm.em.fork().count(Pet)).resolves.toBe(1);
});

test('1:1 orphan removal', async () => {
  const { em, parent } = await load();
  await em.transactional(async () => {
    parent.profile = null;
  });
  await expect(orm.em.fork().count(Profile)).resolves.toBe(0);
});

test('new entity removed before it is inserted', async () => {
  const { em, parent } = await load();
  const kid = em.create(Kid, { id: 3, parent });
  await em.transactional(async () => {
    parent.kids.remove(kid);
  });
  await expect(kids()).resolves.toEqual([1, 2]);
});

test('rollback before a flush keeps the removal scheduled', async () => {
  const { em, parent } = await load();
  const promise = em.transactional(async () => {
    parent.kids.remove(parent.kids[0]);
    throw new Error('rollback');
  });
  await expect(promise).rejects.toThrow('rollback');
  await expect(kids()).resolves.toEqual([1, 2]);

  await em.flush();
  await expect(kids()).resolves.toEqual([2]);
});

test('rollback after an explicit flush', async () => {
  const { em, parent } = await load();
  const promise = em.transactional(async tx => {
    parent.kids.remove(parent.kids[0]);
    await tx.flush();
    await expect(tx.fork({ keepTransactionContext: true }).count(Kid)).resolves.toBe(1);
    throw new Error('rollback');
  });
  await expect(promise).rejects.toThrow('rollback');
  await expect(kids()).resolves.toEqual([1, 2]);
});

test('failed final flush can be retried', async () => {
  const { em, parent } = await load();
  await orm.em.fork().insert(Kid, { id: 3, name: 'k3', parent: 1 });
  const promise = em.transactional(async () => {
    parent.kids.remove(parent.kids[0]);
    parent.kids[0].name = 'k3';
  });
  await expect(promise).rejects.toThrow(/unique/i);
  await expect(kids()).resolves.toEqual([1, 2, 3]);

  parent.kids[0].name = 'k4';
  await em.transactional(tx => tx.flush());
  await expect(kids()).resolves.toEqual([2, 3]);
});

test('nested transactions', async () => {
  const { em, parent } = await load();
  await em.transactional(async tx1 => {
    await tx1.transactional(async () => {
      parent.kids.remove(parent.kids[0]);
    });
    await expect(tx1.fork({ keepTransactionContext: true }).count(Kid)).resolves.toBe(1);
  });
  await expect(kids()).resolves.toEqual([2]);
  expect(em.getUnitOfWork().getById(Kid, 1)).toBeUndefined();
});

test('nested transaction rollback keeps the removal scheduled for the outer one', async () => {
  const { em, parent } = await load();
  await em.transactional(async tx1 => {
    const promise = tx1.transactional(async () => {
      parent.kids.remove(parent.kids[0]);
      throw new Error('rollback');
    });
    await expect(promise).rejects.toThrow('rollback');
    await expect(tx1.fork({ keepTransactionContext: true }).count(Kid)).resolves.toBe(2);
  });
  await expect(kids()).resolves.toEqual([2]);
});

test('transaction of an unrelated fork does not pick up the removal', async () => {
  const { em, parent } = await load();
  await orm.em.fork().transactional(async () => {
    parent.kids.remove(parent.kids[0]);
  });
  await expect(kids()).resolves.toEqual([1, 2]);

  await em.flush();
  await expect(kids()).resolves.toEqual([2]);
});

test('removal scheduled before the transaction can be cancelled inside it', async () => {
  const { em, parent } = await load();
  const kid = parent.kids[0];
  parent.kids.remove(kid);
  await em.transactional(async () => {
    parent.kids.add(kid);
  });
  await expect(kids()).resolves.toEqual([1, 2]);

  await em.flush();
  await expect(kids()).resolves.toEqual([1, 2]);
});

test('removal cancelled and flushed inside the transaction can be scheduled again', async () => {
  const { em, parent } = await load();
  const kid = parent.kids[0];
  parent.kids.remove(kid);
  await em.transactional(async tx => {
    parent.kids.add(kid);
    await tx.flush();
    parent.kids.remove(kid);
  });
  await expect(kids()).resolves.toEqual([2]);
});

test('removal can be cancelled after a failed flush of a nested transaction', async () => {
  const { em, parent } = await load();
  const kid = parent.kids[0];
  await em.transactional(async tx1 => {
    parent.kids.remove(kid);
    const promise = tx1.transactional(async tx2 => {
      tx2.create(Kid, { id: 3, name: 'k2' });
    });
    await expect(promise).rejects.toThrow(/unique/i);
    parent.kids.add(kid);
  });
  await expect(kids()).resolves.toEqual([1, 2]);
});

test('removal scheduled before the transaction can be cancelled inside it with global context', async () => {
  const orm2 = await MikroORM.init({
    dbName: ':memory:',
    entities: [Parent, Kid, Pet, Profile],
    allowGlobalContext: true,
  });
  await orm2.schema.create();
  orm2.em.create(Parent, { id: 1, kids: [{ id: 1 }, { id: 2 }] });
  await orm2.em.flush();
  orm2.em.clear();

  const parent = await orm2.em.findOneOrFail(Parent, 1, { populate: ['kids'] });
  const kid = parent.kids[0];
  parent.kids.remove(kid);
  await orm2.em.transactional(async () => {
    parent.kids.add(kid);
  });
  await expect(orm2.em.fork().count(Kid)).resolves.toBe(2);

  await orm2.em.transactional(async () => {
    parent.kids.remove(kid);
  });
  await expect(orm2.em.fork().count(Kid)).resolves.toBe(1);
  await orm2.close(true);
});
