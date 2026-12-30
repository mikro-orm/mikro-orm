import { defineEntity, MikroORM, p } from '@mikro-orm/mysql';

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    roles: p.enum(['admin', 'editor']).array(),
    tags: p.enum(['a', 'b']).array().columnType('json'),
  },
});

test('enum array columns do not produce a diff', async () => {
  const orm = await MikroORM.init({
    entities: [User],
    dbName: 'mikro_orm_test_enum_array',
    port: 3308,
  });
  await orm.schema.refresh();

  const diff = await orm.schema.getUpdateSchemaMigrationSQL({ wrap: false });
  expect(diff).toEqual({ up: '', down: '' });

  await orm.close(true);
});
