import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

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
    dbName: ':memory:',
  });
  await orm.schema.create();

  await expect(orm.schema.getCreateSchemaSQL({ wrap: false })).resolves.toContain(
    '`roles` text not null, `tags` json not null',
  );
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

  await orm.close(true);
});
