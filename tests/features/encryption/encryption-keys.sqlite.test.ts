import { defineEntity, MikroORM, p, type Options } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Profile = defineEntity({
  name: 'Profile',
  embeddable: true,
  properties: {
    phone: p.string().encrypted({ blindIndex: true }).nullable(),
  },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    email: p.string().encrypted({ blindIndex: true }),
    age: p.integer().encrypted().nullable(),
    profile: () => p.embedded(Profile).nullable(),
  },
});

const Membership = defineEntity({
  name: 'Membership',
  properties: {
    org: p.integer().primary(),
    user: p.integer().primary(),
    token: p.string().encrypted({ blindIndex: true }),
  },
});

const key1 = Buffer.alloc(32, 1).toString('base64');
const key2 = Buffer.alloc(32, 2).toString('hex');
const key3 = new Uint8Array(32).fill(3);
const orms: MikroORM[] = [];

async function init(encryption: Options['encryption'], dbName = ':memory:') {
  const orm = await MikroORM.init({ entities: [User, Profile, Membership], dbName, encryption });
  orms.push(orm);
  return orm;
}

afterEach(async () => {
  await Promise.all(orms.splice(0).map(orm => orm.close(true)));
});

test('key rotation', async () => {
  const orm = await init({ keys: { 1: key1 } });
  await orm.schema.create();

  for (let i = 1; i <= 5; i++) {
    orm.em.create(User, { email: `user${i}@example.com`, age: 20 + i, profile: { phone: `+42000000${i}` } });
    orm.em.create(Membership, { org: 1, user: i, token: `token-${i}` });
  }

  await orm.em.flush();
  orm.em.clear();
  const before = await orm.em.execute('select * from user order by id');

  // new key is used for writes, the old one stays available for reads
  orm.config.set('encryption', { keys: { 1: key1, 2: key2 }, currentKey: 2 });
  orm.config.resetServiceCache();
  orm.em.create(User, { email: 'user6@example.com' });
  await orm.em.flush();
  orm.em.clear();

  const mixed = await orm.em.execute('select email from user order by id');
  expect(mixed.map(row => row.email.split(':')[2])).toEqual(['1', '1', '1', '1', '1', '2']);

  // values written with either key can be still found, and reading them does not rewrite them
  const mock = mockLogger(orm);
  await expect(orm.em.findOneOrFail(User, { email: 'user3@example.com' })).resolves.toMatchObject({ age: 23 });
  await expect(orm.em.findOneOrFail(User, { email: 'user6@example.com' })).resolves.toMatchObject({ id: 6 });
  await expect(orm.em.count(User, { email: { $in: ['user1@example.com', 'user6@example.com'] } })).resolves.toBe(2);
  await expect(orm.em.count(User, { email: { $ne: 'user1@example.com' } })).resolves.toBe(5);
  await orm.em.flush();
  expect(mock.mock.calls.filter(call => call[0].includes('update'))).toHaveLength(0);
  orm.em.clear();

  await expect(orm.encryption.reencrypt({ batchSize: 2 })).resolves.toEqual({ User: 5, Membership: 5 });
  await expect(orm.encryption.reencrypt()).resolves.toEqual({ User: 0, Membership: 0 });

  const after = await orm.em.execute('select * from user order by id');
  expect(after.every(row => row.email.startsWith('enc:v1:2:'))).toBe(true);
  expect(after.slice(0, 5).every(row => row.age.startsWith('enc:v1:2:'))).toBe(true);
  expect(after.slice(0, 5).every(row => row.profile_phone.startsWith('enc:v1:2:'))).toBe(true);
  expect(after[0].email_blind_index).not.toBe(before[0].email_blind_index);
  expect(after[0].profile_phone_blind_index).not.toBe(before[0].profile_phone_blind_index);
  const tokens = await orm.em.execute('select token from membership');
  expect(tokens.every(row => row.token.startsWith('enc:v1:2:'))).toBe(true);

  // the old key can be dropped now
  orm.config.set('encryption', { keys: { 2: key2 } });
  orm.config.resetServiceCache();
  const users = await orm.em.find(User, {}, { orderBy: { id: 'asc' } });
  expect(users.map(user => [user.email, user.age, user.profile?.phone])).toEqual([
    ['user1@example.com', 21, '+420000001'],
    ['user2@example.com', 22, '+420000002'],
    ['user3@example.com', 23, '+420000003'],
    ['user4@example.com', 24, '+420000004'],
    ['user5@example.com', 25, '+420000005'],
    ['user6@example.com', null, undefined],
  ]);
  await expect(orm.em.findOneOrFail(User, { profile: { phone: '+420000002' } })).resolves.toMatchObject({ id: 2 });
  await expect(orm.em.findOneOrFail(Membership, { token: 'token-4' })).resolves.toMatchObject({ user: 4 });
});

test('`currentKey` picks the key used for writes', async () => {
  const orm = await init({ keys: { old: key1, new: key2 }, currentKey: 'old' });
  await orm.schema.create();
  orm.em.create(User, { email: 'a@example.com' });
  await orm.em.flush();
  const [row] = await orm.em.execute('select email from user');
  expect(row.email).toMatch(/^enc:v1:old:/);
});

