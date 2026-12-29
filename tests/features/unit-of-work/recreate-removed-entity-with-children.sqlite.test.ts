import { Cascade, defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    email: p.string().unique(),
    sessions: () => p.oneToMany(Session).mappedBy('user').cascade(Cascade.PERSIST, Cascade.REMOVE),
  },
});
const Session = defineEntity({
  name: 'Session',
  properties: {
    id: p.integer().primary(),
    user: () => p.manyToOne(User),
    tokens: () => p.oneToMany(Token).mappedBy('session').orphanRemoval(),
  },
});
const Token = defineEntity({
  name: 'Token',
  properties: { id: p.integer().primary(), session: () => p.manyToOne(Session).ref() },
});
const Device = defineEntity({
  name: 'Device',
  properties: { id: p.integer().primary(), user: () => p.manyToOne(User).nullable() },
});
const Login = defineEntity({
  name: 'Login',
  properties: { id: p.integer().primary(), device: () => p.manyToOne(Device) },
});
const Visit = defineEntity({
  name: 'Visit',
  properties: { id: p.integer().primary(), user: () => p.manyToOne(User).createForeignKeyConstraint(false) },
});
const Click = defineEntity({
  name: 'Click',
  properties: { id: p.integer().primary(), visit: () => p.manyToOne(Visit) },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [User, Session, Token, Device, Login, Visit, Click],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  await orm.em.fork().insert(User, { id: 1, email: 'foo' });
  await orm.em.fork().insert(Session, { id: 1, user: 1 });
  await orm.em.fork().insert(Token, { id: 1, session: 1 });
});

afterAll(() => orm.close(true));

test.each(['cascading from the parent', 'explicitly, children first'])('children are removed %s', async how => {
  const em = orm.em.fork();
  const user = await em.findOneOrFail(User, 1, { populate: ['sessions.tokens'] });

  if (how !== 'cascading from the parent') {
    em.remove(user.sessions[0].tokens[0]);
    em.remove(user.sessions[0]);
  }

  em.remove(user);
  em.create(User, { id: 2, email: 'foo' });
  await em.flush();

  expect(await em.fork().findAll(User)).toMatchObject([{ id: 2 }]);
  expect(await em.fork().count(Session)).toBe(0);
  expect(await em.fork().count(Token)).toBe(0);
});

test('removed row with a `set null` FK still waits for the updates', async () => {
  const em = orm.em.fork();
  await em.insertMany(Device, [{ id: 1, user: 1 }, { id: 2 }]);
  await em.insert(Login, { id: 1, device: 1 });
  const user = await em.findOneOrFail(User, 1, { populate: ['sessions.tokens'] });
  const login = await em.findOneOrFail(Login, 1, { populate: ['device'] });

  em.remove(login.device);
  em.remove(user);
  login.device = em.getReference(Device, 2);
  em.create(User, { id: 2, email: 'foo' });
  await em.flush();

  expect(await em.fork().findAll(Device)).toMatchObject([{ id: 2 }]);
  expect(await em.fork().findAll(Login)).toMatchObject([{ id: 1, device: { id: 2 } }]);
});

test('removed row without a FK constraint still waits for the updates', async () => {
  const em = orm.em.fork();
  await em.insert(User, { id: 3, email: 'bar' });
  await em.insertMany(Visit, [
    { id: 1, user: 1 },
    { id: 2, user: 3 },
  ]);
  await em.insert(Click, { id: 1, visit: 1 });
  const user = await em.findOneOrFail(User, 1, { populate: ['sessions.tokens'] });
  const click = await em.findOneOrFail(Click, 1, { populate: ['visit'] });

  em.remove(click.visit);
  em.remove(user);
  click.visit = em.getReference(Visit, 2);
  em.create(User, { id: 2, email: 'foo' });
  await em.flush();

  expect(await em.fork().findAll(Visit)).toMatchObject([{ id: 2 }]);
  expect(await em.fork().findAll(Click)).toMatchObject([{ id: 1, visit: { id: 2 } }]);
});
