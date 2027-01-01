import { defineEntity, EncryptionError, MikroORM, p, Utils } from '@mikro-orm/core';
import type { AbstractSqlDriver, SqlEntityManager } from '@mikro-orm/sql';
import { PLATFORMS } from '../../bootstrap.js';

const Account = defineEntity({
  name: 'UpsertAccount',
  properties: {
    id: p.integer().primary(),
    nick: p.string().unique(),
    email: p.string().encrypted({ blindIndex: true }).unique(),
    ssn: p.string().encrypted().nullable(),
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

describe.each(Utils.keys(options))('upserting encrypted properties [%s]', type => {
  let orm: MikroORM<AbstractSqlDriver>;

  beforeAll(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      entities: [Account],
      driver: PLATFORMS[type],
      dbName: 'mikro_orm_encryption_upsert',
      encryption: { keys: { 1: Buffer.alloc(32, 1).toString('base64') } },
      ...options[type],
    });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    await orm.em.insertMany(Account, [
      { id: 1, nick: 'jon', email: 'jon@snow.com', ssn: 'S1' },
      { id: 2, nick: 'arya', email: 'arya@stark.com', ssn: 'S2' },
    ]);
  });

  afterAll(() => orm.close(true));

  // the value and its blind index have to match, so the row is found by what it holds and by nothing else
  async function expectJon(email: string, ssn: string) {
    const jon = await orm.em.fork().findOneOrFail(Account, { nick: 'jon' });
    expect(jon).toMatchObject({ email, ssn });
    const found = await orm.em.fork().find(Account, { email: ['jon@snow.com', 'new@snow.com'] });
    expect(found.map(account => account.email)).toEqual([email]);
    await expect(orm.em.fork().count(Account)).resolves.toBe(2);
  }

  const data = { nick: 'jon', email: 'new@snow.com', ssn: 'S9' };

  test('merged fields', async () => {
    await orm.em.fork().upsert(Account, data, { onConflictFields: ['nick'], onConflictMergeFields: ['email'] });
    await expectJon('new@snow.com', 'S1');
  });

  test('excluded fields', async () => {
    await orm.em.fork().upsert(Account, data, { onConflictFields: ['nick'], onConflictExcludeFields: ['email'] });
    await expectJon('jon@snow.com', 'S9');
  });

  test('merged fields of more rows', async () => {
    await orm.em.fork().upsertMany(Account, [data], { onConflictFields: ['nick'], onConflictMergeFields: ['email'] });
    await expectJon('new@snow.com', 'S1');
  });

  test('excluded fields of more rows', async () => {
    await orm.em.fork().upsertMany(Account, [data], { onConflictFields: ['nick'], onConflictExcludeFields: ['email'] });
    await expectJon('jon@snow.com', 'S9');
  });

  test('conflict on the encrypted property', async () => {
    const jon = await orm.em
      .fork()
      .upsert(Account, { nick: 'jon', email: 'jon@snow.com', ssn: 'S9' }, { onConflictFields: ['email'] });
    expect(jon.id).toBe(1);
    await expectJon('jon@snow.com', 'S9');

    const [arya] = await orm.em
      .fork()
      .upsertMany(Account, [{ nick: 'arya', email: 'arya@stark.com', ssn: 'S8' }], { onConflictFields: ['email'] });
    expect(arya).toMatchObject({ id: 2, ssn: 'S8' });
    await expect(orm.em.fork().count(Account)).resolves.toBe(2);

    await expect(orm.em.fork().upsert(Account, data, { onConflictFields: ['ssn'] })).rejects.toThrow(
      new EncryptionError(
        `Cannot use encrypted property UpsertAccount.ssn in 'onConflictFields' without a blind index`,
      ),
    );
  });

  test('query builder', async () => {
    const qb = () => (orm.em.fork() as SqlEntityManager).createQueryBuilder(Account);

    await qb().insert(data).onConflict('nick').merge(['email']).execute();
    await expectJon('new@snow.com', 'S1');

    await qb().insert(data).onConflict('nick').merge({ email: 'jon@snow.com', ssn: 'S7' }).execute();
    await expectJon('jon@snow.com', 'S7');
    const [row] = await orm.em.execute(qb().select(['email', 'ssn']).where({ nick: 'jon' }).getFormattedQuery());
    expect(row.email).toMatch(/^enc:v1:1:/);
    expect(row.ssn).toMatch(/^enc:v1:1:/);

    await qb().insert({ nick: 'jon', email: 'jon@snow.com', ssn: 'S6' }).onConflict('email').merge(['ssn']).execute();
    await expectJon('jon@snow.com', 'S6');

    expect(() => qb().insert(data).onConflict('ssn')).toThrow(
      new EncryptionError(`Cannot use encrypted property UpsertAccount.ssn in 'onConflict' without a blind index`),
    );
  });
});
