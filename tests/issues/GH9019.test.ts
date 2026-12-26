import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    meta: p.json<{ rank?: number | null; group: number; nested?: { group?: number; score?: number } }>(),
    nullableMeta: p.json<{ rank?: number; group: number }>().nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Item], dbName: ':memory:' });
  await orm.schema.create();

  const em = orm.em.fork();
  em.create(Item, {
    id: 1,
    meta: { rank: 5, group: 1, nested: { group: 1, score: 10 } },
    nullableMeta: { rank: 5, group: 1 },
  });
  em.create(Item, {
    id: 2,
    meta: { rank: 9, group: 1, nested: { group: 1, score: 20 } },
    nullableMeta: { rank: 9, group: 1 },
  });
  em.create(Item, {
    id: 3,
    meta: { group: 2, nested: { group: 2 } },
    nullableMeta: null,
  });
  await em.flush();
});

afterAll(() => orm.close(true));

async function paginate(orderBy: any, backwards = false) {
  const ids: number[] = [];
  let cursor: string | undefined;

  for (let i = 0; i < 6; i++) {
    const page: any = await orm.em
      .fork()
      .findByCursor(Item, backwards ? { last: 1, before: cursor, orderBy } : { first: 1, after: cursor, orderBy });
    expect(page.totalCount).toBe(3);
    ids.push(...page.items.map((item: any) => item.id));
    cursor = backwards ? page.startCursor : page.endCursor;

    if (backwards ? !page.hasPrevPage : !page.hasNextPage) {
      break;
    }
  }

  return ids;
}

test('cursor over a missing key in a JSON property', async () => {
  const orderBy = [{ meta: { rank: 'desc' as const } }, { id: 'asc' as const }];
  await expect(paginate(orderBy)).resolves.toEqual([2, 1, 3]);
  await expect(paginate(orderBy, true)).resolves.toEqual([3, 1, 2]);
});

test('cursor over multiple keys in a JSON property', async () => {
  const orderBy = [{ meta: { group: 'asc' as const, rank: 'desc' as const } }, { id: 'asc' as const }];
  await expect(paginate(orderBy)).resolves.toEqual([2, 1, 3]);
  await expect(paginate(orderBy, true)).resolves.toEqual([3, 1, 2]);
});

test('cursor over nested keys in a JSON property', async () => {
  const singleOrderBy = [{ meta: { nested: { score: 'desc' as const } } }, { id: 'asc' as const }];
  await expect(paginate(singleOrderBy)).resolves.toEqual([2, 1, 3]);
  await expect(paginate(singleOrderBy, true)).resolves.toEqual([3, 1, 2]);

  const multiOrderBy = [
    { meta: { nested: { group: 'asc' as const, score: 'desc' as const } } },
    { id: 'asc' as const },
  ];
  await expect(paginate(multiOrderBy)).resolves.toEqual([2, 1, 3]);
  await expect(paginate(multiOrderBy, true)).resolves.toEqual([3, 1, 2]);
});

test('cursor over keys in a nullable JSON property', async () => {
  const singleOrderBy = [{ nullableMeta: { rank: 'desc' as const } }, { id: 'asc' as const }];
  await expect(paginate(singleOrderBy)).resolves.toEqual([2, 1, 3]);
  await expect(paginate(singleOrderBy, true)).resolves.toEqual([3, 1, 2]);

  // ASC puts null first on SQLite, so row 3 (nullableMeta: null) comes first
  const multiOrderBy = [{ nullableMeta: { group: 'asc' as const, rank: 'desc' as const } }, { id: 'asc' as const }];
  await expect(paginate(multiOrderBy)).resolves.toEqual([3, 2, 1]);
  await expect(paginate(multiOrderBy, true)).resolves.toEqual([1, 2, 3]);
});
