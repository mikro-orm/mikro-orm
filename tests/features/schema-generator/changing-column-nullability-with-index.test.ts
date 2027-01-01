import { type AbstractSqlDriver, defineEntity, MikroORM, p, Utils } from '@mikro-orm/sql';
import { PLATFORMS } from '../../bootstrap.js';

const createUser = (nullable: boolean) =>
  defineEntity({
    name: 'NullableUser',
    properties: {
      id: p.integer().primary(),
      email: nullable ? p.string().unique().nullable() : p.string().unique(),
      name: nullable ? p.string().index().nullable() : p.string().index(),
    },
  });

const dbName = 'mikro_orm_test_nullability_change_with_index';
const options = {
  mssql: { dbName, password: 'Root.Root' },
  oracledb: { dbName, password: 'oracle123', schemaGenerator: { managementDbName: 'system', tableSpace: 'mikro_orm' } },
};

describe.each(Utils.keys(options))('changing column nullability with an index [%s]', type => {
  test.each([true, false])('indexed columns created as nullable: %s', async nullable => {
    const User = createUser(nullable);
    const orm = await MikroORM.init<AbstractSqlDriver>({
      entities: [User],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.refresh();
    await orm.em.insert(User, { id: 1, email: 'a@example.com', name: 'a' });

    const Changed = createUser(!nullable);
    orm.discoverEntity(Changed, User);
    await orm.schema.update();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

    if (nullable) {
      await expect(orm.em.insert(Changed, { id: 2, email: null, name: 'b' })).rejects.toThrow();
    } else {
      // nulls are not unique
      await orm.em.insertMany(Changed, [
        { id: 2, email: null, name: null },
        { id: 3, email: null, name: null },
      ]);
    }

    await expect(orm.em.insert(Changed, { id: 4, email: 'a@example.com', name: 'c' })).rejects.toThrow();
    await orm.schema.dropDatabase();
    await orm.close(true);
  });
});

test('changing collation of an indexed column [mssql]', async () => {
  const createNote = (collation: string) =>
    defineEntity({
      name: 'CollatedNote',
      properties: {
        id: p.integer().primary(),
        code: p.string().collation(collation).unique(),
      },
    });
  const Note = createNote('Latin1_General_CI_AS');
  const orm = await MikroORM.init<AbstractSqlDriver>({ entities: [Note], driver: PLATFORMS.mssql, ...options.mssql });
  await orm.schema.refresh();
  await orm.em.insert(Note, { id: 1, code: 'a' });

  const Changed = createNote('Latin1_General_CS_AS');
  orm.discoverEntity(Changed, Note);
  await orm.schema.update();
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await orm.em.insert(Changed, { id: 2, code: 'A' });
  await expect(orm.em.insert(Changed, { id: 3, code: 'a' })).rejects.toThrow();
  await orm.schema.dropDatabase();
  await orm.close(true);
});
