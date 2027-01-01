import { Collection, MikroORM, ObjectId } from '@mikro-orm/mongodb';
import {
  Entity,
  Filter,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
  SerializedPrimaryKey,
} from '@mikro-orm/decorators/legacy';
import { mockLogger, randomDbName } from '../../helpers.js';

abstract class Base {
  @PrimaryKey()
  _id!: ObjectId;

  @SerializedPrimaryKey()
  id!: string;

  @Property()
  name!: string;
}

@Entity()
class User extends Base {
  @ManyToMany(() => Workspace, w => w.users, { owner: true })
  workspaces = new Collection<Workspace>(this);

  @ManyToMany(() => User)
  friends = new Collection<User>(this);

  @OneToMany(() => Task, t => t.owner)
  tasks = new Collection<Task>(this);

  @OneToMany(() => Task, t => t.owner, { where: { name: 't1' } })
  someTasks = new Collection<Task>(this);

  @OneToMany(() => Like, l => l.target)
  likes = new Collection<Like>(this);
}

@Entity()
@Filter({ name: 'first', cond: { name: 'w1' }, default: false })
class Workspace extends Base {
  @ManyToMany(() => User, u => u.workspaces)
  users = new Collection<User>(this);

  @OneToMany(() => Like, l => l.target)
  likes = new Collection<Like>(this);
}

@Entity()
class Task extends Base {
  @ManyToOne(() => User, { nullable: true })
  owner?: User;

  @ManyToOne(() => Workspace, { nullable: true })
  workspace?: Workspace;
}

@Entity()
class Note extends Base {
  @ManyToOne(() => Task)
  task!: Task;
}

@Entity()
class Like extends Base {
  @ManyToOne(() => [User, Workspace])
  target!: User | Workspace;
}

let orm: MikroORM;
const oid = (n: number) => new ObjectId(`${n}`.padStart(24, '0'));

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User, Workspace, Task, Note, Like],
    dbName: randomDbName(),
  });
  const em = orm.em.fork();
  const [w1, w2, w3] = [1, 2, 3].map(i => em.create(Workspace, { _id: oid(i), name: `w${i}` } as any));
  const [u1, u2, u3] = [1, 2, 3].map(i => em.create(User, { _id: oid(i), name: `u${i}` } as any));
  u1.workspaces.add(w1, w2);
  u2.workspaces.add(w2, w3);
  u1.friends.add(u2, u3);
  em.create(Task, { _id: oid(1), name: 't1', owner: u1, workspace: w1 } as any);
  em.create(Task, { _id: oid(2), name: 't2', owner: u1, workspace: w3 } as any);
  em.create(Task, { _id: oid(3), name: 't3', owner: u2, workspace: w2 } as any);
  em.create(Task, { _id: oid(4), name: 't4' } as any);
  em.create(Like, { _id: oid(1), name: 'l1', target: u1 } as any);
  em.create(Like, { _id: oid(2), name: 'l2', target: w1 } as any);
  await em.flush();
});

afterAll(async () => {
  await orm.schema.drop();
  await orm.close(true);
});

const names = (rows: { name: string }[]) => rows.map(r => r.name).sort();

const cases: [string, any, any, (owner: any) => any, string[]][] = [
  ['m:n owner', Workspace, User, u => ({ id: u.workspaces }), ['w1', 'w2']],
  ['m:n owner, _id', Workspace, User, u => ({ _id: u.workspaces }), ['w1', 'w2']],
  ['m:n owner $nin', Workspace, User, u => ({ id: { $nin: u.workspaces } }), ['w3']],
  ['m:n without inverse', User, User, u => ({ id: u.friends }), ['u2', 'u3']],
  ['m:n inverse', User, Workspace, w => ({ id: w.users }), ['u1']],
  ['m:n inverse $ne', User, Workspace, w => ({ id: { $ne: w.users } }), ['u2', 'u3']],
  ['1:m', Task, User, u => ({ id: u.tasks }), ['t1', 't2']],
  ['1:m $in', Task, User, u => ({ _id: { $in: u.tasks } }), ['t1', 't2']],
  ['1:m $nin', Task, User, u => ({ id: { $nin: u.tasks } }), ['t3', 't4']],
  ['1:m with where', Task, User, u => ({ id: u.someTasks }), ['t1']],
  ['1:m with siblings', Task, User, u => ({ id: { $in: u.tasks, $ne: oid(1) }, owner: oid(1) }), ['t2']],
  ['polymorphic 1:m', Like, User, u => ({ id: u.likes }), ['l1']],
  ['polymorphic 1:m, other owner', Like, Workspace, w => ({ id: w.likes }), ['l2']],
  ['$or', Workspace, User, u => ({ $or: [{ id: oid(3) }, { id: u.workspaces }] }), ['w1', 'w2', 'w3']],
  ['$or 1:m', Task, User, u => ({ $or: [{ id: oid(4) }, { id: u.tasks }] }), ['t1', 't2', 't4']],
  ['relation', Task, User, u => ({ workspace: u.workspaces }), ['t1', 't3']],
  ['relation $nin', Task, User, u => ({ workspace: { $nin: u.workspaces } }), ['t2', 't4']],
  ['relation pk', Task, User, u => ({ workspace: { id: u.workspaces } }), ['t1', 't3']],
  ['m:n relation', User, User, u => ({ workspaces: u.workspaces }), ['u1', 'u2']],
];

