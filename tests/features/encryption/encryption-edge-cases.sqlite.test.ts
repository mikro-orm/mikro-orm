import { defineEntity, EncryptedType, Encryptor, MikroORM, p, type Options } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Pet = defineEntity({
  name: 'Pet',
  embeddable: true,
  abstract: true,
  discriminatorColumn: 'kind',
  properties: {
    kind: p.string(),
    chip: p.string().encrypted({ blindIndex: true }),
  },
});

const Cat = defineEntity({
  name: 'Cat',
  embeddable: true,
  extends: Pet,
  discriminatorValue: 'cat',
  properties: {
    lives: p.integer(),
  },
});

const Dog = defineEntity({
  name: 'Dog',
  embeddable: true,
  extends: Pet,
  discriminatorValue: 'dog',
  properties: {
    breed: p.string().encrypted(),
  },
});

const Team = defineEntity({
  name: 'Team',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    motto: p.string().encrypted().nullable(),
    members: () => p.oneToMany(Member).mappedBy('team'),
  },
});

const Member = defineEntity({
  name: 'Member',
  indexes: [
    { properties: 'email' },
    { name: 'member_name_expr', expression: 'create index member_name_expr on member (name)' },
  ],
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    email: p.string().fieldName('e_mail').encrypted({ blindIndex: true }),
    nick: p.string().encrypted().nullable(),
    active: p.boolean().encrypted({ blindIndex: true }).nullable(),
    score: p.decimal().encrypted({ blindIndex: true }).nullable(),
    bornAt: p.datetime().encrypted().nullable(),
    meta: p.json<{ level: number }>().encrypted().nullable(),
    pet: () => p.embedded([Cat, Dog]).nullable(),
    team: () => p.manyToOne(Team).nullable(),
  },
});

const key = Buffer.alloc(32, 1).toString('base64');
const entities = [Team, Member, Pet, Cat, Dog];
const orms: MikroORM[] = [];

async function init(options: Options = {}) {
  const orm = await MikroORM.init({ entities, dbName: ':memory:', encryption: { keys: { 1: key } }, ...options });
  orms.push(orm);
  await orm.schema.create();

  return orm;
}

afterEach(async () => {
  vi.restoreAllMocks();
  await Promise.all(orms.splice(0).map(orm => orm.close(true)));
});

test('column and index definitions', async () => {
  const orm = await init();
  const sql = await orm.schema.getCreateSchemaSQL();
  expect(sql).toMatch(/`e_mail` text not null, `e_mail_blind_index` text not null/);
  expect(sql).toMatch(/create index `member_e_mail_blind_index_index` on `member` \(`e_mail_blind_index`\)/);
  expect(sql).toMatch(/create index member_name_expr on member \(name\)/);
  expect(sql).toMatch(/`pet_chip` text null, `pet_breed` text null, `pet_chip_blind_index` text null/);
});

