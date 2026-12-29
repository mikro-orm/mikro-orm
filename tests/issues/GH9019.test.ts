import { defineEntity, MikroORM, p, Utils } from '@mikro-orm/core';
import { PLATFORMS } from '../bootstrap.js';

interface Meta {
  group: number;
  rank?: number;
  deep?: { rank?: number };
}

const Item = defineEntity({
  name: 'Item9019',
  properties: {
    id: p.integer().primary(),
    meta: p.json<Meta>(),
    optional: p.json<Meta>().nullable(),
  },
});

const options = {
  sqlite: { dbName: ':memory:' },
  postgresql: { dbName: 'mikro_orm_test_gh_9019' },
  mysql: { dbName: 'mikro_orm_test_gh_9019', port: 3308 },
};

describe.each(Utils.keys(options))('GH #9019 [%s]', type => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<any>({ entities: [Item], driver: PLATFORMS[type], ...options[type] });
    await orm.schema.refresh();

    const ranks = [5, 9, undefined, 7, undefined];
    ranks.forEach((rank, i) => {
      const meta: Meta = rank ? { group: i % 2, rank, deep: { rank } } : { group: i % 2 };
      orm.em.create(Item, { id: i + 1, meta, optional: rank ? meta : null });
    });
    await orm.em.flush();
  });

  afterAll(() => orm.close(true));

  const walk = async (orderBy: any, backwards: boolean) => {
    const ids: number[] = [];
    let cursor: string | undefined;

    // a higher bound only guards against a broken cursor looping
    for (let i = 0; i < 8; i++) {
      const page = await orm.em
        .fork()
        .findByCursor(Item, { ...(backwards ? { last: 1, before: cursor } : { first: 1, after: cursor }), orderBy });
      ids.push(...page.items.map(item => item.id));

      if (backwards ? !page.hasPrevPage : !page.hasNextPage) {
        break;
      }

      cursor = (backwards ? page.startCursor : page.endCursor)!;
    }

    return ids;
  };

  test('an entity without the key works as a cursor', async () => {
    const orderBy = { meta: { rank: 'desc nulls first' }, id: 'asc' } as const;
    const after = await orm.em.fork().findOneOrFail(Item, 5);
    const page = await orm.em.fork().findByCursor(Item, { first: 5, after, orderBy });
    expect(page.items.map(item => item.id)).toEqual([2, 4, 1]);
  });

  test.each([
    ['a key', (dir: string) => ({ meta: { rank: dir } })],
    ['a nested key', (dir: string) => ({ meta: { deep: { rank: dir } } })],
    ['a key of a nullable property', (dir: string) => ({ optional: { rank: dir } })],
    ['several keys', (dir: string) => ({ meta: { group: 'asc', rank: dir } })],
    ['several nested keys', (dir: string) => ({ meta: { deep: { rank: dir }, group: 'asc' } })],
  ])('cursor over %s of a JSON property', async (_, order) => {
    for (const dir of ['asc', 'desc']) {
      const orderBy = [order(dir), { id: 'asc' }] as any;
      const all = await orm.em.fork().find(Item, {}, { orderBy });
      const expected = all.map(item => item.id);

      expect(await walk(orderBy, false)).toEqual(expected);
      expect(await walk(orderBy, true)).toEqual(expected.reverse());
    }
  });
});
