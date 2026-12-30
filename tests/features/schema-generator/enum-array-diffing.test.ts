import { type AbstractSqlDriver, defineEntity, MikroORM, p, Utils } from '@mikro-orm/sql';
import { Migrator } from '@mikro-orm/migrations';
import { rm } from 'node:fs/promises';
import { PLATFORMS, TEMP_DIR } from '../../bootstrap.js';

const createEntity = (roles: string[], status: string[]) =>
  defineEntity({
    name: 'EnumArrayUser',
    properties: {
      id: p.integer().primary(),
      roles: p.enum(roles).array(),
      jsonRoles: p.enum(roles).array().columnType('json'),
      status: p.enum(status),
    },
  });

const User = createEntity(['admin', 'editor'], ['active', 'banned']);
const UserWithNewRole = createEntity(['admin', 'editor', 'viewer'], ['active', 'banned']);
const UserWithNewStatus = createEntity(['admin', 'editor'], ['active', 'banned', 'pending']);
const UserWithStatusCase = createEntity(['admin', 'editor'], ['Active', 'banned']);

const VarcharUser = defineEntity({
  name: 'VarcharEnumUser',
  properties: {
    id: p.integer().primary(),
    status: p.enum(['active', 'banned']).columnType('varchar(50)'),
  },
});

const dbName = 'mikro_orm_test_enum_array_diff';
const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName, port: 3308 },
  mariadb: { dbName, port: 3309 },
  postgresql: { dbName },
  mssql: { dbName, password: 'Root.Root' },
  oracledb: {
    dbName,
    password: 'oracle123',
    schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' },
  },
};

describe.each(Utils.keys(options))('enum array diffing [%s]', type => {
  const path = `${TEMP_DIR}/enum-array-diffing-${type}`;
  let orm: MikroORM<AbstractSqlDriver>;

  beforeEach(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      entities: [User],
      driver: PLATFORMS[type],
      extensions: [Migrator],
      migrations: { path, snapshot: true },
      ...options[type],
    });
    await orm.schema.ensureDatabase();
  });

  afterEach(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
    await rm(path, { recursive: true, force: true });
  });

  test('only items of scalar enums are diffed', async () => {
    await orm.schema.create();
    await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');

    orm.discoverEntity(UserWithNewRole, User);
    const roleDiff = await orm.schema.getUpdateSchemaSQL();

    // postgres enforces the items via a check constraint
    if (type === 'postgresql') {
      expect(roleDiff).toContain('viewer');
    } else {
      expect(roleDiff).toBe('');
    }
  });

  test('changed items of a scalar enum are detected', async () => {
    await orm.schema.create();
    orm.discoverEntity(UserWithNewStatus, User);
    await expect(orm.schema.getUpdateSchemaSQL()).resolves.toContain('pending');
  });

  test('migrations with a snapshot do not repeat', async () => {
    const initial = await orm.migrator.create();
    expect(initial.diff.up).not.toHaveLength(0);
    await orm.migrator.up();
    await expect(orm.migrator.checkSchema()).resolves.toBe(false);
    const { diff } = await orm.migrator.create();
    expect(diff).toEqual({ up: [], down: [] });
  });
});

test.each(['sqlite', 'mysql', 'mariadb'] as const)('case change of a scalar enum item is detected [%s]', async type => {
  const orm = await MikroORM.init<AbstractSqlDriver>({
    entities: [User],
    driver: PLATFORMS[type],
    ...options[type],
    ...(type === 'sqlite' ? {} : { dbName: `${dbName}_case` }),
  });
  await orm.schema.refresh();
  orm.discoverEntity(UserWithStatusCase, User);
  await expect(orm.schema.getUpdateSchemaSQL()).resolves.toContain(`'Active'`);
  await orm.schema.dropDatabase();
  await orm.close(true);
});

test.each(['mysql', 'mariadb'] as const)('enum with a custom column type produces no diff [%s]', async type => {
  const orm = await MikroORM.init<AbstractSqlDriver>({
    entities: [VarcharUser],
    driver: PLATFORMS[type],
    ...options[type],
    dbName: `${dbName}_varchar`,
  });
  await orm.schema.refresh();
  await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
  await orm.schema.dropDatabase();
  await orm.close(true);
});
