import { Collection, type Dictionary, type EntityClass, MikroORM, PrimaryKeyProp, Utils } from '@mikro-orm/sql';
import { PLATFORMS } from '../../bootstrap.js';
import { mockLogger, randomDbName } from '../../helpers.js';
import {
  Entity,
  Filter,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property({ unique: true, nullable: true })
  code?: string;

  @ManyToMany(() => Workspace, w => w.users, { owner: true })
  workspaces = new Collection<Workspace>(this);

  @ManyToMany(() => Tag)
  tags = new Collection<Tag>(this);

  @ManyToMany(() => User, u => u.followers, { owner: true })
  following = new Collection<User>(this);

  @ManyToMany(() => User, u => u.following)
  followers = new Collection<User>(this);

  @OneToMany(() => Task, t => t.owner)
  tasks = new Collection<Task>(this);

  @OneToMany(() => Task, t => t.owner, { where: { done: false } })
  openTasks = new Collection<Task>(this);

  @OneToMany(() => Task, t => t.reviewer)
  reviews = new Collection<Task>(this);

  @ManyToMany({ entity: () => Workspace, pivotEntity: () => Membership })
  memberOf = new Collection<Workspace>(this);

  @OneToMany(() => Membership, m => m.user)
  memberships = new Collection<Membership>(this);

  @ManyToMany({ entity: () => Workspace, pivotTable: 'user_big', where: { size: { $gt: 10 } } })
  bigWorkspaces = new Collection<Workspace>(this);
}

@Entity()
@Filter({ name: 'notArchived', cond: { archived: false }, default: false })
class Workspace {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @Property({ default: 0 })
  size: number = 0;

  @Property({ default: false })
  archived: boolean = false;

  @ManyToMany(() => User, u => u.workspaces)
  users = new Collection<User>(this);

  @OneToMany(() => Task, t => t.workspace)
  tasks = new Collection<Task>(this);

  @OneToMany(() => Membership, m => m.workspace)
  memberships = new Collection<Membership>(this);
}

@Entity()
class Tag {
  @PrimaryKey()
  id!: number;

  @Property()
  label!: string;
}

@Entity()
class Task {
  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @Property()
  done: boolean = false;

  @ManyToOne(() => User)
  owner!: User;

  @ManyToOne(() => User, { nullable: true, targetKey: 'code' })
  reviewer?: User;

  @ManyToOne(() => Workspace, { nullable: true })
  workspace?: Workspace;

  @ManyToMany(() => Tag)
  tags = new Collection<Tag>(this);

  @OneToMany(() => Note, n => n.task)
  notes = new Collection<Note>(this);
}

@Entity()
class Note {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Task, { nullable: true })
  task?: Task;

  @ManyToOne(() => User, { nullable: true, targetKey: 'code' })
  author?: User;
}

@Entity()
class Membership {
  [PrimaryKeyProp]?: ['user', 'workspace'];

  @ManyToOne(() => User, { primary: true })
  user!: User;

  @ManyToOne(() => Workspace, { primary: true })
  workspace!: Workspace;

  @Property()
  role!: string;

  @OneToMany(() => Invite, i => i.membership)
  invites = new Collection<Invite>(this);
}

@Entity()
class Invite {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Membership)
  membership!: Membership;
}

const ids = (rows: { id: number }[]) => rows.map(r => r.id).sort();

// replaces all collections of the entity with their `asQuery()` value
const asQuery = <T extends object>(entity: T) =>
  new Proxy(entity, {
    get(target, key) {
      const value = target[key as keyof T];
      return Collection.isCollection(value) ? value.asQuery() : value;
    },
  });

const options = {
  sqlite: {},
  postgresql: {},
  mysql: { port: 3308 },
  mssql: { password: 'Root.Root', schemaGenerator: { createForeignKeyConstraints: false } },
};

