import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Code = defineEntity({
  name: 'Code',
  embeddable: true,
  properties: {
    code: p.string(),
  },
});

const Config = defineEntity({
  name: 'Config',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    codes: () => p.embedded(Code).array().nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ dbName: ':memory:', entities: [Config, Code] });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

async function createWithPlainCodes() {
  const em = orm.em.fork();
  const config = em.create(Config, { name: 'a', codes: [{ code: 'X' }] });
  await em.flush();

  // assign plain objects (e.g. from a DTO) instead of embeddable instances
  config.codes = [{ code: 'Y' }] as any;
  await em.flush();

  return { em, config };
}

test('partial loading an embedded array holding plain objects (GH #8898)', async () => {
  const { em, config } = await createWithPlainCodes();
  const loaded = await em.findOneOrFail(Config, config.id, { fields: ['name', 'codes'] });
  expect(loaded.codes).toEqual([{ code: 'Y' }]);
});

test('populating an embedded array holding plain objects (GH #8898)', async () => {
  const { em, config } = await createWithPlainCodes();
  const loaded = await em.findOneOrFail(Config, config.id, { populate: ['codes'] });
  expect(loaded.codes).toEqual([{ code: 'Y' }]);
});

test('partial loading a nested path of an embedded array holding plain objects (GH #8898)', async () => {
  const { em, config } = await createWithPlainCodes();
  const loaded = await em.findOneOrFail(Config, config.id, { fields: ['name', 'codes.code'] });
  expect(loaded.codes).toEqual([{ code: 'Y' }]);
});