test.each(cases)('%s', async (_, entity, owner, where, expected) => {
  const em = orm.em.fork();
  const cond = where(await em.findOneOrFail(owner, oid(1)));
  expect(names(await em.fork().find(entity, cond))).toEqual(expected);
  expect(await em.fork().count(entity, cond)).toBe(expected.length);
  expect(expected).toContain(((await em.fork().findOne(entity, cond)) as any).name);

  const em2 = orm.em.fork();
  const loaded = where(await em2.findOneOrFail(owner, oid(1), { populate: ['*'] as any }));
  expect(names(await em2.fork().find(entity, loaded))).toEqual(expected);
});

test('polymorphic relation', async () => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  // the workspace with the same PK has a like too
  expect(names(await em.find(Like, { target: user }))).toEqual(['l1']);
  await expect(em.find(Like, { id: { $nin: user.likes } })).rejects.toThrow('load it first');
  const [friend] = await em.find(User, { friends: oid(2) }, { populate: ['friends'] });
  await expect(em.find(Like, { target: friend.friends })).rejects.toThrow(
    'Unsupported condition on polymorphic relation',
  );
  await expect(em.find(Like, { target: { id: friend.friends } })).rejects.toThrow('Unsupported condition');
});

test('native update and delete', async () => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  expect(await em.nativeUpdate(Task, { id: user.tasks }, { workspace: oid(2) as any })).toBe(2);
  expect(await em.nativeUpdate(Task, { name: 't1', id: user.tasks }, { workspace: oid(1) as any })).toBe(1);
  expect(await em.nativeUpdate(Task, { name: 't2', id: user.tasks }, { workspace: oid(3) as any })).toBe(1);
  em.create(Like, { _id: oid(9), name: 'l9', target: user } as any);
  await em.flush();
  expect(await em.nativeDelete(Like, { id: user.likes, name: 'l9' })).toBe(1);
});

test('collections that need to be loaded first', async () => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  await expect(em.find(Task, { id: { $nin: user.someTasks } })).rejects.toThrow(
    'Collection User.someTasks cannot be used in this condition without knowing its items, load it first',
  );
  const workspace = await em.findOneOrFail(Workspace, oid(1));
  await expect(em.find(Task, { owner: workspace.users })).rejects.toThrow('load it first');
  await workspace.users.load();
  expect(names(await em.find(Task, { owner: workspace.users }))).toEqual(['t1', 't2']);
});

test('narrowed collections are used as loaded', async () => {
  const find = async (entity: any, where: any) => names(await orm.em.fork().find(entity, where));
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  await user.tasks.init({ where: { name: 't1' } });
  await user.workspaces.init({ where: { name: 'w1' } });
  expect(await find(Task, { id: user.tasks })).toEqual(['t1']);
  expect(await find(Task, { id: { $nin: user.tasks } })).toEqual(['t2', 't3', 't4']);
  expect(await find(Workspace, { id: user.workspaces })).toEqual(['w1']);
  expect(await find(Workspace, { id: { $nin: user.workspaces } })).toEqual(['w2', 'w3']);
  expect(await find(Task, { workspace: user.workspaces })).toEqual(['t1']);

  // conditions on the owning side and reloading cover the whole relation
  expect(await find(Task, { owner: user })).toEqual(['t1', 't2']);
  await user.tasks.init();
  expect(await find(Task, { id: user.tasks })).toEqual(['t1', 't2']);

  // ids of the owning side are part of the owner, so it needs to be reloaded
  await em.refresh(user);
  expect(await find(Workspace, { id: { $nin: user.workspaces } })).toEqual(['w3']);
});

