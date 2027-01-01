import { type Collection, type FilterQuery, type Loaded, type PrimaryKeyProp, defineEntity, p } from '@mikro-orm/core';

interface Workspace {
  id: number;
  name: string;
  users: Collection<User>;
  parent?: Workspace;
}

interface User {
  id: number;
  email: string;
  workspaces: Collection<Workspace>;
  tasks: Collection<Task>;
}

interface Task {
  id: number;
  title: string;
  workspace: Workspace;
  owner: User;
}

interface Membership {
  user: User;
  workspace: Workspace;
  role: string;
  [PrimaryKeyProp]?: ['user', 'workspace'];
}

const TagSchema = defineEntity({ name: 'Tag', properties: { id: p.integer().primary(), label: p.string() } });
const PostSchema = defineEntity({
  name: 'Post',
  properties: { uuid: p.uuid().primary(), title: p.string(), tags: () => p.manyToMany(TagSchema) },
});
class Tag extends TagSchema.class {}
class Post extends PostSchema.class {}

// only the types matter here, the conditions are never executed
const filter = <T>(where: FilterQuery<T>) => where;

describe('types of collections used as filter values', () => {
  const coll = { asQuery: () => ({}) };
  const user = { workspaces: coll, tasks: coll } as unknown as User;
  const loaded = user as Loaded<User, 'workspaces' | 'tasks'>;
  const memberships = coll as unknown as Collection<Membership>;
  const post = { tags: coll } as unknown as Post;

  test('accepts collections of the same entity', () => {
    filter<Workspace>({ id: user.workspaces });
    filter<Workspace>({ id: loaded.workspaces });
    filter<Workspace>({ $or: [{ id: { $in: [1, 2] } }, { id: user.workspaces }] });
    filter<Workspace>({ $not: { id: user.workspaces } });
    filter<Workspace>({ id: { $in: user.workspaces } });
    filter<Workspace>({ id: { $nin: user.workspaces, $gt: 5 } });
    filter<Workspace>({ id: { $ne: user.workspaces } });
    filter<Workspace>({ $in: user.workspaces });
    filter<Workspace>({ parent: user.workspaces });
    filter<Workspace>({ parent: { id: user.workspaces } });
    filter<Task>({ workspace: user.workspaces });
    filter<Task>({ workspace: { $nin: loaded.workspaces } });
    filter<User>({ tasks: { workspace: user.workspaces } });
    filter<User>({ workspaces: { $some: { id: user.workspaces } } });
    filter<Membership>({ $in: memberships });
    filter<Membership>({ workspace: user.workspaces });
    filter<Tag>({ id: post.tags });
    filter<Post>({ tags: { $nin: post.tags } });
    filter<Workspace>({ id: user.workspaces.asQuery() });
    filter<Workspace>({ id: { $nin: loaded.workspaces.asQuery() } });
    filter<Workspace>({ $in: user.workspaces.asQuery() });
    filter<Task>({ workspace: { id: user.workspaces.asQuery() } });
    filter<Membership>({ $in: memberships.asQuery() });
    filter<Tag>({ id: post.tags.asQuery() });
  });

  test('rejects collections of other entities and other properties', () => {
    // @ts-expect-error
    filter<Workspace>({ id: user.tasks });
    // @ts-expect-error
    filter<Workspace>({ id: loaded.tasks });
    // @ts-expect-error
    filter<Workspace>({ id: { $in: user.tasks } });
    // @ts-expect-error
    filter<Workspace>({ id: { $nin: user.tasks } });
    // @ts-expect-error
    filter<Workspace>({ $in: user.tasks });
    // @ts-expect-error
    filter<Workspace>({ $or: [{ id: user.tasks }] });
    // @ts-expect-error
    filter<Workspace>({ id: { $gt: user.workspaces } });
    // @ts-expect-error
    filter<Workspace>({ id: [user.workspaces] });
    // @ts-expect-error
    filter<Workspace>({ name: user.workspaces });
    // @ts-expect-error
    filter<Workspace>({ parent: user.tasks });
    // @ts-expect-error
    filter<Task>({ workspace: user.tasks });
    // @ts-expect-error
    filter<Task>({ workspace: { $in: user.tasks } });
    // @ts-expect-error
    filter<Task>({ workspace: { id: user.tasks } });
    // @ts-expect-error
    filter<Membership>({ role: memberships });
    // @ts-expect-error
    filter<Post>({ uuid: post.tags });
    // @ts-expect-error
    filter<Tag>({ label: post.tags });
    // @ts-expect-error
    filter<Workspace>({ id: user.tasks.asQuery() });
    // @ts-expect-error
    filter<Workspace>({ id: { $nin: loaded.tasks.asQuery() } });
    // @ts-expect-error
    filter<Workspace>({ name: user.workspaces.asQuery() });
    // @ts-expect-error
    filter<Task>({ workspace: user.tasks.asQuery() });
  });
});
