import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Stats = defineEntity({
  name: 'Stats',
  embeddable: true,
  properties: {
    score: p.integer().nullable(),
    rank: p.integer(),
  },
});

const Player = defineEntity({
  name: 'Player',
  properties: {
    id: p.integer().primary(),
    stats: p.embedded(Stats),
  },
});

const ObjectPlayer = defineEntity({
  name: 'ObjectPlayer',
  properties: {
    id: p.integer().primary(),
    stats: p.embedded(Stats).object(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Stats, Player, ObjectPlayer],
    dbName: ':memory:',
  });
  await orm.schema.create();

  for (const entity of [Player, ObjectPlayer]) {
    for (let id = 1; id <= 5; id++) {
      orm.em.create(entity, { id, stats: { score: id * 10, rank: id } });
    }
  }

  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

test.each([
  ['inline', Player],
  ['object', ObjectPlayer],
] as const)('findByCursor paginates when ordering by a nullable %s embedded property', async (_, entity) => {
  const desc = [{ stats: { score: 'desc' as const } }, { id: 'asc' as const }];
  const page1 = await orm.em.fork().findByCursor(entity, { first: 2, orderBy: desc });
  expect(page1.items.map(item => item.id)).toEqual([5, 4]);

  const page2 = await orm.em.fork().findByCursor(entity, { first: 2, after: page1.endCursor!, orderBy: desc });
  expect(page2.items.map(item => item.id)).toEqual([3, 2]);

  const asc = [{ stats: { score: 'asc' as const } }, { id: 'asc' as const }];
  const last = await orm.em.fork().findByCursor(entity, { last: 2, orderBy: asc });
  expect(last.items.map(item => item.id)).toEqual([4, 5]);

  const previous = await orm.em.fork().findByCursor(entity, { last: 2, before: last.startCursor!, orderBy: asc });
  expect(previous.items.map(item => item.id)).toEqual([2, 3]);
});

test.each([
  ['inline', Player],
  ['object', ObjectPlayer],
] as const)('findByCursor walks a multi-key %s embedded group one row per page', async (_, entity) => {
  const orderBy = [{ stats: { score: 'desc' as const, rank: 'asc' as const } }, { id: 'asc' as const }];
  const expected = [5, 4, 3, 2, 1];

  const forward: number[] = [];
  let after: string | undefined;
  for (let i = 0; i < expected.length; i++) {
    const page = await orm.em.fork().findByCursor(entity, { first: 1, after, orderBy });
    forward.push(...page.items.map(item => item.id));
    after = page.endCursor!;
  }

  expect(forward).toEqual(expected);

  const backward: number[] = [];
  let before: string | undefined;
  for (let i = 0; i < expected.length; i++) {
    const page = await orm.em.fork().findByCursor(entity, { last: 1, before, orderBy });
    backward.push(...page.items.map(item => item.id));
    before = page.startCursor!;
  }

  expect(backward).toEqual([...expected].reverse());
});
