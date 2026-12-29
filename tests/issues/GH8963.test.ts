import { type Dictionary, defineEntity, p, serialize } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const B = defineEntity({
  name: 'B',
  properties: {
    id: p.integer().primary(),
    title: p.string().nullable(),
    c: () => p.oneToOne(C).mappedBy('b').nullable(),
    items: () => p.oneToMany(A).mappedBy('b'),
  },
});

const C = defineEntity({
  name: 'C',
  properties: {
    id: p.integer().primary(),
    b: () => p.oneToOne(B).owner().nullable(),
  },
});

const A = defineEntity({
  name: 'A',
  properties: {
    id: p.integer().primary(),
    b: () => p.manyToOne(B).nullable(),
    d: () => p.manyToOne(D).nullable(),
  },
});

const D = defineEntity({
  name: 'D',
  properties: {
    id: p.integer().primary(),
    items: () => p.oneToMany(A).mappedBy('d'),
  },
});

const Node = defineEntity({
  name: 'Node',
  properties: {
    id: p.integer().primary(),
    next: () => p.oneToOne(Node).owner().nullable().inversedBy('prev'),
    prev: () => p.oneToOne(Node).mappedBy('next').nullable(),
  },
});

const Animal = defineEntity({
  name: 'Animal',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    tag: () => p.oneToOne(Tag).mappedBy('animal').nullable(),
  },
});

const Dog = defineEntity({
  name: 'Dog',
  extends: Animal,
  properties: {
    breed: p.string(),
    collar: () => p.oneToOne(Collar).mappedBy('dog').nullable(),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    animal: () => p.oneToOne(Animal).owner(),
  },
});

const Collar = defineEntity({
  name: 'Collar',
  properties: {
    id: p.integer().primary(),
    dog: () => p.oneToOne(Dog).owner(),
  },
});

const Walk = defineEntity({
  name: 'Walk',
  properties: {
    id: p.integer().primary(),
    dog: () => p.manyToOne(Dog),
  },
});

const Order = defineEntity({
  name: 'Order',
  properties: {
    id: p.integer().primary(),
    invoice: () => p.oneToOne(Invoice).mappedBy('order').nullable(),
    lines: () => p.oneToMany(OrderLine).mappedBy('order'),
  },
});

const Invoice = defineEntity({
  name: 'Invoice',
  properties: {
    year: p.integer().primary(),
    number: p.integer().primary(),
    order: () => p.oneToOne(Order).owner(),
  },
});

const OrderLine = defineEntity({
  name: 'OrderLine',
  properties: {
    id: p.integer().primary(),
    order: () => p.manyToOne(Order),
  },
});

const Shipment = defineEntity({
  name: 'Shipment',
  properties: {
    id: p.integer().primary(),
    order: () => p.manyToOne(Order),
  },
});

async function init(options: Dictionary = {}) {
  const orm = await MikroORM.init({
    entities: [A, B, C, D, Node, Animal, Dog, Tag, Collar, Walk, Order, Invoice, OrderLine, Shipment],
    dbName: ':memory:',
    ...options,
  });
  await orm.schema.create();
  const em = orm.em.fork();
  const [b1, b2] = [em.create(B, { id: 1, title: 'x' }), em.create(B, { id: 2, title: 'y' })];
  em.create(C, { id: 10, b: b1 });
  const d = em.create(D, { id: 1 });
  em.create(A, { id: 1, b: b1, d });
  em.create(A, { id: 2, b: b2, d });
  em.create(A, { id: 3, d });
  const n3 = em.create(Node, { id: 3 });
  const n2 = em.create(Node, { id: 2, next: n3 });
  em.create(Node, { id: 1, next: n2 });
  const dog = em.create(Dog, { id: 1, breed: 'pug' });
  em.create(Tag, { id: 20, animal: dog });
  em.create(Collar, { id: 30, dog });
  em.create(Walk, { id: 1, dog });
  const order = em.create(Order, { id: 1 });
  em.create(Invoice, { year: 2026, number: 7, order });
  em.create(OrderLine, { id: 1, order });
  em.create(OrderLine, { id: 2, order });
  em.create(Shipment, { id: 1, order });
  await em.flush();

  return orm;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await init();
});

