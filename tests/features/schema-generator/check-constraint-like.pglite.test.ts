import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

// PostgreSQL stores `like` as `~~`, `not like` as `!~~`, `ilike` as `~~*`, `not ilike` as `!~~*`,
// and `similar to` as `~` / `!~` around `similar_to_escape(...)`
const createEntity = (prefix: string) =>
  new EntitySchema({
    name: 'CheckLikeEntity',
    properties: {
      id: { type: 'number', primary: true },
      code: { type: 'string' },
    },
    checks: [
      { name: 'code_like', expression: `code like '${prefix}%'` },
      { name: 'code_not_like', expression: `code not like '%-'` },
      { name: 'code_ilike', expression: `code ilike '${prefix}%'` },
      { name: 'code_not_ilike', expression: `code not ilike 'tmp%'` },
      { name: 'code_similar', expression: `code similar to '(a|b)%'` },
      { name: 'code_not_similar', expression: `code not similar to 'z%'` },
    ],
  });

const Entity1 = createEntity('x');
const Entity2 = createEntity('y');

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Entity1], dbName: 'memory://' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('like and ilike check constraints do not produce a diff after create', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim()).toBe('');
});

test('changing a like pattern is still detected', async () => {
  orm.discoverEntity(Entity2, Entity1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim().split('\n')).toEqual([
    `alter table "check_like_entity" drop constraint "code_ilike";`,
    `alter table "check_like_entity" drop constraint "code_like";`,
    `alter table "check_like_entity" add constraint "code_ilike" check (code ilike 'y%');`,
    `alter table "check_like_entity" add constraint "code_like" check (code like 'y%');`,
  ]);
});
