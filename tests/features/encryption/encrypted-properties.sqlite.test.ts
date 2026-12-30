import { EncryptionError, MikroORM } from '@mikro-orm/sqlite';
import { Entity, PrimaryKey, Property } from '@mikro-orm/decorators/legacy';
import { mockLogger } from '../../helpers.js';

@Entity()
class User {
  @PrimaryKey({ type: 'number' })
  id!: number;

  @Property({ type: 'string' })
  name!: string;

  @Property({ type: 'string', encrypted: { blindIndex: true }, unique: true })
  email!: string;

  @Property({ type: 'string', encrypted: true, nullable: true })
  ssn?: string;

  @Property({ type: 'number', encrypted: true, nullable: true })
  salary?: number;

  @Property({ type: 'Date', encrypted: true, nullable: true })
  bornAt?: Date;

  @Property({ type: 'json', encrypted: true, nullable: true })
  settings?: { theme: string; tags: string[] };
}

const key = Buffer.alloc(32, 1).toString('base64');
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [User],
    dbName: ':memory:',
    encryption: { keys: { 1: key } },
    compiledQueryCache: { enabled: true, verify: true },
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));
beforeEach(() => orm.schema.clear());

async function seed() {
  const user = orm.em.create(User, {
    name: 'Jon',
    email: 'jon@snow.com',
    ssn: '123-45-6789',
    salary: 1234.5,
    bornAt: new Date('1990-01-02T03:04:05.678Z'),
    settings: { theme: 'dark', tags: ['a', 'b'] },
  });
  await orm.em.flush();
  orm.em.clear();

  return user.id;
}

test('schema uses text columns and puts the unique constraint on the blind index', async () => {
  const sql = await orm.schema.getCreateSchemaSQL();
  expect(sql).toMatch(/`email` text not null/);
  expect(sql).toMatch(/`email_blind_index` text not null/);
  expect(sql).toMatch(/`salary` text null/);
  expect(sql).toMatch(/unique.*\(`email_blind_index`\)/);
  expect(sql).not.toMatch(/unique.*\(`email`\)/);
});

test('values are stored encrypted and read back decrypted', async () => {
  const id = await seed();
  const [row] = await orm.em.execute('select * from user');
  expect(row.name).toBe('Jon');

  for (const column of ['email', 'ssn', 'salary', 'born_at', 'settings']) {
    expect(row[column]).toMatch(/^enc:v1:1:[\w-]+$/);
  }

  expect(row.email_blind_index).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.stringify(row)).not.toContain('snow.com');

  const user = await orm.em.findOneOrFail(User, id);
  expect(user.email).toBe('jon@snow.com');
  expect(user.ssn).toBe('123-45-6789');
  expect(user.salary).toBe(1234.5);
  expect(user.bornAt).toEqual(new Date('1990-01-02T03:04:05.678Z'));
  expect(user.settings).toEqual({ theme: 'dark', tags: ['a', 'b'] });
  expect(JSON.parse(JSON.stringify(user))).toMatchObject({ email: 'jon@snow.com', salary: 1234.5 });
  expect(Object.keys(JSON.parse(JSON.stringify(user)))).not.toContain('emailBlindIndex');
});