afterAll(() => orm.close(true));

describe.each(['select-in', 'joined', 'balanced'] as const)('GH #8963 (%s)', strategy => {
  test('inverse 1:1 of a populated to-one relation is hydrated', async () => {
    const res = await orm.em.fork().find(A, {}, { populate: ['b'], strategy, orderBy: { id: 1 } });
    expect(serialize(res, { populate: ['b'] })).toEqual([
      { id: 1, d: 1, b: { id: 1, title: 'x', c: 10 } },
      { id: 2, d: 1, b: { id: 2, title: 'y', c: null } },
      { id: 3, d: 1, b: null },
    ]);
  });

  test('inverse 1:1 of a nested relation is hydrated', async () => {
    const d = await orm.em.fork().findOneOrFail(D, 1, { populate: ['items.b'], strategy });
    expect(d.items.map(a => a.b?.c?.id ?? a.b?.c)).toEqual([10, null, undefined]);
  });

  test('partial loading selects the inverse 1:1 only when requested', async () => {
    const mock = mockLogger(orm);
    const a1 = await orm.em.fork().findOneOrFail(A, 1, { populate: ['b'], fields: ['b.title'], strategy });
    expect((a1.b as Dictionary).c).toBeUndefined();
    expect(mock.mock.calls.map(c => c[0]).join('\n')).not.toMatch('join `c`');
    const a2 = await orm.em.fork().findOneOrFail(A, 1, { populate: ['b'], fields: ['b.c'], strategy });
    expect((a2.b as Dictionary).c.id).toBe(10);
  });

  test('excluding other props keeps the inverse 1:1', async () => {
    const a = await orm.em.fork().findOneOrFail(A, 1, { populate: ['b'], exclude: ['b.title'], strategy });
    expect((a.b as Dictionary).title).toBeUndefined();
    expect(a.b!.c!.id).toBe(10);
  });

  test('own and inherited inverse 1:1 of a TPT child', async () => {
    const walk = await orm.em.fork().findOneOrFail(Walk, 1, { populate: ['dog'], strategy });
    expect(walk.dog.collar?.id).toBe(30);
    expect(walk.dog.tag?.id).toBe(20);
  });

  test('composite PK of the inverse 1:1 is kept when merging to-many rows', async () => {
    const shipment = await orm.em.fork().findOneOrFail(Shipment, 1, { populate: ['order.lines'], strategy });
    expect(shipment.order.lines).toHaveLength(2);
    expect(shipment.order.invoice).toMatchObject({ year: 2026, number: 7 });
    const order = await orm.em.fork().findOneOrFail(Order, 1, { populate: ['lines'], strategy });
    expect(order.lines).toHaveLength(2);
    expect(order.invoice).toMatchObject({ year: 2026, number: 7 });
  });

  test('self-referencing 1:1', async () => {
    const n1 = await orm.em.fork().findOneOrFail(Node, 1, { populate: ['next.next'], strategy });
    expect(n1.prev).toBeNull();
    expect(n1.next!.prev).toBe(n1);
    expect(n1.next!.next!.prev).toBe(n1.next);
    const n3 = await orm.em.fork().findOneOrFail(Node, 3, { populate: ['prev'], strategy });
    expect(n3.prev!.prev!.id).toBe(1);
    expect(n3.prev!.next).toBe(n3);
  });
});

test('the owner is not joined again when it is the populating side', async () => {
  const mock = mockLogger(orm);
  const c = await orm.em.fork().findOneOrFail(C, 10, { populate: ['b'], strategy: 'joined' });
  expect(c.b!.c).toBe(c);
  expect(mock.mock.calls).toHaveLength(1);
  expect(mock.mock.calls[0][0]).not.toMatch('join `c`');
});

test('autoJoinOneToOneOwner: false', async () => {
  const orm = await init({ autoJoinOneToOneOwner: false });
  const mock = mockLogger(orm);
  const a = await orm.em.fork().findOneOrFail(A, 1, { populate: ['b'], strategy: 'joined' });
  expect(a.b!.c).toBeUndefined();
  expect(mock.mock.calls[0][0]).not.toMatch('join `c`');
  await orm.close(true);
});
