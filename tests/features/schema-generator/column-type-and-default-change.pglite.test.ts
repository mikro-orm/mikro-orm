import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

// postgres can't cast a stored default like `'a'::character varying` to integer, so it has to go before `alter column type`
const Entity1 = new EntitySchema({
  name: 'TypeAndDefaultEntity',
  properties: {
    id: { type: 'number', primary: true },
    value: { type: 'string', default: 'a' },
  },
});

const Entity2 = new EntitySchema({
  name: 'TypeAndDefaultEntity',
  properties: {
    id: { type: 'number', primary: true },
    value: { type: 'integer', default: 1 },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Entity1], dbName: 'memory://' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('changing the column type and its default together', async () => {
  orm.discoverEntity(Entity2, Entity1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim().split('\n')).toEqual([
    `alter table "type_and_default_entity" alter column "value" drop default;`,
    `alter table "type_and_default_entity" alter column "value" type int using ("value"::int);`,
    `alter table "type_and_default_entity" alter column "value" set default 1;`,
  ]);

  await orm.schema.execute(diff);
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