// every condition is checked with an unloaded collection, and has to give the same result with a loaded one
const cases: [string, EntityClass<{ id: number }>, (u: User) => any, number[]][] = [
  ['pk, m:n owner', Workspace, u => ({ id: u.workspaces }), [1, 2]],
  ['pk, m:n inverse', User, u => ({ id: u.followers }), [2]],
  ['pk, m:n self-reference', User, u => ({ id: u.following }), [2, 3]],
  ['pk, m:n without inverse', Tag, u => ({ id: u.tags }), [1, 2]],
  ['pk, m:n custom pivot entity', Workspace, u => ({ id: u.memberOf }), [4, 5]],
  ['pk, m:n with where', Workspace, u => ({ id: u.bigWorkspaces }), [3, 4]],
  ['pk, 1:m', Task, u => ({ id: u.tasks }), [1, 2]],
  ['pk, 1:m with where', Task, u => ({ id: u.openTasks }), [1]],
  ['pk, 1:m targetKey', Task, u => ({ id: u.reviews }), [4]],
  ['$or', Workspace, u => ({ $or: [{ id: { $in: [1, 5] } }, { id: u.workspaces }] }), [1, 2, 5]],
  ['$or 1:m', Task, u => ({ $or: [{ id: 4 }, { id: u.tasks }] }), [1, 2, 4]],
  ['$and', Workspace, u => ({ $and: [{ id: u.workspaces }, { name: 'w2' }] }), [2]],
  ['$and of two', Task, u => ({ $and: [{ id: u.tasks }, { id: u.openTasks }] }), [1]],
  ['$not', Workspace, u => ({ $not: { id: u.workspaces } }), [3, 4, 5]],
  ['$not 1:m', Task, u => ({ $not: { id: u.tasks } }), [3, 4]],
  ['$not 1:m nullable fk', Task, u => ({ $not: { id: u.reviews } }), [1, 2, 3]],
  ['$in', Workspace, u => ({ id: { $in: u.workspaces } }), [1, 2]],
  ['$eq', Workspace, u => ({ id: { $eq: u.workspaces } }), [1, 2]],
  ['$nin', Workspace, u => ({ id: { $nin: u.workspaces } }), [3, 4, 5]],
  ['$ne', Workspace, u => ({ id: { $ne: u.workspaces } }), [3, 4, 5]],
  ['$nin 1:m nullable fk', Task, u => ({ id: { $nin: u.reviews } }), [1, 2, 3]],
  ['$nin with siblings', Workspace, u => ({ id: { $nin: u.workspaces, $lt: 5 } }), [3, 4]],
  ['$in 1:m with siblings', Task, u => ({ id: { $in: u.tasks, $gt: 1 } }), [2]],
  ['colliding operators', Workspace, u => ({ id: { $nin: [3], $ne: u.workspaces } }), [4, 5]],
  ['colliding operators after', Workspace, u => ({ id: { $eq: u.workspaces, $in: [2, 3] } }), [2]],
  ['two collections', Workspace, u => ({ id: { $in: u.bigWorkspaces, $nin: u.workspaces } }), [3, 4]],
  ['root operator', Workspace, u => ({ $in: u.workspaces }), [1, 2]],
  ['root operator with siblings', Workspace, u => ({ $nin: u.workspaces, name: 'w3' }), [3]],
  ['sibling key', Task, u => ({ id: u.tasks, owner: 2 }), []],
  ['sibling key before', Task, u => ({ owner: 1, id: u.tasks, title: 't2' }), [2]],
  ['sibling $and', Task, u => ({ id: u.tasks, owner: 1, $and: [{ title: 't1' }] }), [1]],
  ['sibling $and before', Task, u => ({ $and: [{ title: 't1' }], owner: 1, id: u.tasks }), [1]],
  ['m:1', Task, u => ({ workspace: u.workspaces }), [1, 3]],
  ['m:1 pk', Task, u => ({ workspace: { id: u.workspaces } }), [1, 3]],
  ['m:1 $nin', Task, u => ({ workspace: { $nin: u.workspaces } }), [2]],
  ['m:1 pk with siblings', Task, u => ({ workspace: { id: u.workspaces, name: 'w2' } }), [3]],
  ['m:1 to 1:m', Note, u => ({ task: u.tasks }), [1]],
  ['m:1 to 1:m with siblings', Note, u => ({ task: { id: u.tasks, title: 't1' } }), [1]],
  ['m:1 to 1:m $or', Note, u => ({ $or: [{ task: u.tasks }, { task: null }] }), [1, 3]],
  ['m:1 targetKey', Note, u => ({ author: u.following }), [2]],
  ['m:1 pk targetKey', Note, u => ({ author: { id: u.following, name: 'u2' } }), [2]],
  ['m:n', Task, u => ({ tags: u.tags }), [1, 2]],
  ['m:n $nin', Workspace, u => ({ users: { $some: { id: u.following } } }), [1, 2, 3]],
  ['m:n $none', Task, u => ({ tags: { $none: { id: u.tags } } }), [3, 4]],
  ['m:n $every', Task, u => ({ tags: { $every: { id: u.tags } } }), [1, 4]],
  ['1:m $none 1:m', User, u => ({ tasks: { $none: { id: u.tasks } } }), [2, 3]],
  ['1:m', Workspace, u => ({ tasks: u.tasks }), [1, 3]],
  ['nested', User, u => ({ tasks: { workspace: u.workspaces } }), [1, 2]],
  ['deeply nested', Note, u => ({ task: { workspace: { users: u.following } } }), [1, 2]],
  ['composite relation', Invite, u => ({ membership: u.memberships }), [1, 2]],
  ['composite relation $nin', Invite, u => ({ membership: { $nin: u.memberships } }), [3]],
];

