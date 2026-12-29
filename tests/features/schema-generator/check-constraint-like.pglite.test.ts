import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

const createEntity = (expression: string) =>
  new EntitySchema({
    name: 'CheckLikeEntity',
    properties: {
      id: { type: 'number', primary: true },
      code: { type: 'string' },
    },
    checks: [{ name: 'code_check', expression }],
  });

// PostgreSQL prints the pattern operators back as `~~`, `!~~`, `~~*`, `!~~*` and `~ similar_to_escape(...)`
test.each([
  [`code like 'x%'`, `code like 'y%'`],
  [`code like 'x%'`, `code not like 'x%'`],
  [`code like 'x%'`, `code ilike 'x%'`],
  [`code ilike 'x%'`, `code like 'x%'`],
  [`code not like 'x%'`, `code not ilike 'x%'`],
  [`code NOT ILIKE 'x%'`, `code ilike 'x%'`],
  [`code similar to '(a|b)%'`, `code ~ '(a|b)%'`],
  [`code not similar to 'x%'`, `code similar to 'x%'`],
  [`code ~ 'x%'`, `code similar to 'x%'`],
])('check constraint is only diffed when its pattern operator changes: %s -> %s', async (from, to) => {
  const entity = createEntity(from);
  const orm = await MikroORM.init({ entities: [entity], dbName: 'memory://' });

  try {
    await orm.schema.create();
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

    orm.discoverEntity(createEntity(to), entity);
    const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
    expect(diff.trim().split('\n')).toEqual([
      `alter table "check_like_entity" drop constraint "code_check";`,
      `alter table "check_like_entity" add constraint "code_check" check (${to});`,
    ]);
  } finally {
    await orm.close(true);
  }
});
