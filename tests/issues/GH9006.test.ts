import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Stats = defineEntity({
  name: 'Stats',
  embeddable: true,
  properties: { score: p.integer().nullable(), rank: p.integer().nullable() },
});

const Player = defineEntity({
  name: 'Player',
  properties: {
    id: p.integer().primary(),
    stats: p.embedded(Stats),
    json: p.embedded(Stats).object(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Stats, Player], dbName: ':memory:' });
  await orm.schema.create();

  for (let id = 1; id <= 5; id++) {
    const stats = { score: id === 1 ? null : id * 10, rank: id % 2 };
    orm.em.create(Player, { id, stats, json: stats });
  }

  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

async function paginate(orderBy: any, forward: boolean) {
  const ids: number[] = [];
  let cursor: string | null = null;

  for (let i = 0; i < 3; i++) {
    const page: any = await orm.em
      .fork()
      .findByCursor(
        Player,
        forward ? { first: 2, after: cursor ?? undefined, orderBy } : { last: 2, before: cursor ?? undefined, orderBy },
      );
    ids.push(...(forward ? page.items : [...page.items].reverse()).map((i: any) => i.id));
    cursor = forward ? page.endCursor : page.startCursor;
  }

  return ids;
}

test.each(['stats', 'json'])('cursor over a nullable property of an embeddable (%s)', async prop => {
  await expect(paginate([{ [prop]: { score: 'desc' } }, { id: 'asc' }], true)).resolves.toEqual([5, 4, 3, 2, 1]);
  await expect(paginate([{ [prop]: { score: 'asc' } }, { id: 'asc' }], false)).resolves.toEqual([5, 4, 3, 2, 1]);
});

test.each(['stats', 'json'])('cursor over multiple properties of an embeddable (%s)', async prop => {
  const orderBy = [{ [prop]: { rank: 'desc', score: 'desc' } }, { id: 'asc' }];
  await expect(paginate(orderBy, true)).resolves.toEqual([5, 3, 1, 4, 2]);
});
