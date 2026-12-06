import { defineEntity, p, serialize } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sql-js';

const Document = defineEntity({
  name: 'Document',
  properties: {
    id: p.integer().primary(),
    settings: p.json<{ displayName: string | null; layers: { color: string | null; opacity: number }[] }>(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Document], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('skipNull leaves managed JSON properties unchanged', async () => {
  const storedSettings = {
    displayName: null,
    layers: [{ color: null, opacity: 1 }],
  };
  orm.em.create(Document, { id: 1, settings: storedSettings });
  await orm.em.flush();
  orm.em.clear();

  const document = await orm.em.findOneOrFail(Document, 1);
  expect(serialize(document, { skipNull: true })).toEqual({ id: 1, settings: { layers: [{ opacity: 1 }] } });

  await orm.em.flush();
  orm.em.clear();

  const reloaded = await orm.em.findOneOrFail(Document, 1);
  expect(reloaded.settings).toEqual({ displayName: null, layers: [{ color: null, opacity: 1 }] });
});
