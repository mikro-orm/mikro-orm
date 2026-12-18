import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

// PostgreSQL stores string literals inside default expressions with an explicit cast,
// so `upper('x')` is introspected as `upper('x'::text)`
const createEntity = (code: string) =>
  new EntitySchema({
    name: 'DefaultExpressionEntity',
    properties: {
      id: { type: 'number', primary: true },
      code: { type: 'string', columnType: 'text', defaultRaw: code },
      year: { type: 'string', columnType: 'varchar(4)', defaultRaw: `to_char(now(), 'YYYY')` },
    },
  });

const Entity1 = createEntity(`upper('x')`);
const Entity2 = createEntity(`upper('y')`);

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Entity1], dbName: 'memory://' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('default expressions with string literals do not produce a diff after create', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim()).toBe('');
});

test('changing a string literal inside a default expression is still detected', async () => {
  orm.discoverEntity(Entity2, Entity1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim()).toBe(`alter table "default_expression_entity" alter column "code" set default upper('y');`);
});