test('asQuery() ignores the loaded state', async () => {
  const find = async (entity: any, where: any) => names(await orm.em.fork().find(entity, where));
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  const workspace = await em.fork().findOneOrFail(Workspace, oid(2));
  await user.tasks.init({ where: { name: 't1' } });
  await user.someTasks.init({ where: { name: 'none' } });
  await user.workspaces.init({ where: { name: 'w1' } });
  await workspace.users.init({ where: { name: 'u1' } });
  await user.friends.matching({ where: { name: 'u2' }, store: true });

  const mock = mockLogger(orm, ['query']);
  expect(await find(Task, { id: user.tasks.asQuery() })).toEqual(['t1', 't2']);
  expect(await find(Task, { id: { $nin: user.tasks.asQuery() } })).toEqual(['t3', 't4']);
  expect(await find(Task, { id: user.someTasks.asQuery() })).toEqual(['t1']);
  expect(await find(User, { id: workspace.users.asQuery() })).toEqual(['u1', 'u2']);
  expect(await find(User, { id: { $nin: workspace.users.asQuery() } })).toEqual(['u3']);
  expect(await find(Workspace, { id: user.workspaces.asQuery() })).toEqual(['w1', 'w2']);
  expect(await find(Workspace, { id: { $nin: user.workspaces.asQuery() } })).toEqual(['w3']);
  expect(await find(Task, { workspace: user.workspaces.asQuery() })).toEqual(['t1', 't3']);
  expect(await find(User, { id: user.friends.asQuery() })).toEqual(['u2', 'u3']);
  expect(mock.mock.calls).toHaveLength(9);
  expect(names(user.workspaces.getItems())).toEqual(['w1']);
  expect(names(user.tasks.getItems())).toEqual(['t1']);

  // loading would not help when the items are ignored
  await expect(find(Note, { task: user.tasks.asQuery() })).rejects.toThrow(
    'Collection User.tasks cannot be used in this condition without knowing its items, load all of them and use it without `asQuery()`',
  );
  await expect(find(Task, { id: { $nin: user.someTasks.asQuery() } })).rejects.toThrow('use it without `asQuery()`');
});

test('asQuery() needs the ids from the owner', async () => {
  const find = async (where: any) => names(await orm.em.fork().find(Workspace, where));
  const error =
    'Collection User.workspaces cannot be used in this condition without knowing its items, reload its owner via `em.refresh()` first';
  const em = orm.em.fork();
  const partial = (await em.fork().findOneOrFail(User, oid(1), { fields: ['name'] })) as unknown as User;
  await expect(find({ id: partial.workspaces.asQuery() })).rejects.toThrow(error);

  const user = em.create(User, { name: 'u8', workspaces: [oid(1), oid(2)] } as any);
  const w3 = em.getReference(Workspace, oid(3));
  const stored = () => find({ id: user.workspaces.asQuery() });
  await em.flush();
  expect(await stored()).toEqual(['w1', 'w2']);

  // only flushed changes are visible, from both sides
  user.workspaces.add(w3);
  expect(await stored()).toEqual(['w1', 'w2']);
  await em.flush();
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);
  user.workspaces.remove(w3);
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);
  await em.flush();
  expect(await stored()).toEqual(['w1', 'w2']);
  await em.refresh(user);
  (await em.findOneOrFail(Workspace, oid(3))).users.add(user);
  await em.flush();
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);

  // narrowing does not lose the references, in any way it can happen
  await em.refresh(user);
  await user.workspaces.init({ where: { name: 'w1' } });
  user.name = 'u9';
  await em.flush();
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);
  await user.workspaces.init({ where: { name: 'w2' } });
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);
  await em.refresh(user);
  await user.workspaces.init({ filters: { first: true } });
  expect(user.workspaces).toHaveLength(1);
  expect(await stored()).toEqual(['w1', 'w2', 'w3']);

  // changing a narrowed collection makes them unknown
  user.workspaces.add(em.getReference(Workspace, oid(2)));
  await em.flush();
  await expect(stored()).rejects.toThrow(error);
  await em.refresh(user);
  const [raw] = await em.getConnection().find<any>(User, { _id: user._id } as any);
  expect(await stored()).toEqual(raw.workspaces.map((id: ObjectId) => `w${Number(id.toHexString())}`));
  await em.remove(user).flush();
});

test('unflushed changes are ignored', async () => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  user.workspaces.add(em.getReference(Workspace, oid(3)));
  expect(names(await em.fork().find(Workspace, { id: user.workspaces }))).toEqual(['w1', 'w2']);
  user.workspaces.set([]);
  expect(names(await em.fork().find(Workspace, { id: user.workspaces }))).toEqual(['w1', 'w2']);
});

test('generated queries', async () => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, oid(1));
  const workspace = await em.findOneOrFail(Workspace, oid(1));
  const mock = mockLogger(orm);
  await em.fork().find(Workspace, { id: user.workspaces });
  await em.fork().find(User, { id: workspace.users });
  await em.fork().find(Task, { id: user.tasks });
  await em.fork().find(Task, { id: { $nin: user.tasks } });
  expect(mock.mock.calls.map(c => /find\((.*), \{/.exec(c[0])?.[1])).toMatchInlineSnapshot(`
    [
      "{ _id: { '$in': [ ObjectId('000000000000000000000001'), ObjectId('000000000000000000000002') ] } }",
      "{ workspaces: ObjectId('000000000000000000000001') }",
      "{ owner: ObjectId('000000000000000000000001') }",
      "{ owner: { '$ne': ObjectId('000000000000000000000001') } }",
    ]
  `);
});
