import { defineEntity, MikroORM, ObjectId, p } from '@mikro-orm/mongodb';
import { mockLogger } from '../../helpers.js';

const Profile = defineEntity({
  name: 'EncProfile',
  embeddable: true,
  properties: {
    phone: p.string().encrypted({ blindIndex: true }).nullable(),
  },
});

const Member = defineEntity({
  name: 'EncMember',
  properties: {
    _id: p.type(ObjectId).primary(),
    name: p.string(),
    email: p.string().encrypted({ blindIndex: true }).unique(),
    salary: p.float().encrypted().nullable(),
    hiredAt: p.datetime().encrypted().nullable(),
    meta: p.json<{ tags: string[] }>().encrypted().nullable(),
    profile: () => p.embedded(Profile).nullable(),
  },
});

const key1 = Buffer.alloc(32, 1).toString('base64');
const key2 = Buffer.alloc(32, 2).toString('base64');
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Member, Profile],
    dbName: 'mikro_orm_encryption',
    encryption: { keys: { 1: key1 } },
  });
  await orm.schema.refresh();
});

beforeEach(() => orm.schema.clear());

afterAll(() => orm.close(true));

async function seed() {
  orm.em.create(Member, {
    name: 'Jon',
    email: 'jon@snow.com',
    salary: 1234.5,
    hiredAt: new Date('2020-01-02T03:04:05.678Z'),
    meta: { tags: ['a', 'b'] },
    profile: { phone: '+420123' },
  });
  orm.em.create(Member, { name: 'Arya', email: 'arya@stark.com' });
  await orm.em.flush();
  orm.em.clear();
}

test('crud and querying', async () => {
  await seed();
  const docs = await orm.em.getCollection(Member).find().sort({ name: -1 }).toArray();
  expect(docs[0]).toMatchObject({
    email: expect.stringMatching(/^enc:v1:1:/),
    emailBlindIndex: expect.stringMatching(/^[0-9a-f]{64}$/),
    salary: expect.stringMatching(/^enc:v1:1:/),
    hiredAt: expect.stringMatching(/^enc:v1:1:/),
    meta: expect.stringMatching(/^enc:v1:1:/),
    profile_phone: expect.stringMatching(/^enc:v1:1:/),
    profile_phoneBlindIndex: expect.stringMatching(/^[0-9a-f]{64}$/),
  });

  const mock = mockLogger(orm);
  const jon = await orm.em.findOneOrFail(Member, { email: 'jon@snow.com' });
  expect(mock.mock.calls[0][0]).not.toContain('snow.com');
  expect(jon).toMatchObject({
    name: 'Jon',
    email: 'jon@snow.com',
    salary: 1234.5,
    hiredAt: new Date('2020-01-02T03:04:05.678Z'),
    meta: { tags: ['a', 'b'] },
    profile: { phone: '+420123' },
  });
  expect(Object.keys(jon.profile!)).toEqual(['phone']);
  await expect(orm.em.count(Member, { email: { $in: ['jon@snow.com', 'arya@stark.com'] } })).resolves.toBe(2);
  await expect(orm.em.count(Member, { email: { $ne: 'jon@snow.com' } })).resolves.toBe(1);
  await expect(orm.em.count(Member, { profile: { phone: '+420123' } })).resolves.toBe(1);
  await expect(orm.em.find(Member, { email: /snow/ })).rejects.toThrow(
    'Encrypted property EncMember.email can be compared only with a value',
  );
  await expect(orm.em.find(Member, {}, { orderBy: { email: 'asc' } })).rejects.toThrow(
    'Cannot order by encrypted property EncMember.email',
  );

  mock.mockReset();
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();

  jon.email = 'jon@stark.com';
  jon.profile!.phone = '+420456';
  await orm.em.flush();
  expect(mock.mock.calls.map(call => call[0]).join('\n')).not.toMatch(/jon@stark|\+420456/);
  orm.em.clear();

  await expect(orm.em.findOne(Member, { email: 'jon@snow.com' })).resolves.toBeNull();
  await expect(orm.em.findOneOrFail(Member, { profile: { phone: '+420456' } })).resolves.toMatchObject({
    email: 'jon@stark.com',
  });

  orm.em.create(Member, { name: 'Jon 2', email: 'jon@stark.com' });
  await expect(orm.em.flush()).rejects.toThrow(/duplicate key/);
});