describe.each(Utils.keys(options))('collections as filter values [%s]', type => {
  let orm: MikroORM<any>;

  beforeAll(async () => {
    orm = await MikroORM.init({
      metadataProvider: ReflectMetadataProvider,
      entities: [User, Workspace, Tag, Task, Note, Membership, Invite],
      driver: PLATFORMS[type] as any,
      dbName: type === 'sqlite' ? ':memory:' : randomDbName(),
      ...options[type],
      compiledQueryCache: { enabled: true },
    });
    await orm.schema.refresh();

    const em = orm.em.fork();
    for (const id of [1, 2, 3, 4, 5]) {
      em.create(Workspace, { id, name: `w${id}`, size: id * 5, archived: id === 2 });
      em.create(Tag, { id, label: `t${id}` });
    }
    for (const id of [1, 2, 3]) {
      em.create(User, { id, name: `u${id}`, code: `c${id}` });
    }
    await em.flush();
    const w = (id: number) => em.getReference(Workspace, id);
    const u = (id: number) => em.getReference(User, id);
    const t = (id: number) => em.getReference(Tag, id);
    u(1).workspaces.add(w(1), w(2));
    u(2).workspaces.add(w(1), w(2), w(3));
    u(1).tags.add(t(1), t(2));
    u(1).following.add(u(2), u(3));
    u(2).following.add(u(1));
    u(1).bigWorkspaces.add(w(1), w(3), w(4));
    em.create(Membership, { user: u(1), workspace: w(4), role: 'admin', invites: [{ id: 1 }] });
    em.create(Membership, { user: u(1), workspace: w(5), role: 'member', invites: [{ id: 2 }] });
    em.create(Membership, { user: u(2), workspace: w(4), role: 'member', invites: [{ id: 3 }] });
    em.create(Task, { id: 1, title: 't1', done: false, owner: u(1), workspace: w(1), tags: [t(1)], reviewer: u(2) });
    em.create(Task, { id: 2, title: 't2', done: true, owner: u(1), workspace: w(3), tags: [t(2), t(3)] });
    em.create(Task, { id: 3, title: 't3', done: false, owner: u(2), workspace: w(2), tags: [t(4)], reviewer: u(2) });
    em.create(Task, { id: 4, title: 't4', done: false, owner: u(2), reviewer: u(1) });
    em.create(Note, { id: 1, task: 1, author: u(1) });
    em.create(Note, { id: 2, task: 3, author: u(2) });
    em.create(Note, { id: 3 });
    await em.flush();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  const rollback = async (cb: (em: typeof orm.em) => Promise<void>) => {
    const em = orm.em.fork();
    await em.begin();

    try {
      await cb(em);
    } finally {
      await em.rollback();
    }
  };

  test.each(cases)('%s', async (name, entity, where, expected) => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    const cond = where(user);

    // tuples cannot be compared with a sub-query there
    if (type === 'mssql' && name.startsWith('composite')) {
      await expect(em.fork().find(entity, cond)).rejects.toThrow('load User.memberships first');
      await em.populate(user, ['memberships']);
      expect(ids(await em.fork().find(entity, cond))).toEqual(expected);
      await expect(em.fork().find(entity, where(asQuery(user)))).rejects.toThrow('use it without `asQuery()`');
      return;
    }

    const keys = JSON.stringify(Object.keys(cond));
    expect(ids(await em.fork().find(entity, cond))).toEqual(expected);
    expect(await em.fork().count(entity, cond)).toBe(expected.length);
    const [rows, count] = await em.fork().findAndCount(entity, cond, { limit: 10, orderBy: { id: 1 } });
    expect([ids(rows as any), count]).toEqual([expected, expected.length]);
    expect(((await em.fork().findOne(entity, cond, { orderBy: { id: 1 } })) as any)?.id).toBe(expected[0]);
    const streamed: any[] = [];
    for await (const row of em.fork().stream(entity, { where: cond, orderBy: { id: 1 } })) {
      streamed.push(row);
    }
    expect([...new Set(ids(streamed))]).toEqual(expected);
    expect(JSON.stringify(Object.keys(cond))).toBe(keys);
    expect(user.workspaces.isInitialized()).toBe(false);

    const em2 = orm.em.fork();
    const loaded = await em2.findOneOrFail(User, 1, { populate: ['*'] });
    expect(ids(await em2.fork().find(entity, where(loaded)))).toEqual(expected);
    expect(await em2.fork().count(entity, where(loaded))).toBe(expected.length);

    // what is loaded does not matter with `asQuery()`
    const em3 = orm.em.fork();
    const narrowed = await em3.findOneOrFail(User, 1);
    const collections = Object.values(narrowed).filter(v => Collection.isCollection(v)) as Collection<any>[];

    for (const coll of collections) {
      await coll.init({ where: coll === narrowed.memberships ? { role: 'none' } : { id: -1 } });
    }

    const state = () => collections.map(c => [c.isInitialized(), c.isDirty(), c.isPartial(), c.getItems()]);
    const before = state();
    expect(collections.map(c => c.length)).toEqual(collections.map(() => 0));
    expect(ids(await em3.fork().find(entity, where(asQuery(narrowed))))).toEqual(expected);
    expect(await em3.fork().count(entity, where(asQuery(narrowed)))).toBe(expected.length);
    expect(state()).toEqual(before);
  });

  test('collection as the whole condition', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1, { populate: ['memberships'] });
    expect(ids(await em.fork().find(Task, user.tasks as any))).toEqual([1, 2]);
    expect(await em.fork().count(Membership, user.memberships as any)).toBe(2);
  });

  test('native update and delete', async () => {
    await rollback(async em => {
      const user = await em.findOneOrFail(User, 1);

      expect(await em.nativeUpdate(Task, { id: user.tasks }, { title: 'a' })).toBe(2);
      expect(await em.nativeUpdate(Task, { id: { $nin: user.tasks } }, { title: 'b' })).toBe(2);
      expect(await em.nativeUpdate(Task, { id: user.openTasks }, { title: 'c' })).toBe(1);
      expect(await em.nativeUpdate(Task, { workspace: user.workspaces }, { title: 'd' })).toBe(2);
      expect(await em.nativeUpdate(Workspace, { id: user.workspaces }, { name: 'e' })).toBe(2);
      expect(await em.nativeUpdate(User, { id: user.following }, { name: 'f' })).toBe(2);
      const tasks = await em.fork({ keepTransactionContext: true }).find(Task, {}, { orderBy: { id: 1 } });
      expect(tasks.map(t => t.title)).toEqual(['d', 'a', 'd', 'b']);

      expect(await em.nativeDelete(Note, { task: user.tasks })).toBe(1);
      expect(await em.nativeDelete(Invite, { membership: { user: user.following } })).toBe(1);
    });
  });

  test('query builder', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    const qb = (where: any) => em.createQueryBuilder(Workspace, 'w').where(where).orderBy({ id: 1 });

    // `w1` has two users, so joining the pivot table would return it twice
    expect(ids(await qb({ $or: [{ id: [1, 5] }, { users: user }] }).execute())).toEqual([1, 1, 2, 5]);
    expect(ids(await qb({ $or: [{ id: [1, 5] }, { id: user.workspaces }] }).execute())).toEqual([1, 2, 5]);
    expect(ids(await qb({ 'w.id': user.workspaces }).getResultList())).toEqual([1, 2]);
    expect(ids(await qb({ 'w.id': { $nin: user.workspaces } }).getResultList())).toEqual([3, 4, 5]);
    const tasks = em.createQueryBuilder(Task, 't').leftJoin('t.workspace', 'w');
    expect(ids(await tasks.where({ 't.id': user.tasks, 'w.id': user.workspaces } as any).getResultList())).toEqual([1]);
    expect(
      await em.createQueryBuilder(Task).update({ done: true }).where({ id: user.reviews }).execute(),
    ).toMatchObject({ affectedRows: 1 });
    await em.createQueryBuilder(Task).update({ done: false }).where({ id: 4 }).execute();
  });

  test('collection state', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);

    // unflushed changes are not visible
    await user.tasks.init();
    await user.tags.init();
    user.tasks.add(em.getReference(Task, 3));
    user.tags.removeAll();
    expect(ids(await em.fork().find(Task, { id: user.tasks }))).toEqual([1, 2]);
    expect(ids(await em.fork().find(Tag, { id: user.tags }))).toEqual([1, 2]);

    // loaded items are used without querying the relation again, including an empty list
    const mock = mockLogger(orm, ['query']);
    const user3 = await em.fork().findOneOrFail(User, 3, { populate: ['workspaces', 'tasks', 'followers'] });
    mock.mockReset();
    expect(await em.fork().find(Workspace, { id: user3.workspaces })).toEqual([]);
    expect(await em.fork().count(Workspace, { id: { $nin: user3.workspaces } })).toBe(5);
    expect(await em.fork().find(Note, { task: user3.tasks })).toEqual([]);
    expect(ids(await em.fork().find(User, { id: user3.followers }))).toEqual([1]);
    expect(mock.mock.calls).toHaveLength(4);
    mock.mock.calls.forEach(call => expect(call[0]).not.toMatch(/user_workspaces|user_following|owner_id. =/));
  });

  test('narrowed collections are used as loaded', async () => {
    const find = async (entity: any, where: any) => ids(await orm.em.fork().find(entity, where));
    const user = await orm.em.fork().findOneOrFail(User, 1);

    await user.tasks.init({ where: { title: 't1' } });
    expect(await find(Task, { id: user.tasks })).toEqual([1]);
    expect(await find(Task, { id: { $nin: user.tasks } })).toEqual([2, 3, 4]);

    await user.workspaces.init({ where: { name: 'w1' } });
    expect(await find(Workspace, { id: user.workspaces })).toEqual([1]);
    expect(await find(Workspace, { id: { $nin: user.workspaces } })).toEqual([2, 3, 4, 5]);

    await user.workspaces.matching({ where: { name: 'w2' }, store: true });
    expect(await find(Workspace, { id: user.workspaces })).toEqual([2]);

    const em = orm.em.fork();
    const [limited] = await em.find(User, 1, {
      populate: ['tasks'],
      populateHints: { tasks: { limit: 1, orderBy: { id: 1 } } },
    });
    expect(await find(Task, { id: limited.tasks })).toEqual([1]);

    // conditions on the owner and reloading always cover the whole relation
    expect(await find(Task, { owner: user })).toEqual([1, 2]);
    expect(await find(Workspace, { users: user })).toEqual([1, 2]);
    expect(await find(Workspace, { users: { $none: { id: user.id } } })).toEqual([3, 4, 5]);
    const reloaded = await orm.em.fork().findOneOrFail(User, 1);
    await reloaded.tasks.init({ where: { title: 't1' } });
    await reloaded.workspaces.init({ where: { name: 'w1' } });
    await reloaded.tasks.init();
    await reloaded.workspaces.init();
    expect(await find(Task, { id: reloaded.tasks })).toEqual([1, 2]);
    expect(await find(Workspace, { id: { $nin: reloaded.workspaces } })).toEqual([3, 4, 5]);
  });

  test('asQuery() ignores the loaded state', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    await user.tasks.init({ where: { title: 't1' } });
    await user.openTasks.init({ where: { title: 'none' } });
    await user.workspaces.init({ where: { name: 'w1' } });
    await user.bigWorkspaces.matching({ where: { name: 'w3' }, store: true });
    user.tags.add(em.getReference(Tag, 5));
    const find = async (entity: any, where: any) => ids(await orm.em.fork().find(entity, where));

    const mock = mockLogger(orm, ['query']);
    expect(await find(Task, { id: user.tasks.asQuery() })).toEqual([1, 2]);
    expect(await find(Task, { id: { $nin: user.tasks.asQuery() } })).toEqual([3, 4]);
    expect(await find(Workspace, { id: user.workspaces.asQuery() })).toEqual([1, 2]);
    expect(await find(Workspace, { id: { $nin: user.workspaces.asQuery() } })).toEqual([3, 4, 5]);
    expect(await find(Task, { workspace: user.workspaces.asQuery() })).toEqual([1, 3]);
    // the `where` of the relation is kept
    expect(await find(Task, { id: user.openTasks.asQuery() })).toEqual([1]);
    expect(await find(Workspace, { id: user.bigWorkspaces.asQuery() })).toEqual([3, 4]);
    expect(await find(Tag, { id: user.tags.asQuery() })).toEqual([1, 2]);
    // other collections in the same condition are used as loaded
    expect(await find(Workspace, { id: { $in: user.workspaces.asQuery(), $nin: user.workspaces } })).toEqual([2]);
    expect(mock.mock.calls).toHaveLength(9);

    expect(user.tasks.getItems().map(t => t.id)).toEqual([1]);
    expect(user.tasks.isPartial()).toBe(true);
    expect(user.workspaces.getItems().map(w => w.id)).toEqual([1]);
    expect(user.tags.isDirty()).toBe(true);
    expect(user.tags.isInitialized()).toBe(false);
    expect(await find(Workspace, { id: user.workspaces })).toEqual([1]);

    // conditions on the owner do not know about the `where` of the collection
    expect(await find(Task, { owner: user })).toEqual([1, 2]);
  });

  test('asQuery() in native update and delete', async () => {
    await rollback(async em => {
      const user = await em.findOneOrFail(User, 1);
      await user.tasks.init({ where: { title: 't1' } });
      await user.workspaces.init({ where: { name: 'w1' } });
      expect(await em.nativeUpdate(Task, { id: user.tasks.asQuery() }, { title: 'a' })).toBe(2);
      expect(await em.nativeUpdate(Task, { id: { $nin: user.tasks.asQuery() } }, { title: 'b' })).toBe(2);
      expect(await em.nativeUpdate(Workspace, { id: { $nin: user.workspaces.asQuery() } }, { name: 'c' })).toBe(3);
      expect(await em.nativeDelete(Note, { task: { $nin: user.tasks.asQuery() } })).toBe(1);
      expect(await em.nativeDelete(Note, { task: user.tasks.asQuery() })).toBe(1);
    });
  });

  test('where is not mutated and can be reused', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    const and = [{ title: 't1' }];
    const nin = { $nin: user.reviews, $ne: 9 };
    const where = { id: user.tasks, owner: 1, $and: and, $or: [{ id: nin }] };
    expect(ids(await em.fork().find(Task, where))).toEqual([1]);
    expect(Object.keys(where)).toEqual(['id', 'owner', '$and', '$or']);
    expect(where.$and).toBe(and);
    expect(where.$or[0].id).toBe(nin);
    expect(Object.keys(nin)).toEqual(['$nin', '$ne']);
    expect(where.id).toBe(user.tasks);
    expect(and).toEqual([{ title: 't1' }]);
    expect(nin.$nin).toBe(user.reviews);
    expect(ids(await em.fork().find(Task, where))).toEqual([1]);
  });

  test('populating the relation of the collection', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);

    for (const strategy of ['joined', 'select-in', 'balanced'] as const) {
      for (const populateWhere of ['all', 'infer'] as const) {
        const rows = await em
          .fork()
          .find(
            Workspace,
            { id: user.workspaces },
            { populate: ['users'], strategy, populateWhere, orderBy: { id: 1 }, limit: 5 },
          );
        expect(
          rows.map(w =>
            w.users
              .getItems()
              .map(u => u.id)
              .sort(),
          ),
        ).toEqual([
          [1, 2],
          [1, 2],
        ]);
      }
    }
  });

  test('filters of the target entity', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    const filters = { notArchived: true };

    // applied to the queried entity, but not to conditions on relations
    expect(ids(await em.fork().find(Workspace, { id: user.workspaces }, { filters }))).toEqual([1]);
    expect(ids(await em.fork().find(Task, { workspace: user.workspaces }, { filters }))).toEqual([1, 3]);
    expect(ids(await em.fork().find(Task, { workspace: { id: [1, 2] } }, { filters }))).toEqual([1, 3]);

    // but a collection loaded with them holds only the matching items
    await user.workspaces.init({ filters });
    expect(ids(await em.fork().find(Task, { workspace: user.workspaces }))).toEqual([1]);
  });

  test('filter callbacks and compiled query cache', async () => {
    const users = await orm.em.fork().find(User, {}, { orderBy: { id: 1 } });
    const loaded = await orm.em.fork().find(User, {}, { orderBy: { id: 1 }, populate: ['workspaces', 'tasks'] });
    const em = orm.em.fork();
    em.addFilter({
      name: 'mine',
      cond: (args: Dictionary) => ({ id: args.user.workspaces }),
      entity: Workspace,
      default: false,
    });

    for (let i = 0; i < 12; i++) {
      const user = [users, loaded][i % 2][(i >> 1) % 3];
      const workspaces = [[1, 2], [1, 2, 3], []][user.id - 1];
      const tasks = [[1, 2], [3, 4], []][user.id - 1];
      const filters = { mine: { user } };
      expect(ids(await em.fork().find(Workspace, { id: user.workspaces }))).toEqual(workspaces);
      expect(await em.fork().count(Workspace, { id: user.workspaces })).toBe(workspaces.length);
      expect(ids(await em.fork().find(Task, { id: user.tasks }))).toEqual(tasks);
      expect(ids(await em.fork().find(Workspace, {}, { filters }))).toEqual(workspaces);
      const row = await em.fork().findOne(Workspace, { id: user.workspaces }, { orderBy: { id: 1 } });
      expect(row?.id).toBe(workspaces[0]);
    }
  });

  test('static filter conditions and compiled query cache', async () => {
    const users = await orm.em.fork().find(User, {}, { orderBy: { id: 1 } });

    for (let i = 0; i < 12; i++) {
      const em = orm.em.fork();
      em.addFilter({ name: 'mine', cond: { id: users[i % 2].workspaces }, entity: Workspace });
      expect(ids(await em.find(Workspace, {}))).toEqual(
        [
          [1, 2],
          [1, 2, 3],
        ][i % 2],
      );
    }
  });

  test('result cache', async () => {
    const users = await orm.em.fork().find(User, {}, { orderBy: { id: 1 } });

    for (let i = 0; i < 4; i++) {
      const rows = await orm.em.fork().find(Workspace, { id: users[i % 2].workspaces }, { cache: 1000 });
      expect(ids(rows)).toEqual(
        [
          [1, 2],
          [1, 2, 3],
        ][i % 2],
      );
    }

    await orm.em.fork().clearCache('');
  });

  test('owner without the targetKey value', async () => {
    await rollback(async em => {
      const created = em.create(User, { id: 9, name: 'u9' });
      await em.flush();
      const loaded = await em.fork({ keepTransactionContext: true }).findOneOrFail(User, 9);
      created.reviews.setDirty(); // so its items are not used

      // task 2 has no reviewer
      for (const user of [created, loaded]) {
        expect(await em.find(Task, { id: user.reviews })).toEqual([]);
        expect(await em.count(Task, { id: { $nin: user.reviews } })).toBe(4);
      }
    });
  });

  test('items without the targetKey value', async () => {
    await rollback(async em => {
      await em.nativeUpdate(User, { id: 3 }, { code: null });

      for (const populate of [[], ['following']] as const) {
        const fork = em.fork({ keepTransactionContext: true });
        const user = await fork.findOneOrFail(User, 1, { populate });
        expect(ids(await fork.find(Note, { author: user.following }))).toEqual([2]);
        // a `null` in the sub-query would make `not in` match nothing
        expect(ids(await fork.find(Note, { author: { $nin: user.following } }))).toEqual([1]);
      }
    });
  });

  test('findOneOrFail', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 3);
    await expect(em.findOneOrFail(Workspace, { id: user.workspaces })).rejects.toThrow('Workspace not found');
  });

  test('validation', async () => {
    const em = orm.em.fork();
    const user = await em.findOneOrFail(User, 1);
    const find = (entity: any, where: any) => em.fork().find(entity, where);
    const created = em.create(User, { name: 'new' }, { persist: false });
    created.workspaces.add(em.getReference(Workspace, 1));

    await expect(find(Workspace, { id: created.workspaces })).rejects.toThrow(
      'Collection User.workspaces cannot be used in a condition, its owner has no primary key value',
    );
    await expect(find(Workspace, { id: user.tasks })).rejects.toThrow(
      'Collection User.tasks of Task entities cannot be used as a value of Workspace.id with the $in operator.',
    );
    await expect(find(Task, { workspace: user.tasks })).rejects.toThrow('cannot be used as a value of Task.workspace');
    await expect(find(Task, { title: user.tasks })).rejects.toThrow('cannot be used as a value of Task.title');
    await expect(find(Task, { id: { $gt: user.tasks } })).rejects.toThrow('of Task.id with the $gt operator');
    await expect(find(Task, { id: [user.tasks] })).rejects.toThrow('cannot be used');
    await expect(find(Task, { id: { $in: [user.tasks] } })).rejects.toThrow('cannot be used');
    await expect(find(Task, { id: { $not: { $in: user.tasks } } })).rejects.toThrow('cannot be used');
    await expect(find(Membership, { user: user.memberships })).rejects.toThrow('of Membership.user');
  });
});
