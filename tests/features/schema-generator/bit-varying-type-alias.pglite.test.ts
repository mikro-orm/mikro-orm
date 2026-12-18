import { EntitySchema, MikroORM } from '@mikro-orm/pglite';

// PostgreSQL introspects `bit varying` columns as `varbit`
const createEntity = (length: number) =>
  new EntitySchema({
    name: 'BitVaryingEntity',
    properties: {
      id: { type: 'number', primary: true },
      flags: { type: 'string', columnType: `bit varying(${length})`, nullable: true },
      mask: { type: 'string', columnType: 'bit varying', nullable: true },
    },
  });

const Entity1 = createEntity(8);
const Entity2 = createEntity(16);

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Entity1], dbName: 'memory://' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('bit varying columns do not produce a diff after create', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim()).toBe('');
});

test('changing the bit varying length is still detected', async () => {
  orm.discoverEntity(Entity2, Entity1);
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff.trim()).toBe(
    `alter table "bit_varying_entity" alter column "flags" type bit varying(16) using ("flags"::bit varying(16));`,
  );
});