test('`currentKey` is required with more keys', async () => {
  await expect(init({ keys: { 1: key1, 2: key2 } })).rejects.toThrow(
    'The `encryption.currentKey` option is required when more than one key is configured',
  );
});

test('encrypting existing plaintext data', async () => {
  const orm = await init({ keys: { 1: key1 }, allowPlaintext: true });
  await orm.schema.create();
  await orm.em.execute(
    `insert into user (email, age, profile_phone) values ('a@example.com', '42', '+1'), ('b@example.com', null, null)`,
  );

  const users = await orm.em.find(User, {}, { orderBy: { id: 'asc' } });
  expect(users.map(user => [user.email, user.age, user.profile?.phone])).toEqual([
    ['a@example.com', 42, '+1'],
    ['b@example.com', null, undefined],
  ]);
  orm.em.clear();

  await expect(orm.encryption.reencrypt({ entities: [User] })).resolves.toEqual({ User: 2 });
  const rows = await orm.em.execute('select * from user order by id');
  expect(rows[0]).toMatchObject({
    email: expect.stringMatching(/^enc:v1:1:/),
    email_blind_index: expect.stringMatching(/^[0-9a-f]{64}$/),
    age: expect.stringMatching(/^enc:v1:1:/),
    profile_phone: expect.stringMatching(/^enc:v1:1:/),
  });
  expect(rows[1]).toMatchObject({ email: expect.stringMatching(/^enc:v1:1:/), age: null, profile_phone: null });
  await expect(orm.em.findOneOrFail(User, { email: 'a@example.com' })).resolves.toMatchObject({ age: 42 });

  // `force` recomputes also the values that are already up to date
  await expect(orm.encryption.reencrypt({ force: true })).resolves.toEqual({ User: 2, Membership: 0 });
  const forced = await orm.em.execute('select * from user order by id');
  expect(forced[0].email).not.toBe(rows[0].email);
  expect(forced[0].email_blind_index).toBe(rows[0].email_blind_index);
});

test('plaintext values get encrypted when their entity is flushed', async () => {
  const orm = await init({ keys: { 1: key1 }, allowPlaintext: true });
  await orm.schema.create();
  await orm.em.execute(`insert into user (email) values ('a@example.com')`);
  const user = await orm.em.findOneOrFail(User, 1);
  expect(user.email).toBe('a@example.com');
  await orm.em.flush();
  const [row] = await orm.em.execute('select * from user');
  expect(row.email).toMatch(/^enc:v1:1:/);
  expect(row.email_blind_index).toMatch(/^[0-9a-f]{64}$/);
});

test('async keys', async () => {
  const keys = vi.fn(async () => ({ 3: key3 }));
  const orm = await init({ keys });
  await orm.schema.create();
  orm.em.create(User, { email: 'a@example.com' });
  await orm.em.flush();
  orm.em.clear();
  await expect(orm.em.findOneOrFail(User, { email: 'a@example.com' })).resolves.toMatchObject({ id: 1 });
  expect(keys).toHaveBeenCalledTimes(1);

  const sync = new MikroORM({ entities: [User, Profile, Membership], dbName: ':memory:', encryption: { keys } });
  orms.push(sync);
  await sync.schema.create();
  sync.em.create(User, { email: 'a@example.com' });
  await expect(sync.em.flush()).rejects.toThrow(
    'Encryption keys are provided asynchronously and were not loaded yet, use `MikroORM.init()` or call `await orm.encryption.loadKeys()` first',
  );
  await sync.encryption.loadKeys();
  const em = sync.em.fork();
  em.create(User, { email: 'a@example.com' });
  await em.flush();
  await expect(sync.em.fork().findOneOrFail(User, { email: 'a@example.com' })).resolves.toMatchObject({ id: 1 });
});

test('invalid keys', async () => {
  const flush = async (encryption: Options['encryption']) => {
    const orm = await init(encryption);
    await orm.schema.create();
    orm.em.create(User, { email: 'a@example.com' });
    await orm.em.flush();
  };

  await expect(flush({})).rejects.toThrow('Encrypted properties require the `encryption.keys` option to be set');
  await expect(flush({ keys: { 1: 'short' } })).rejects.toThrow(
    "Encryption key '1' needs to have 256 bits, provided as 32 bytes or as a base64 or hex encoded string",
  );
  await expect(flush({ keys: { 'a:b': key1 } })).rejects.toThrow("Invalid encryption key identifier 'a:b'");
  await expect(flush({ keys: { 1: key1 }, currentKey: 2 })).rejects.toThrow(
    "Encryption key '2' set via `encryption.currentKey` not found",
  );

  const orm = await init({ keys: { 1: key1 } });
  await orm.schema.create();
  orm.em.create(User, { email: 'a@example.com' });
  await orm.em.flush();
  orm.em.clear();
  orm.config.set('encryption', { keys: { 2: key2 } });
  orm.config.resetServiceCache();
  await expect(orm.em.find(User, {})).rejects.toThrow(
    "Failed to decrypt User.email: Unknown encryption key '1', add it to the `encryption.keys` option",
  );
  expect(orm.encryption.generateKey()).toMatch(/^[A-Za-z0-9+/]{43}=$/);
});