test('unchanged entities are not updated and keep their ciphertext', async () => {
  const id = await seed();
  const [before] = await orm.em.execute('select * from user');
  const user = await orm.em.findOneOrFail(User, id);
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();

  user.name = 'Jon Snow';
  await orm.em.flush();
  expect(mock.mock.calls.filter(c => c[0].includes('update'))).toHaveLength(1);
  expect(mock.mock.calls.find(c => c[0].includes('update'))![0]).not.toMatch(/email|ssn|salary|settings/);
  const [after] = await orm.em.execute('select * from user');
  expect(after).toEqual({ ...before, name: 'Jon Snow' });

  // loading the same entity again does not make it dirty either
  await orm.em.findOneOrFail(User, id, { refresh: true });
  await orm.em.find(User, {});
  mock.mockReset();
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('changed values are encrypted again together with the blind index', async () => {
  const id = await seed();
  const [before] = await orm.em.execute('select * from user');
  const user = await orm.em.findOneOrFail(User, id);
  user.email = 'jon@stark.com';
  user.settings!.tags.push('c');
  user.ssn = undefined;
  await orm.em.flush();
  orm.em.clear();

  const [after] = await orm.em.execute('select * from user');
  expect(after.email).not.toBe(before.email);
  expect(after.email_blind_index).not.toBe(before.email_blind_index);
  expect(after.settings).not.toBe(before.settings);
  expect(after.ssn).toBeNull();
  expect(after.salary).toBe(before.salary);

  const reloaded = await orm.em.findOneOrFail(User, id);
  expect(reloaded.email).toBe('jon@stark.com');
  expect(reloaded.settings!.tags).toEqual(['a', 'b', 'c']);
});

test('querying via the blind index', async () => {
  const id = await seed();
  orm.em.create(User, { name: 'Arya', email: 'arya@stark.com' });
  await orm.em.flush();
  orm.em.clear();

  await expect(orm.em.findOne(User, { email: 'jon@snow.com' })).resolves.toMatchObject({ id });
  await expect(orm.em.findOne(User, { email: 'nope@snow.com' })).resolves.toBeNull();
  await expect(orm.em.find(User, { email: { $in: ['jon@snow.com', 'arya@stark.com'] } })).resolves.toHaveLength(2);
  await expect(orm.em.find(User, { email: ['jon@snow.com'] })).resolves.toHaveLength(1);
  await expect(orm.em.find(User, { email: { $ne: 'jon@snow.com' } })).resolves.toMatchObject([{ name: 'Arya' }]);
  await expect(orm.em.find(User, { email: { $nin: ['jon@snow.com'] } })).resolves.toMatchObject([{ name: 'Arya' }]);
  await expect(orm.em.find(User, { $or: [{ email: 'jon@snow.com' }, { name: 'Arya' }] })).resolves.toHaveLength(2);
  await expect(orm.em.count(User, { email: 'jon@snow.com' })).resolves.toBe(1);
  await expect(orm.em.find(User, { ssn: null })).resolves.toMatchObject([{ name: 'Arya' }]);
  await expect(orm.em.find(User, { ssn: { $ne: null } })).resolves.toMatchObject([{ name: 'Jon' }]);

  const qb = orm.em.createQueryBuilder(User).where({ email: 'arya@stark.com' });
  await expect(qb.getResultList()).resolves.toMatchObject([{ name: 'Arya' }]);
});

test('unsupported queries fail early', async () => {
  await expect(orm.em.find(User, { email: { $like: '%snow%' } })).rejects.toThrow(
    'Operator $like is not supported on encrypted property User.email, only equality can be checked',
  );
  await expect(orm.em.find(User, { ssn: '123' })).rejects.toThrow(
    'Cannot query by encrypted property User.ssn without a blind index, use `encrypted: { blindIndex: true }`',
  );
  await expect(orm.em.find(User, {}, { orderBy: { email: 'asc' } })).rejects.toThrow(
    'Cannot order by encrypted property User.email',
  );
  await expect(orm.em.find(User, { email: { $gt: 'a' } })).rejects.toThrow(EncryptionError);
});

test('unique constraint is enforced on the blind index', async () => {
  await seed();
  orm.em.create(User, { name: 'Jon 2', email: 'jon@snow.com' });
  await expect(orm.em.flush()).rejects.toThrow(/unique/i);
});

test('raw writes encrypt the value and fill the blind index', async () => {
  const id = await orm.em.insert(User, { name: 'Jon', email: 'jon@snow.com', salary: 1 });
  await orm.em.insertMany(User, [
    { name: 'Arya', email: 'arya@stark.com' },
    { name: 'Sansa', email: 'sansa@stark.com' },
  ]);
  await orm.em.nativeUpdate(User, { email: 'arya@stark.com' }, { email: 'arya@faceless.com' });
  await orm.em.createQueryBuilder(User).update({ email: 'sansa@north.com' }).where({ name: 'Sansa' }).execute();

  const rows = await orm.em.execute('select * from user order by id');
  expect(rows.every(row => row.email.startsWith('enc:v1:1:') && /^[0-9a-f]{64}$/.test(row.email_blind_index))).toBe(
    true,
  );
  await expect(orm.em.findOneOrFail(User, { email: 'jon@snow.com' })).resolves.toMatchObject({ id, salary: 1 });
  await expect(orm.em.findOneOrFail(User, { email: 'arya@faceless.com' })).resolves.toMatchObject({ name: 'Arya' });
  await expect(orm.em.findOneOrFail(User, { email: 'sansa@north.com' })).resolves.toMatchObject({ name: 'Sansa' });
  await expect(orm.em.findOne(User, { email: 'arya@stark.com' })).resolves.toBeNull();
});

test('upsert uses the blind index as the conflict target', async () => {
  await seed();
  const user = await orm.em.upsert(User, { email: 'jon@snow.com', name: 'Jon Snow' });
  expect(user.name).toBe('Jon Snow');
  expect(user.email).toBe('jon@snow.com');
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
  await orm.em.upsertMany(User, [
    { email: 'jon@snow.com', name: 'King in the North' },
    { email: 'arya@stark.com', name: 'Arya' },
  ]);
  orm.em.clear();

  const users = await orm.em.find(User, {}, { orderBy: { id: 'asc' } });
  expect(users.map(u => [u.name, u.email])).toEqual([
    ['King in the North', 'jon@snow.com'],
    ['Arya', 'arya@stark.com'],
  ]);
});

test('partial loading does not produce updates of the blind index', async () => {
  const id = await seed();
  const user = await orm.em.findOneOrFail(User, id, { fields: ['email'] });
  expect(user.email).toBe('jon@snow.com');
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('tampered values are rejected', async () => {
  const id = await seed();
  const [row] = await orm.em.execute('select ssn from user');
  const tampered = row.ssn.slice(0, -4) + (row.ssn.endsWith('AAAA') ? 'BBBB' : 'AAAA');
  await orm.em.execute('update user set ssn = ?', [tampered]);
  await expect(orm.em.findOneOrFail(User, id)).rejects.toThrow(
    "Failed to decrypt User.ssn: Value cannot be decrypted with the encryption key '1'",
  );
  await orm.em.execute('update user set ssn = ?', ['plain']);
  await expect(orm.em.findOneOrFail(User, id)).rejects.toThrow(/Value of User.ssn is not encrypted/);
});

test('repeated lookups of the same shape match their own value', async () => {
  const emails = Array.from({ length: 10 }, (_, i) => `user${i}@example.com`);
  await orm.em.insertMany(
    User,
    emails.map((email, i) => ({ name: `User ${i}`, email })),
  );

  for (const [i, email] of emails.entries()) {
    await expect(orm.em.fork().findOneOrFail(User, { email })).resolves.toMatchObject({ name: `User ${i}` });
    await expect(orm.em.fork().find(User, { email: { $in: [email, 'nope'] } })).resolves.toMatchObject([
      { name: `User ${i}` },
    ]);
    await expect(orm.em.fork().count(User, { email: { $ne: email } })).resolves.toBe(9);
  }
});