test('polymorphic embeddables', async () => {
  const orm = await init();
  orm.em.create(Member, { name: 'Jon', email: 'jon@snow.com', pet: { kind: 'dog', chip: 'D-1', breed: 'direwolf' } });
  orm.em.create(Member, { name: 'Arya', email: 'arya@stark.com', pet: { kind: 'cat', chip: 'C-1', lives: 9 } });
  await orm.em.flush();
  orm.em.clear();

  const [row] = await orm.em.execute('select * from member order by id');
  expect(row).toMatchObject({
    pet_kind: 'dog',
    pet_chip: expect.stringMatching(/^enc:v1:1:/),
    pet_chip_blind_index: expect.stringMatching(/^[0-9a-f]{64}$/),
    pet_breed: expect.stringMatching(/^enc:v1:1:/),
  });

  const jon = await orm.em.findOneOrFail(Member, { pet: { chip: 'D-1' } });
  expect(jon.pet).toMatchObject({ kind: 'dog', chip: 'D-1', breed: 'direwolf' });
  const arya = await orm.em.findOneOrFail(Member, { pet: { chip: 'C-1' } });
  expect(arya.pet).toMatchObject({ kind: 'cat', chip: 'C-1', lives: 9 });

  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('conditions', async () => {
  const orm = await init();
  orm.em.create(Member, { name: 'Jon', email: 'jon@snow.com', active: true, score: '1.50', nick: 'Snow' });
  orm.em.create(Member, { name: 'Arya', email: 'arya@stark.com', active: false });
  await orm.em.flush();
  orm.em.clear();

  const find = async (where: object) => {
    const members = await orm.em.fork().find(Member, where, { orderBy: { id: 'asc' } });
    return members.map(member => member.name);
  };

  await expect(find({ email: { $eq: 'jon@snow.com' } })).resolves.toEqual(['Jon']);
  await expect(find({ email: { $ne: 'jon@snow.com', $nin: ['x'] } })).resolves.toEqual(['Arya']);
  await expect(find({ email: { $in: [] } })).resolves.toEqual([]);
  await expect(find({ nick: { $in: [null] } })).resolves.toEqual(['Arya']);
  await expect(find({ email: [null, 'jon@snow.com'] })).resolves.toEqual(['Jon']);
  await expect(find({ email: { $nin: [null, 'jon@snow.com'] } })).resolves.toEqual(['Arya']);
  await expect(find({ nick: { $nin: [null] } })).resolves.toEqual(['Jon']);
  await expect(find({ email: { $ne: null, $nin: ['jon@snow.com'] } })).resolves.toEqual(['Arya']);
  await expect(find({ email: { $exists: true, $ne: 'jon@snow.com' } })).resolves.toEqual(['Arya']);
  await expect(find({ active: true })).resolves.toEqual(['Jon']);
  await expect(find({ score: '1.50' })).resolves.toEqual(['Jon']);
  await expect(find({ score: null })).resolves.toEqual(['Arya']);
  await expect(find({ nick: { $ne: null } })).resolves.toEqual(['Jon']);
  await expect(find({ nick: { $eq: null } })).resolves.toEqual(['Arya']);
});

test('conditions that cannot use the plain value while the data are being encrypted', async () => {
  const orm = await init({ encryption: { keys: { 1: key }, allowPlaintext: true } });
  await orm.em.execute(
    `insert into member (name, e_mail, active, score, meta) values ('Old', 'old@example.com', 'true', '1.50', '{"level":1}')`,
  );
  orm.em.create(Member, { name: 'New', email: 'new@example.com', active: true, score: '1.50' });
  await orm.em.flush();
  orm.em.clear();

  const find = async (where: object) => {
    const members = await orm.em.fork().find(Member, where, { orderBy: { id: 'asc' } });
    return members.map(member => member.name);
  };

  // a decimal is stored as a string, so its plain value is known
  await expect(find({ score: '1.50' })).resolves.toEqual(['Old', 'New']);
  // a boolean has no single text form, mixed operators and empty lists are not rewritten either
  await expect(find({ active: true })).resolves.toEqual(['New']);
  await expect(find({ email: { $ne: 'x', $nin: ['y'] } })).resolves.toEqual(['New']);
  await expect(find({ email: { $in: [] } })).resolves.toEqual([]);
  await expect(find({ email: { $in: [null, 'new@example.com'] } })).resolves.toEqual(['New']);
  await expect(find({ email: null })).resolves.toEqual([]);
  await expect(find({ nick: null })).resolves.toEqual(['Old', 'New']);
  await expect(find({ email: { $ne: null } })).resolves.toEqual(['Old', 'New']);
  await expect(find({ email: { $exists: true } })).resolves.toEqual(['Old', 'New']);

  const old = await orm.em.findOneOrFail(Member, { email: 'old@example.com' });
  expect(old).toMatchObject({ active: true, score: '1.50', meta: { level: 1 } });
});

test('result cache with relations, embeddables and `findOne`', async () => {
  const orm = await init({ resultCache: { global: 5000 } });
  const team = orm.em.create(Team, { name: 'Stark', motto: 'winter is coming' });
  orm.em.create(Member, {
    name: 'Jon',
    email: 'jon@snow.com',
    bornAt: new Date('2020-01-02T03:04:05.000Z'),
    pet: { kind: 'dog', chip: 'D-1', breed: 'direwolf' },
    team,
  });
  await orm.em.flush();
  orm.em.clear();

  const load = () => orm.em.fork().findOneOrFail(Member, { name: 'Jon' }, { populate: ['team'], cache: ['jon', 5000] });
  const first = await load();
  const cached = JSON.stringify(await orm.config.getResultCacheAdapter().get('jon'));
  expect(cached).not.toMatch(/jon@snow|winter is coming|direwolf|"D-1"/);
  expect(cached).toContain('enc:v1:1:');

  const mock = mockLogger(orm);
  const second = await load();
  expect(mock).not.toHaveBeenCalled();
  expect(second).not.toBe(first);
  expect(second).toMatchObject({
    email: 'jon@snow.com',
    bornAt: new Date('2020-01-02T03:04:05.000Z'),
    pet: { kind: 'dog', chip: 'D-1', breed: 'direwolf' },
    team: { name: 'Stark', motto: 'winter is coming' },
  });

  // a relation that is not populated is cached as its primary key
  await orm.em.fork().find(Member, {}, { cache: ['members', 5000] });
  const [member] = await orm.em.fork().find(Member, {}, { cache: ['members', 5000] });
  expect(member.email).toBe('jon@snow.com');
  expect(member.team!.id).toBe(team.id);

  // nothing to encrypt in collections holding only the primary keys, or in entities without a value
  orm.em.create(Team, { name: 'Empty' });
  await orm.em.flush();
  await orm.em.fork().find(Team, {}, { populate: ['members:ref'], cache: ['refs', 5000] });
  const refs = await orm.em.fork().find(Team, {}, { populate: ['members:ref'], cache: ['refs', 5000] });
  expect(refs.map(t => [t.name, t.motto])).toEqual([
    ['Stark', 'winter is coming'],
    ['Empty', null],
  ]);

  await orm.em.fork().find(Team, { name: 'Empty' }, { cache: ['empty', 5000] });
  const empty = await orm.em.fork().find(Team, { name: 'Empty' }, { cache: ['empty', 5000] });
  expect(empty).toMatchObject([{ name: 'Empty', motto: null }]);

  const teams = await orm.em.fork().find(Team, {}, { populate: ['members'], cache: ['teams', 5000] });
  const again = await orm.em.fork().find(Team, {}, { populate: ['members'], cache: ['teams', 5000] });
  expect(again[0].members[0].email).toBe(teams[0].members[0].email);
  expect(JSON.stringify(await orm.config.getResultCacheAdapter().get('teams'))).not.toContain('jon@snow');
});

test('values of various types via the raw helpers', async () => {
  const orm = await init({ encryption: { keys: { 1: key }, allowPlaintext: true } });
  const { encrypt, decrypt, blindIndex } = {
    encrypt: (prop: string, value: unknown) => orm.encryption.encrypt(Member, prop as 'nick', value),
    decrypt: (prop: string, value: unknown) => orm.encryption.decrypt(Member, prop as 'nick', value as string),
    blindIndex: (prop: string, value: unknown) => orm.encryption.blindIndex(Member, prop as 'nick', value),
  };

  expect(encrypt('nick', null)).toBeNull();
  expect(decrypt('nick', null)).toBeNull();
  expect(blindIndex('email', null)).toBeNull();
  expect(blindIndex('nick', 'Snow')).toMatch(/^[0-9a-f]{64}$/);

  // a date given as a string or a timestamp is stored as a date
  expect(decrypt('bornAt', encrypt('bornAt', '2020-01-02T03:04:05.000Z'))).toEqual(
    new Date('2020-01-02T03:04:05.000Z'),
  );
  expect(decrypt('bornAt', encrypt('bornAt', 1577934245000))).toEqual(new Date(1577934245000));
  expect(decrypt('nick', encrypt('nick', 10n))).toBe(10n);

  // values that are not encrypted yet
  expect(decrypt('active', 'true')).toBe(true);
  expect(decrypt('active', '0')).toBe(false);
  expect(decrypt('active', 1)).toBe(1);
  expect(decrypt('bornAt', '1577934245000')).toEqual(new Date(1577934245000));
  expect(decrypt('bornAt', '2020-01-02 03:04:05')).toEqual(new Date('2020-01-02T03:04:05.000Z'));
  expect(decrypt('bornAt', '2020-01-02T03:04:05+01:00')).toEqual(new Date('2020-01-02T02:04:05.000Z'));
  expect(decrypt('meta', '{"level":2}')).toEqual({ level: 2 });

  const type = orm.getMetadata(Member).properties.nick.customType as EncryptedType;
  const a = type.convertToDatabaseValue('x');
  expect(type.compareValues(a, a)).toBe(true);
  expect(type.compareValues(a, type.convertToDatabaseValue('x'))).toBe(true);
  expect(type.compareValues(a, type.convertToDatabaseValue('y'))).toBe(false);
  expect(type.compareValues(a, null)).toBe(false);
  expect(type.compareValues(null, undefined)).toBe(true);
  expect(type.compareValues(a, 'x')).toBe(false);
  expect(() => decrypt('nick', 'enc:v1:1:abc')).toThrow('Failed to decrypt Member.nick: Malformed encrypted value');
});

test('keys provided via a function', async () => {
  const sync = new MikroORM({ entities, dbName: ':memory:', encryption: { keys: () => ({ 1: key }) } });
  orms.push(sync);
  await sync.schema.create();
  sync.em.create(Team, { name: 'Stark', motto: 'winter is coming' });
  await sync.em.flush();
  await expect(sync.em.fork().findOneOrFail(Team, { name: 'Stark' })).resolves.toMatchObject({
    motto: 'winter is coming',
  });

  const failing = new MikroORM({
    entities,
    dbName: ':memory:',
    encryption: {
      keys: async () => {
        throw new Error('secret manager is down');
      },
    },
  });
  orms.push(failing);
  expect(() => failing.encryption.encrypt(Team, 'motto', 'x')).toThrow('Encryption keys are provided asynchronously');
  await expect(failing.encryption.loadKeys()).rejects.toThrow('secret manager is down');
});

test('`node:crypto` is required', () => {
  vi.spyOn(process, 'getBuiltinModule').mockReturnValue(undefined as never);
  expect(() => Encryptor.generateKey()).toThrow('Encrypted properties require the `node:crypto` module');
});

test('numeric types keep their runtime type', async () => {
  const Price = defineEntity({
    name: 'Price',
    properties: {
      id: p.integer().primary(),
      rate: p.double().encrypted({ blindIndex: true }),
      amount: p.decimal('number').encrypted({ blindIndex: true }),
      precise: p.decimal().encrypted({ blindIndex: true }),
      views: p.bigint('number').encrypted({ blindIndex: true }),
      total: p.bigint().encrypted({ blindIndex: true }),
      ratio: p.float().encrypted({ blindIndex: true }),
    },
  });
  const orm = await MikroORM.init({ entities: [Price], dbName: ':memory:', encryption: { keys: { 1: key } } });
  orms.push(orm);
  await orm.schema.create();
  const values = { rate: 1.5, amount: 2.5, precise: '3.50', views: 7, total: 9007199254740993n, ratio: 0.25 };
  orm.em.create(Price, values);
  await orm.em.flush();
  orm.em.clear();

  const price = await orm.em.findOneOrFail(Price, 1);
  expect({ ...price }).toEqual({ id: 1, ...values });
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();

  for (const [name, value] of Object.entries(values)) {
    await expect(orm.em.fork().count(Price, { [name]: value })).resolves.toBe(1);
  }
});
