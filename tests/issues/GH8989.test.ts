import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Session = defineEntity({
  name: 'Session',
  properties: {
    id: p.integer().primary(),
    ttlSeconds: p.integer().defaultRaw('(60 * 60)'),
    kind: p.string().defaultRaw(`('web' || '-session')`),
    prefix: p.string().defaultRaw(`('it''s' || 'x')`),
    offset: p.integer().defaultRaw('(-1 + 2)'),
    sum: p.integer().defaultRaw('((1) + (2))'),
    ratio: p.float().default(1.5),
    exp: p.float().defaultRaw('1e3'),
    negative: p.integer().default(-1),
    label: p.string().default(`it's`),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Session], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('expression defaults starting with a literal do not diff', async () => {
  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
});