test('raw writes and upsert', async () => {
  await orm.em.insertMany(Member, [
    { name: 'Jon', email: 'jon@snow.com' },
    { name: 'Arya', email: 'arya@stark.com' },
  ]);
  await orm.em.nativeUpdate(Member, { email: 'arya@stark.com' }, { email: 'arya@faceless.com', salary: 5 });
  await expect(orm.em.findOneOrFail(Member, { email: 'arya@faceless.com' })).resolves.toMatchObject({ salary: 5 });
  orm.em.clear();

  await orm.em.insert(Member, { name: 'Bran', email: 'bran@stark.com', profile: { phone: '+420789' } });
  const [bran] = await orm.em.getCollection(Member).find({ name: 'Bran' }).toArray();
  expect(bran).toMatchObject({
    email: expect.stringMatching(/^enc:v1:1:/),
    emailBlindIndex: expect.stringMatching(/^[0-9a-f]{64}$/),
    profile_phone: expect.stringMatching(/^enc:v1:1:/),
    profile_phoneBlindIndex: expect.stringMatching(/^[0-9a-f]{64}$/),
  });
  await expect(orm.em.findOneOrFail(Member, { profile: { phone: '+420789' } })).resolves.toMatchObject({
    email: 'bran@stark.com',
  });
  await orm.em.nativeDelete(Member, { email: 'bran@stark.com' });
  orm.em.clear();

  await orm.em.upsert(Member, { name: 'Jon Snow', email: 'jon@snow.com' });
  await orm.em.upsertMany(Member, [
    { name: 'Arya Stark', email: 'arya@faceless.com' },
    { name: 'Sansa', email: 'sansa@stark.com' },
  ]);
  orm.em.clear();
  const members = await orm.em.find(Member, {}, { orderBy: { name: 'asc' } });
  expect(members.map(member => [member.name, member.email])).toEqual([
    ['Arya Stark', 'arya@faceless.com'],
    ['Jon Snow', 'jon@snow.com'],
    ['Sansa', 'sansa@stark.com'],
  ]);
});

test('key rotation', async () => {
  await seed();
  orm.config.set('encryption', { keys: { 1: key1, 2: key2 }, currentKey: 2 });
  orm.config.resetServiceCache();

  try {
    await expect(orm.em.findOneOrFail(Member, { email: 'jon@snow.com' })).resolves.toMatchObject({ name: 'Jon' });
    orm.em.clear();
    await expect(orm.encryption.reencrypt({ batchSize: 1 })).resolves.toEqual({ EncMember: 2 });
    await expect(orm.encryption.reencrypt()).resolves.toEqual({ EncMember: 0 });
    orm.config.set('encryption', { keys: { 2: key2 } });
    orm.config.resetServiceCache();
    const jon = await orm.em.findOneOrFail(Member, { profile: { phone: '+420123' } });
    expect(jon).toMatchObject({ email: 'jon@snow.com', salary: 1234.5, profile: { phone: '+420123' } });
  } finally {
    orm.config.set('encryption', { keys: { 1: key1 } });
    orm.config.resetServiceCache();
  }
});

test('documents that are not encrypted yet can be found', async () => {
  const plain = await MikroORM.init({
    entities: [Member, Profile],
    dbName: 'mikro_orm_encryption',
    encryption: { keys: { 1: key1 }, allowPlaintext: true },
  });
  await plain.em.getCollection(Member).insertOne({ name: 'Old', email: 'old@example.com' } as any);
  plain.em.create(Member, { name: 'New', email: 'new@example.com' });
  await plain.em.flush();
  plain.em.clear();

  const find = async (where: object) => {
    const members = await plain.em.fork().find(Member, where, { orderBy: { name: 'asc' } });
    return members.map(member => member.name);
  };

  await expect(find({ email: 'old@example.com' })).resolves.toEqual(['Old']);
  await expect(find({ email: ['old@example.com', 'new@example.com'] })).resolves.toEqual(['New', 'Old']);
  await expect(find({ email: { $ne: 'old@example.com' } })).resolves.toEqual(['New']);
  await expect(plain.encryption.reencrypt()).resolves.toEqual({ EncMember: 1 });
  await expect(find({ email: 'old@example.com' })).resolves.toEqual(['Old']);
  await plain.close(true);
});

