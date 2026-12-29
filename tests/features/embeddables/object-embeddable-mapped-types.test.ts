import { defineEntity, EntitySchema, MikroORM, p, t } from '@mikro-orm/pglite';

const Unit = defineEntity({
  name: 'Unit',
  properties: {
    id: p.integer().primary(),
  },
});

const Limits = defineEntity({
  name: 'Limits',
  embeddable: true,
  properties: {
    max: p.integer(),
  },
});

const Stats = defineEntity({
  name: 'Stats',
  embeddable: true,
  properties: {
    count: p.integer(),
    ratio: p.double(),
    total: p.bigint(),
    price: p.decimal('number'),
    active: p.boolean(),
    label: p.string(),
    limits: () => p.embedded(Limits),
    unit: () => p.manyToOne(Unit),
  },
});

const Product = defineEntity({
  name: 'Product',
  properties: {
    id: p.integer().primary(),
    stats: () => p.embedded(Stats).object(),
  },
});

interface IDimensions {
  width: number;
  visible: boolean;
}

interface IBox {
  id: number;
  dimensions: IDimensions;
}

const Dimensions = new EntitySchema<IDimensions>({
  name: 'Dimensions',
  embeddable: true,
  properties: {
    width: { type: t.integer },
    visible: { type: t.boolean },
  },
});

const Box = new EntitySchema<IBox>({
  name: 'Box',
  properties: {
    id: { type: t.integer, primary: true },
    dimensions: { kind: 'embedded', entity: () => Dimensions, object: true },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Product, Stats, Limits, Unit, Box, Dimensions],
    dbName: 'memory://',
  });
  await orm.schema.refresh();

  for (const [idx, n] of [1, 2, 10].entries()) {
    orm.em.create(Product, {
      id: idx + 1,
      stats: {
        count: n,
        ratio: n + 0.5,
        total: BigInt(n),
        price: n,
        active: n === 2,
        label: `label ${n}`,
        limits: { max: n },
        unit: orm.em.create(Unit, { id: n }),
      },
    });
    orm.em.create(Box, { id: idx + 1, dimensions: { width: n, visible: n === 2 } });
  }

  await orm.em.flush();
});

beforeEach(() => orm.em.clear());
afterAll(() => orm.close(true));

test.each([
  ['integer', { count: { $gt: 2 } }, [3]],
  ['integer equality', { count: 10 }, [3]],
  ['double', { ratio: { $lt: 10 } }, [1, 2]],
  ['bigint', { total: { $gt: 2n } }, [3]],
  ['decimal in number mode', { price: { $gt: 2 } }, [3]],
  ['boolean', { active: true }, [2]],
  ['string', { label: 'label 2' }, [2]],
  ['nested embeddable', { limits: { max: { $gt: 2 } } }, [3]],
  ['relation', { unit: 10 }, [3]],
])('querying object embeddable by %s defined via mapped type', async (_, stats, expected) => {
  const res = await orm.em.find(Product, { stats }, { orderBy: { id: 1 } });
  expect(res.map(r => r.id)).toEqual(expected);
});

test('ordering by a numeric property of object embeddable', async () => {
  const res = await orm.em.find(Product, {}, { orderBy: { stats: { count: 'desc' } } });
  expect(res.map(r => r.stats.count)).toEqual([10, 2, 1]);
});

test('mapped type classes in EntitySchema', async () => {
  const r1 = await orm.em.find(Box, { dimensions: { width: { $gt: 2 } } });
  expect(r1.map(r => r.id)).toEqual([3]);
  const r2 = await orm.em.find(Box, { dimensions: { visible: true } });
  expect(r2.map(r => r.id)).toEqual([2]);
});
