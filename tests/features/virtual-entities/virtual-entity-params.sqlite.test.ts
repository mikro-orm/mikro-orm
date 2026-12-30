import {
  defineEntity,
  EntitySchema,
  ExpressionParams,
  p,
  wrap,
  type ExpressionOptions,
  type InferEntity,
  type InferExpressionParams,
} from '@mikro-orm/core';
import { Entity, ManyToOne, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM, raw, type EntityManager } from '@mikro-orm/sqlite';
import { inspect } from 'node:util';
import { assert, type IsExact } from 'conditional-type-checks';

const Publisher = defineEntity({
  name: 'Publisher',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    genre: p.string(),
    price: p.integer(),
    publisher: () => p.manyToOne(Publisher),
  },
});

interface StatsParams {
  genre: string;
  minPrice?: number;
}

function statsQuery(em: EntityManager, params?: StatsParams) {
  const qb = em
    .createQueryBuilder(Book, 'b')
    .select(['b.publisher', raw('count(*) as total')])
    .groupBy('b.publisher');

  if (params) {
    qb.where({ genre: params.genre, price: { $gte: params.minPrice ?? 0 } });
  }

  return qb;
}

const Stats = defineEntity({
  name: 'Stats',
  expression: (em: EntityManager, where, { params }: ExpressionOptions<StatsParams>) => statsQuery(em, params),
  properties: {
    publisher: () => p.manyToOne(Publisher),
    total: p.integer(),
  },
});

@Entity({
  expression: (em: EntityManager, where, { params }: ExpressionOptions<StatsParams>) => statsQuery(em, params),
})
class DecoratedStats {
  [ExpressionParams]?: StatsParams;

  @ManyToOne({ entity: () => Publisher })
  publisher!: InferEntity<typeof Publisher>;

  @Property({ type: 'integer' })
  total!: number;
}

interface ISchemaStats {
  [ExpressionParams]?: StatsParams;
  publisher: InferEntity<typeof Publisher>;
  total: number;
}

const SchemaStats = new EntitySchema<ISchemaStats>({
  name: 'SchemaStats',
  expression: (em: EntityManager, where, options) => statsQuery(em, options.params),
  properties: {
    publisher: { kind: 'm:1', entity: () => Publisher },
    total: { type: 'integer' },
  },
});