test('raw updates with operators and dotted paths never store the plain value', async () => {
  await seed();
  const docs = () => orm.em.getCollection(Member).find().sort({ name: -1 }).toArray();
  const where = { email: 'jon@snow.com' };

  await orm.em.nativeUpdate(Member, where, { $set: { email: 'PLAIN1@x.com', salary: 11 } } as any);
  await orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { 'profile.phone': 'PLAIN2' } as any);
  await orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $set: { 'profile.phone': 'PLAIN3' } } as any);
  expect(JSON.stringify(await docs())).not.toMatch(/PLAIN\d/);

  const jon = await orm.em.fork().findOneOrFail(Member, { profile: { phone: 'PLAIN3' } });
  expect(jon).toMatchObject({ email: 'PLAIN1@x.com', salary: 11, profile: { phone: 'PLAIN3' } });

  await orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $unset: { 'profile.phone': '' } } as any);
  const [doc] = await docs();
  expect(doc).not.toHaveProperty('profile_phone');
  expect(doc).not.toHaveProperty('profile_phoneBlindIndex');

  await expect(orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $inc: { salary: 1 } } as any)).rejects.toThrow(
    'Operator $inc cannot be used with encrypted property EncMember.salary',
  );
  await expect(
    orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $rename: { name: 'email' } } as any),
  ).rejects.toThrow('Operator $rename cannot be used with encrypted property EncMember.email');
  await orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $set: { name: 'Jon Snow' } } as any);
  expect((await docs())[0].name).toBe('Jon Snow');

  // removing the value removes its blind index too
  await orm.em.nativeUpdate(Member, { email: 'PLAIN1@x.com' }, { $unset: { email: '' } } as any);
  const [unset] = await docs();
  expect(unset).not.toHaveProperty('email');
  expect(unset).not.toHaveProperty('emailBlindIndex');
});

test('re-encrypting does not overwrite a concurrent write', async () => {
  await seed();
  orm.config.set('encryption', { keys: { 1: key1, 2: key2 }, currentKey: 2 });
  orm.config.resetServiceCache();
  const driver = orm.em.getDriver();
  const nativeUpdate = driver.nativeUpdate.bind(driver);
  let done = false;

  // another request changes a document after the batch was read, and before it is written
  const spy = vi.spyOn(driver, 'nativeUpdate').mockImplementation(async (...args) => {
    if (!done) {
      done = true;
      await orm.em.fork().nativeUpdate(Member, { name: 'Jon' }, { salary: 999 });
    }

    return nativeUpdate(...args);
  });

  try {
    await orm.encryption.reencrypt();
    spy.mockRestore();
    await expect(orm.em.fork().findOneOrFail(Member, { name: 'Jon' })).resolves.toMatchObject({ salary: 999 });
    await orm.encryption.reencrypt();
    const docs = await orm.em.getCollection(Member).find().toArray();
    expect(JSON.stringify(docs)).not.toContain('enc:v1:1:');
  } finally {
    spy.mockRestore();
    orm.config.set('encryption', { keys: { 1: key1 } });
    orm.config.resetServiceCache();
  }
});

test('a missing blind index is not filled in from a value that changed meanwhile', async () => {
  await seed();
  const blindIndex = orm.getMetadata(Member).props.find(prop => prop.blindIndexOf === 'email')!.fieldNames[0];
  await orm.em.getCollection(Member).updateOne({ name: 'Jon' }, { $unset: { [blindIndex]: '' } });
  const driver = orm.em.getDriver();
  const nativeUpdate = driver.nativeUpdate.bind(driver);
  let done = false;

  // another request changes the document after the batch was read, and before it is written
  const spy = vi.spyOn(driver, 'nativeUpdate').mockImplementation(async (...args) => {
    if (!done) {
      done = true;
      await orm.em.fork().nativeUpdate(Member, { name: 'Jon' }, { email: 'new@snow.com' });
    }

    return nativeUpdate(...args);
  });

  try {
    await expect(orm.encryption.reencrypt()).resolves.toEqual({ EncMember: 0 });
  } finally {
    spy.mockRestore();
  }

  await expect(orm.em.fork().count(Member, { email: 'new@snow.com' })).resolves.toBe(1);
  await expect(orm.em.fork().count(Member, { email: 'jon@snow.com' })).resolves.toBe(0);
});

test('upserting with merged and excluded fields', async () => {
  await seed();
  const data = { name: 'Jon', email: 'new@snow.com', salary: 1 };
  const emails = async () => {
    const found = await orm.em.fork().find(Member, { email: ['jon@snow.com', 'new@snow.com'] });
    return found.map(member => [member.email, member.salary]);
  };

  await orm.em.fork().upsert(Member, data, { onConflictFields: ['name'], onConflictExcludeFields: ['email'] });
  await expect(emails()).resolves.toEqual([['jon@snow.com', 1]]);

  await orm.em.fork().upsertMany(Member, [{ ...data, salary: 2 }], {
    onConflictFields: ['name'],
    onConflictMergeFields: ['email'],
  });
  await expect(emails()).resolves.toEqual([['new@snow.com', 1]]);

  await orm.em.fork().upsert(Member, { ...data, salary: 3 }, { onConflictFields: ['email'] });
  await expect(emails()).resolves.toEqual([['new@snow.com', 3]]);
  await expect(orm.em.fork().count(Member)).resolves.toBe(2);
});
