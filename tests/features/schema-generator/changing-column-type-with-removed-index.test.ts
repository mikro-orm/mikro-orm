import { type AbstractSqlDriver, defineEntity, MikroORM, p, Utils } from '@mikro-orm/sql';
import { PLATFORMS } from '../../bootstrap.js';

const User = defineEntity({
  name: 'PlainUser',
  properties: {
    id: p.integer().primary(),
    email: p.string().unique(),
  },
});

const createUserWithHash = (text: boolean) =>
  defineEntity({
    name: 'PlainUser',
    properties: {
      id: p.integer().primary(),
      email: text ? p.text() : p.string().length(500),
      hash: p.string().length(64).unique().nullable(),
    },
  });

const createIndexedUser = (length: number, properties: ('email' | 'id')[], name = 'indexed_user_email_idx') =>
  defineEntity({
    name: 'IndexedUser',
    properties: {
      id: p.integer().primary(),
      email: p.string().length(length),
    },
    indexes: [{ name, properties }],
  });

const IndexedUser = createIndexedUser(100, ['email']);

const createCompositeUser = (length: number) =>
  defineEntity({
    name: 'CompositeUser',
    properties: {
      id: p.integer().primary(),
      email: p.string().length(length),
      name: p.string().length(length),
    },
    indexes: [{ name: 'composite_user_email_name_idx', properties: ['email', 'name'] }],
  });

const CompositeUser = createCompositeUser(100);

const dbName = 'mikro_orm_test_type_change_removed_index';
// oracle can't alter a `varchar2` column to a `clob`
const options = {
  mssql: { dbName, password: 'Root.Root', text: true },
  oracledb: {
    dbName,
    text: false,
    password: 'oracle123',
    schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' },
  },
};

describe.each(Utils.keys(options))('changing column type with removed index [%s]', type => {
  const { text, ...config } = options[type];
  let orm: MikroORM<AbstractSqlDriver>;

  beforeEach(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      entities: [User, IndexedUser, CompositeUser],
      driver: PLATFORMS[type],
      ...config,
    });
    await orm.schema.refresh();
  });

  afterEach(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  test('index removed together with the type change is dropped once and not recreated', async () => {
    orm.discoverEntity(createUserWithHash(text), User);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff.match(/drop index/g)).toHaveLength(1);
    expect(diff).not.toMatch(/create unique index .plain_user_email_unique./);

    await orm.schema.execute(diff);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });

  test('index changed together with the type change is dropped and created once', async () => {
    orm.discoverEntity(createIndexedUser(500, ['email', 'id']), IndexedUser);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff.match(/drop index .indexed_user_email_idx./g)).toHaveLength(1);
    expect(diff.match(/create index .indexed_user_email_idx./g)).toHaveLength(1);

    await orm.schema.execute(diff);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });

  test('kept index over several columns with a changed type is dropped and created once', async () => {
    orm.discoverEntity(createCompositeUser(500), CompositeUser);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff.match(/drop index .composite_user_email_name_idx./g)).toHaveLength(1);
    expect(diff.match(/create index .composite_user_email_name_idx./g)).toHaveLength(1);

    await orm.schema.execute(diff);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });

  test('index renamed together with the type change is dropped and created once', async () => {
    orm.discoverEntity(createIndexedUser(500, ['email'], 'indexed_user_renamed_idx'), IndexedUser);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff.match(/drop index .indexed_user_email_idx./g)).toHaveLength(1);
    expect(diff).not.toMatch(/create index .indexed_user_email_idx./);
    expect(diff.match(/create index .indexed_user_renamed_idx./g)).toHaveLength(1);

    await orm.schema.execute(diff);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  });
});