const NoParams = defineEntity({
  name: 'NoParams',
  expression: (em: EntityManager, where, options) => {
    assert<IsExact<typeof options.params, undefined>>(true);
    return statsQuery(em);
  },
  properties: {
    total: p.integer(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Publisher, Book, Stats, DecoratedStats, SchemaStats, NoParams],
    dbName: ':memory:',
  });
  await orm.schema.create();
  await orm.em.insertMany(Publisher, [
    { id: 1, name: 'p1' },
    { id: 2, name: 'p2' },
  ]);
  await orm.em.insertMany(Book, [
    { id: 1, genre: 'fiction', price: 10, publisher: 1 },
    { id: 2, genre: 'fiction', price: 20, publisher: 1 },
    { id: 3, genre: 'fiction', price: 10, publisher: 2 },
    { id: 4, genre: 'science', price: 30, publisher: 2 },
  ]);
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

describe.each([
  ['defineEntity', Stats],
  ['decorators', DecoratedStats as unknown as typeof Stats],
  ['EntitySchema', SchemaStats as unknown as typeof Stats],
])('virtual entity params (%s)', (_, entity) => {
  const params = { genre: 'fiction' };
  const totals = (rows: { publisher: { id: number }; total: number }[]) => rows.map(r => [r.publisher.id, r.total]);

  test('all find methods pass the params to the callback', async () => {
    const orderBy = { publisher: 'asc' } as const;
    const expected = [
      [1, 2],
      [2, 1],
    ];

    expect(totals(await orm.em.find(entity, {}, { params, orderBy }))).toEqual(expected);
    expect(totals(await orm.em.findAll(entity, { params, orderBy }))).toEqual(expected);
    expect(await orm.em.count(entity, {}, { params: { genre: 'science' } })).toBe(1);

    const [rows, count] = await orm.em.findAndCount(entity, {}, { params, orderBy, limit: 1 });
    expect(totals(rows)).toEqual([[1, 2]]);
    expect(count).toBe(2);

    const one = await orm.em.findOne(entity, {}, { params: { genre: 'science' } });
    expect(totals([one!])).toEqual([[2, 1]]);
    await expect(orm.em.findOneOrFail(entity, {}, { params: { genre: 'none' } })).rejects.toThrow('not found');

    const streamed = [];

    for await (const row of orm.em.stream(entity, { params, orderBy })) {
      streamed.push(row);
    }

    expect(totals(streamed)).toEqual(expected);

    const cursor = await orm.em.findByCursor(entity, { params, orderBy: { total: 'desc' }, first: 1 });
    expect(totals(cursor.items)).toEqual([[1, 2]]);
    expect(cursor.totalCount).toBe(2);
  });

  test('repository methods pass the params to the callback', async () => {
    const repo = orm.em.getRepository(entity);
    const science = { params: { genre: 'science' } };

    expect(totals(await repo.find({}, science))).toEqual([[2, 1]]);
    expect(totals(await repo.findAll(science))).toEqual([[2, 1]]);
    expect(totals([(await repo.findOne({}, science))!])).toEqual([[2, 1]]);
    expect(totals((await repo.findAndCount({}, science))[0])).toEqual([[2, 1]]);
    expect(await repo.count({}, science)).toBe(1);

    for await (const row of repo.stream(science)) {
      expect(totals([row])).toEqual([[2, 1]]);
    }
  });

  test('params are separate from the where condition', async () => {
    const res = await orm.em.find(entity, { total: { $gt: 1 } }, { params });
    expect(totals(res)).toEqual([[1, 2]]);
    // @ts-expect-error params are not part of the filter query
    await expect(orm.em.find(entity, { genre: 'fiction' })).rejects.toThrow(/not existing property .*genre/);
  });

  test('params are part of the result cache key', async () => {
    const find = (params: StatsParams) => orm.em.fork().find(entity, {}, { params, cache: 5000 });
    const count = (params: StatsParams) => orm.em.fork().count(entity, {}, { params, cache: 5000 });

    for (let i = 0; i < 2; i++) {
      expect(totals(await find({ genre: 'fiction' }))).toHaveLength(2);
      expect(totals(await find({ genre: 'science' }))).toHaveLength(1);
      expect(totals(await find({ genre: 'fiction', minPrice: 15 }))).toEqual([[1, 1]]);
      expect(await count({ genre: 'fiction' })).toBe(2);
      expect(await count({ genre: 'science' })).toBe(1);
    }
  });

  test('relations are populated regardless of the params', async () => {
    const res = await orm.em.find(entity, {}, { params, populate: ['publisher'], orderBy: { publisher: 'asc' } });
    expect(res.map(r => r.publisher.name)).toEqual(['p1', 'p2']);
    expect(wrap(res[0]).toObject()).toEqual({ publisher: { id: 1, name: 'p1' }, total: 2 });
  });

  test('`findOne` requires a condition or params', async () => {
    await expect(orm.em.findOne(entity, {})).rejects.toThrow(/empty 'where' parameter/);
    await expect(orm.em.findOne(Book, {}, { params } as object)).rejects.toThrow(/empty 'where' parameter/);
  });

  test('params are undefined in the callback when not provided', async () => {
    expect(await orm.em.count(entity)).toBe(2);
    expect(totals(await orm.em.find(entity, { publisher: 2 }))).toEqual([[2, 2]]);
  });
});

test('the symbol does not leak to the inspected entity', async () => {
  const entity = await orm.em.findOneOrFail(DecoratedStats, {}, { params: { genre: 'science' } });
  Object.assign(entity, { [ExpressionParams]: undefined });
  expect(inspect(entity)).not.toContain('ExpressionParams');
});

test('type safety', () => {
  assert<IsExact<InferExpressionParams<InferEntity<typeof Stats>>, StatsParams>>(true);
  assert<IsExact<InferExpressionParams<DecoratedStats>, StatsParams>>(true);
  assert<IsExact<InferExpressionParams<InferEntity<typeof Book>>, never>>(true);

  // only the types matter here
  const check = async (em: EntityManager) => {
    class StatsClass extends Stats.class {}
    await em.find(StatsClass, {}, { params: { genre: 'fiction' } });

    // @ts-expect-error `genre` is required
    await em.find(Stats, {}, { params: {} });
    // @ts-expect-error `genre` is required
    await em.find(DecoratedStats, {}, { params: { minPrice: 1 } });
    // @ts-expect-error wrong type
    await em.find(SchemaStats, {}, { params: { genre: 1 } });
    // @ts-expect-error unknown param
    await em.findOne(Stats, {}, { params: { genre: 'fiction', foo: 1 } });
    // @ts-expect-error wrong type
    await em.count(DecoratedStats, {}, { params: { genre: 1 } });
    // @ts-expect-error wrong type
    em.stream(Stats, { params: { genre: 1 } });
    // @ts-expect-error wrong type
    await em.getRepository(Stats).findAndCount({}, { params: { genre: 1 } });
    // @ts-expect-error no params declared on the virtual entity
    await em.find(NoParams, {}, { params: { genre: 'fiction' } });
    // @ts-expect-error no params declared on the virtual entity
    await em.count(NoParams, {}, { params: { genre: 'fiction' } });
    // @ts-expect-error not a virtual entity
    await em.find(Book, {}, { params: { genre: 'fiction' } });
    // @ts-expect-error not a virtual entity
    em.stream(Book, { params: { genre: 'fiction' } });
  };
  expect(check).toBeInstanceOf(Function);
});
