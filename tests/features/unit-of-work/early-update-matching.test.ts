import { ChangeSetType, Utils } from '@mikro-orm/core';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sqlite';

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Property({ unique: true, nullable: true })
  email?: string | null;

  @Property()
  name!: string;
}

let orm: MikroORM;
let types: Record<number, ChangeSetType> = {};

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User],
    dbName: ':memory:',
    subscribers: [
      {
        onFlush: args => {
          types = Object.fromEntries(args.uow.getChangeSets().map(cs => [(cs.entity as User).id, cs.type]));
        },
      },
    ],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  for (let id = 1; id <= 5; id++) {
    orm.em.create(User, { id, email: `user${id}@example.com`, name: 'old' });
  }
  await orm.em.flush();
  orm.em.clear();
  types = {};
});

afterEach(() => vi.restoreAllMocks());

afterAll(async () => {
  await orm.close(true);
});

test.each([
  ['emptied and reused by an insert', { email: null }, 'user1@example.com', ChangeSetType.UPDATE_EARLY],
  ['emptied and not reused', { email: null }, 'new@example.com', ChangeSetType.UPDATE],
  ['changed to another value', { email: 'changed@example.com' }, 'new@example.com', ChangeSetType.UPDATE],
  ['not changed', { name: 'new' }, 'new@example.com', ChangeSetType.UPDATE],
])('update with a unique value %s', async (_, data, inserted, type) => {
  const user = await orm.em.findOneOrFail(User, 1);
  orm.em.assign(user, data);
  orm.em.create(User, { id: 6, email: inserted, name: 'new' });
  await orm.em.flush();

  expect(types).toEqual({ 1: type, 6: ChangeSetType.CREATE });
  const em = orm.em.fork();
  await expect(em.findOneOrFail(User, 1)).resolves.toMatchObject(data);
  await expect(em.findOneOrFail(User, 6)).resolves.toMatchObject({ email: inserted });
});

test('updates that do not empty a unique property are not compared with the inserts', async () => {
  const users = await orm.em.find(User, {});
  users.forEach(user => {
    user.name = 'new';
  });
  const emails = Array.from({ length: 5 }, (_, i) => `new${i}@example.com`);
  emails.forEach((email, i) => orm.em.create(User, { id: 10 + i, email, name: 'new' }));
  const equals = vi.spyOn(Utils, 'equals');
  await orm.em.flush();

  expect(equals.mock.calls.filter(([a]) => emails.includes(a as string))).toHaveLength(0);
  expect(await orm.em.fork().count(User, { name: 'new' })).toBe(10);
});
