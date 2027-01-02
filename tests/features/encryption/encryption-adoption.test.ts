import { defineEntity, type IDatabaseDriver, MikroORM, p, Utils } from '@mikro-orm/core';
import type { SqlEntityManager } from '@mikro-orm/sql';
import { mkdirSync, rmSync } from 'node:fs';
import { PLATFORMS } from '../../bootstrap.js';
import { TEMP_DIR } from '../../helpers.js';

const Before = defineEntity({
  name: 'AdoptUser',
  properties: {
    id: p.integer().primary(),
    email: p.string().unique(),
    age: p.integer().nullable(),
    bornAt: p.datetime().nullable(),
  },
});

const After = defineEntity({
  name: 'AdoptUser',
  properties: {
    id: p.integer().primary(),
    email: p.string().encrypted({ blindIndex: true }).unique(),
    age: p.integer().encrypted({ blindIndex: true }).nullable(),
    bornAt: p.datetime().encrypted().nullable(),
  },
});

const options = {
  sqlite: { dbName: `${TEMP_DIR}/mikro_orm_encryption_adoption.db` },
  mysql: { port: 3308 },
  mariadb: { port: 3309 },
  postgresql: {},
  mssql: { password: 'Root.Root' },
};
const keys = { 1: Buffer.alloc(32, 1).toString('base64') };

beforeAll(() => mkdirSync(TEMP_DIR, { recursive: true }));
afterAll(() => rmSync(options.sqlite.dbName, { force: true }));

const bornAt = new Date('2020-01-02T03:04:05.000Z');

describe.each(Utils.keys(options))('encrypting properties of an existing table [%s]', type => {
  const init = (entities: (typeof Before | typeof After)[], encryption = {}) =>
    MikroORM.init<IDatabaseDriver>({
      driver: PLATFORMS[type],
      dbName: 'mikro_orm_encryption_adoption',
      entities,
      encryption,
      ...options[type],
    });

  test('the application keeps working while the data are being encrypted', async () => {
    const before = await init([Before]);
    await before.schema.refresh();
    before.em.create(Before, { email: 'a@example.com', age: 42, bornAt });
    before.em.create(Before, { email: 'b@example.com' });
    await before.em.flush();
    await before.close(true);

    // 1. the columns hold plain values, the blind indexes are empty
    const orm = await init([After], { keys, allowPlaintext: true });
    await orm.schema.update();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

    const find = async (where: object) => {
      const users = await orm.em.fork().find(After, where, { orderBy: { id: 'asc' } });
      return users.map(user => user.email);
    };
    const users = await orm.em.fork().find(After, {}, { orderBy: { id: 'asc' } });
    expect(users.map(user => [user.email, user.age, user.bornAt])).toEqual([
      ['a@example.com', 42, bornAt],
      ['b@example.com', null, null],
    ]);

    // 2. new rows are encrypted, and both kinds can be found
    const em = orm.em.fork();
    em.create(After, { email: 'c@example.com', age: 42 });
    await em.flush();

    await expect(find({ email: 'a@example.com' })).resolves.toEqual(['a@example.com']);
    await expect(find({ email: 'c@example.com' })).resolves.toEqual(['c@example.com']);
    await expect(find({ email: ['a@example.com', 'c@example.com', 'x'] })).resolves.toEqual([
      'a@example.com',
      'c@example.com',
    ]);
    await expect(find({ email: { $ne: 'a@example.com' } })).resolves.toEqual(['b@example.com', 'c@example.com']);
    await expect(find({ email: { $nin: ['a@example.com', 'c@example.com'] } })).resolves.toEqual(['b@example.com']);
    await expect(find({ age: 42 })).resolves.toEqual(['a@example.com', 'c@example.com']);
    await expect(
      find({ $or: [{ email: 'b@example.com' }, { age: 42, email: { $ne: 'c@example.com' } }] }),
    ).resolves.toEqual(['a@example.com', 'b@example.com']);
    await expect(orm.em.fork().count(After, { email: 'a@example.com' })).resolves.toBe(1);
    const sql = orm.em as SqlEntityManager;
    await expect(sql.createQueryBuilder(After).where({ email: 'a@example.com' }).getCount()).resolves.toBe(1);
    await expect(orm.em.nativeUpdate(After, { email: 'b@example.com' }, { age: 7 })).resolves.toBe(1);

    // 3. the rest gets encrypted
    await expect(orm.encryption.reencrypt()).resolves.toEqual({ AdoptUser: 2 });
    const rows = await sql.execute('select * from adopt_user');
    expect(rows.every(row => row.email.startsWith('enc:v1:1:') && row.email_blind_index)).toBe(true);
    await expect(find({ email: 'a@example.com' })).resolves.toEqual(['a@example.com']);
    await orm.close(true);

    // 4. plain values are no longer accepted, and the blind index becomes required
    const after = await init([After], { keys });
    await after.schema.update();
    await expect(after.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
    const encrypted = await after.em.fork().find(After, {}, { orderBy: { id: 'asc' } });
    expect(encrypted.map(user => [user.email, user.age, user.bornAt])).toEqual([
      ['a@example.com', 42, bornAt],
      ['b@example.com', 7, null],
      ['c@example.com', 42, null],
    ]);
    await after.schema.drop();
    await after.close(true);
  });
});

test('existing unicode values survive on mssql', async () => {
  const Before = defineEntity({
    name: 'AdoptNote',
    properties: { id: p.integer().primary(), text: p.string() },
  });
  const After = defineEntity({
    name: 'AdoptNote',
    properties: { id: p.integer().primary(), text: p.string().encrypted({ blindIndex: true }) },
  });
  const init = (entities: (typeof Before | typeof After)[], encryption = {}) =>
    MikroORM.init<IDatabaseDriver>({
      driver: PLATFORMS.mssql,
      dbName: 'mikro_orm_encryption_adoption',
      password: 'Root.Root',
      entities,
      encryption,
    });
  const text = 'Žluťoučký kůň 日本 🎉';

  const before = await init([Before]);
  await before.schema.refresh();
  before.em.create(Before, { text });
  await before.em.flush();
  await before.close(true);

  const orm = await init([After], { keys, allowPlaintext: true });
  await orm.schema.update();
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await expect(orm.em.fork().findOneOrFail(After, { text })).resolves.toMatchObject({ text });
  await expect(orm.encryption.reencrypt()).resolves.toEqual({ AdoptNote: 1 });
  await expect(orm.em.fork().findOneOrFail(After, { text })).resolves.toMatchObject({ text });
  await orm.schema.dropDatabase();
  await orm.close(true);
});
