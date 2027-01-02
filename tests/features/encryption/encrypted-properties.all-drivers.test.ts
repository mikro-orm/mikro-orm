import { defineEntity, type IDatabaseDriver, MikroORM, p, Utils } from '@mikro-orm/core';
import { mockLogger } from '../../helpers.js';
import { PLATFORMS } from '../../bootstrap.js';

const Role = { ADMIN: 'admin', USER: 'user' } as const;

const Team = defineEntity({
  name: 'EncTeam',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    secret: p.string().encrypted().nullable(),
    members: () => p.oneToMany(Member).mappedBy('team'),
  },
});

const Member = defineEntity({
  name: 'EncMember',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    email: p.string().encrypted({ blindIndex: true }).unique(),
    role: p.enum(Object.values(Role)).encrypted({ blindIndex: true }),
    salary: p.float().encrypted().nullable(),
    hiredAt: p.datetime().encrypted().nullable(),
    meta: p.json<{ tags: string[] }>().encrypted().nullable(),
    team: () => p.manyToOne(Team).nullable(),
  },
});

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { port: 3308 },
  mariadb: { port: 3309 },
  mssql: { password: 'Root.Root' },
  postgresql: {},
  oracledb: { password: 'oracle123', schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' } },
};

describe.each(Utils.keys(options))('encrypted properties [%s]', type => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<IDatabaseDriver>({
      entities: [Team, Member],
      driver: PLATFORMS[type],
      dbName: 'mikro_orm_encryption',
      encryption: { keys: { 1: Buffer.alloc(32, 1).toString('base64') } },
      ...options[type],
    });
    await orm.schema.refresh();
  });

  beforeEach(() => orm.schema.clear());
  afterAll(() => orm.close(true));

  async function seed() {
    const team = orm.em.create(Team, { name: 'Stark', secret: 'winter is coming' });
    orm.em.create(Member, {
      name: 'Jon',
      email: 'jon@snow.com',
      role: Role.ADMIN,
      salary: 1234.5,
      hiredAt: new Date('2020-01-02T03:04:05.678Z'),
      meta: { tags: ['a', 'b'] },
      team,
    });
    orm.em.create(Member, { name: 'Arya', email: 'arya@stark.com', role: Role.USER, team });
    await orm.em.flush();
    orm.em.clear();
  }

  // the oracle driver cannot write a string over 4000 bytes, into any column
  test.skipIf(type === 'oracledb')('large values', async () => {
    const secret = 'x'.repeat(100_000);
    const team = orm.em.create(Team, { name: 'Stark', secret });
    await orm.em.flush();
    await expect(orm.em.fork().findOneOrFail(Team, team.id)).resolves.toMatchObject({ secret });
  });

  test('schema is in sync', async () => {
    await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
  });

  test('crud and querying', async () => {
    await seed();
    const mock = mockLogger(orm, ['query', 'query-params']);
    const jon = await orm.em.findOneOrFail(Member, { email: 'jon@snow.com' });
    expect(mock.mock.calls[0][0]).not.toContain('snow.com');
    expect(jon).toMatchObject({
      name: 'Jon',
      email: 'jon@snow.com',
      role: Role.ADMIN,
      salary: 1234.5,
      hiredAt: new Date('2020-01-02T03:04:05.678Z'),
      meta: { tags: ['a', 'b'] },
    });

    await expect(orm.em.count(Member, { role: Role.USER })).resolves.toBe(1);
    await expect(orm.em.count(Member, { role: [Role.USER, Role.ADMIN] })).resolves.toBe(2);
    await expect(orm.em.count(Member, { email: { $ne: 'jon@snow.com' } })).resolves.toBe(1);
    await expect(orm.em.count(Member, { salary: null })).resolves.toBe(1);
    await expect(orm.em.find(Member, { email: { $like: '%snow%' } })).rejects.toThrow(
      'Operator $like is not supported on encrypted property EncMember.email, only equality can be checked',
    );
    await expect(orm.em.find(Member, {}, { orderBy: { email: 'asc' } })).rejects.toThrow(
      'Cannot order by encrypted property EncMember.email',
    );

    // nothing changed, so nothing gets written
    mock.mockReset();
    await orm.em.flush();
    expect(mock).not.toHaveBeenCalled();

    jon.salary = 2000.5;
    jon.meta!.tags.push('c');
    jon.email = 'jon@stark.com';
    await orm.em.flush();
    const queries = mock.mock.calls.map(call => call[0]).join('\n');
    expect(queries).not.toMatch(/2000\.5|jon@stark|"tags"/);
    orm.em.clear();

    await expect(orm.em.findOne(Member, { email: 'jon@snow.com' })).resolves.toBeNull();
    await expect(orm.em.findOneOrFail(Member, { email: 'jon@stark.com' })).resolves.toMatchObject({
      salary: 2000.5,
      meta: { tags: ['a', 'b', 'c'] },
      hiredAt: new Date('2020-01-02T03:04:05.678Z'),
    });

    orm.em.create(Member, { name: 'Jon 2', email: 'jon@stark.com', role: Role.USER });
    await expect(orm.em.flush()).rejects.toThrow();
  });

  test.each(['select-in', 'joined'] as const)('populating relations with the %s strategy', async strategy => {
    await seed();
    const team = await orm.em.findOneOrFail(
      Team,
      { members: { email: 'arya@stark.com' } },
      { populate: ['members'], strategy, populateWhere: 'all' },
    );
    expect(team.secret).toBe('winter is coming');
    expect(
      team.members
        .getItems()
        .map(member => member.email)
        .sort(),
    ).toEqual(['arya@stark.com', 'jon@snow.com']);
    orm.em.clear();

    const members = await orm.em.find(Member, { team: { name: 'Stark' } }, { populate: ['team'], strategy });
    expect(members.map(member => member.team?.secret)).toEqual(['winter is coming', 'winter is coming']);

    const mock = mockLogger(orm);
    await orm.em.flush();
    expect(mock).not.toHaveBeenCalled();
  });

  test('raw writes and upsert', async () => {
    await orm.em.insertMany(Member, [
      { name: 'Jon', email: 'jon@snow.com', role: Role.ADMIN },
      { name: 'Arya', email: 'arya@stark.com', role: Role.USER },
    ]);
    await orm.em.nativeUpdate(Member, { email: 'arya@stark.com' }, { email: 'arya@faceless.com', salary: 5 });
    await expect(orm.em.findOneOrFail(Member, { email: 'arya@faceless.com' })).resolves.toMatchObject({
      name: 'Arya',
      salary: 5,
    });
    await expect(orm.em.findOne(Member, { email: 'arya@stark.com' })).resolves.toBeNull();
    orm.em.clear();

    await orm.em.upsert(Member, { name: 'Jon Snow', email: 'jon@snow.com', role: Role.ADMIN });
    orm.em.clear();
    await expect(orm.em.count(Member)).resolves.toBe(2);
    await expect(orm.em.findOneOrFail(Member, { email: 'jon@snow.com' })).resolves.toMatchObject({ name: 'Jon Snow' });
    orm.em.clear();

    const members = await orm.em.upsertMany(Member, [
      { name: 'King in the North', email: 'jon@snow.com', role: Role.ADMIN },
      { name: 'Sansa', email: 'sansa@stark.com', role: Role.USER },
    ]);
    expect(members.map(member => [member.name, member.email])).toEqual([
      ['King in the North', 'jon@snow.com'],
      ['Sansa', 'sansa@stark.com'],
    ]);
    const mock = mockLogger(orm);
    await orm.em.flush();
    expect(mock).not.toHaveBeenCalled();
    orm.em.clear();
    await expect(orm.em.count(Member)).resolves.toBe(3);
    await expect(orm.em.findOneOrFail(Member, { email: 'jon@snow.com' })).resolves.toMatchObject({
      name: 'King in the North',
    });
  });

  // an in-memory database is not shared between two connections
  test.skipIf(type === 'sqlite')('lookups with `allowPlaintext` enabled', async () => {
    await seed();
    const plain = await MikroORM.init<IDatabaseDriver>({
      entities: [Team, Member],
      driver: PLATFORMS[type],
      dbName: 'mikro_orm_encryption',
      encryption: { keys: { 1: Buffer.alloc(32, 1).toString('base64') }, allowPlaintext: true },
      ...options[type],
    });
    await expect(plain.em.findOneOrFail(Member, { email: 'jon@snow.com' })).resolves.toMatchObject({ name: 'Jon' });
    await expect(plain.em.count(Member, { email: { $ne: 'jon@snow.com' } })).resolves.toBe(1);
    await plain.close(true);
  });

  // a single in-memory connection cannot run the concurrent write
  const implicitTransactions = [true, false].filter(() => type !== 'sqlite');

  test.each(implicitTransactions)(
    're-encrypting does not overwrite a concurrent write (transactions: %s)',
    async tx => {
      await seed();
      orm.config.set('implicitTransactions', tx);
      const key2 = Buffer.alloc(32, 2).toString('base64');
      orm.config.set('encryption', { keys: { 1: Buffer.alloc(32, 1).toString('base64'), 2: key2 }, currentKey: 2 });
      orm.config.resetServiceCache();
      const driver = orm.em.getDriver();
      const nativeUpdate = driver.nativeUpdate.bind(driver);
      let pending: Promise<unknown> | undefined;

      // another request changes a row after the batch was read, and before it is written
      const spy = vi.spyOn(driver, 'nativeUpdate').mockImplementation(async (...args) => {
        if (!pending) {
          const quote = (id: string) => orm.em.getPlatform().quoteIdentifier(id);
          const table = quote(orm.getMetadata(Member).tableName);
          const salary = orm.encryption.encrypt(Member, 'salary', 999);
          // on another connection, so it has to wait for the batch when its rows are locked
          pending = orm.em
            .getConnection()
            .execute(`update ${table} set ${quote('salary')} = ? where ${quote('name')} = ?`, [salary, 'Arya']);
          await Promise.race([pending, new Promise(resolve => setTimeout(resolve, 500))]);
        }

        return nativeUpdate(...args);
      });

      try {
        await orm.encryption.reencrypt({ entities: [Member] });
        await pending;
        spy.mockRestore();
        await expect(orm.em.fork().findOneOrFail(Member, { name: 'Arya' })).resolves.toMatchObject({ salary: 999 });
        await orm.encryption.reencrypt();
        orm.config.set('encryption', { keys: { 2: key2 } });
        orm.config.resetServiceCache();
        const members = await orm.em.fork().find(Member, {}, { orderBy: { name: 'asc' } });
        expect(members.map(member => [member.name, member.salary])).toEqual([
          ['Arya', 999],
          ['Jon', 1234.5],
        ]);
      } finally {
        spy.mockRestore();
        orm.config.set('implicitTransactions', true);
        orm.config.set('encryption', { keys: { 1: Buffer.alloc(32, 1).toString('base64') } });
        orm.config.resetServiceCache();
      }
    },
  );

  test('key rotation', async () => {
    await seed();
    orm.config.set('encryption', {
      keys: { 1: Buffer.alloc(32, 1).toString('base64'), 2: Buffer.alloc(32, 2).toString('base64') },
      currentKey: 2,
    });
    orm.config.resetServiceCache();

    try {
      await expect(orm.em.findOneOrFail(Member, { email: 'jon@snow.com' })).resolves.toMatchObject({ name: 'Jon' });
      orm.em.clear();
      await expect(orm.encryption.reencrypt({ batchSize: 1 })).resolves.toEqual({ EncTeam: 1, EncMember: 2 });
      await expect(orm.encryption.reencrypt()).resolves.toEqual({ EncTeam: 0, EncMember: 0 });
      orm.config.set('encryption', { keys: { 2: Buffer.alloc(32, 2).toString('base64') } });
      orm.config.resetServiceCache();
      const jon = await orm.em.findOneOrFail(Member, { email: 'jon@snow.com' }, { populate: ['team'] });
      expect(jon).toMatchObject({ salary: 1234.5, role: Role.ADMIN, team: { secret: 'winter is coming' } });
    } finally {
      orm.config.set('encryption', { keys: { 1: Buffer.alloc(32, 1).toString('base64') } });
      orm.config.resetServiceCache();
    }
  });
});
