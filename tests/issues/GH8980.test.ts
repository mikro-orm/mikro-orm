import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const R = defineEntity({
  name: 'R',
  properties: { id: p.integer().primary(), as: () => p.oneToMany(A).mappedBy('r') },
});

const A = defineEntity({
  name: 'A',
  properties: { id: p.integer().primary(), b: () => p.manyToOne(B), r: () => p.manyToOne(R) },
});

const B = defineEntity({
  name: 'B',
  properties: { id: p.integer().primary(), c: () => p.manyToOne(C) },
});

const C = defineEntity({
  name: 'C',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    items: () => p.oneToMany(D).mappedBy('c'),
  },
});

const D = defineEntity({
  name: 'D',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    c: () => p.manyToOne(C),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [R, A, B, C, D],
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const c = em.create(C, { id: 1, name: 'c' });
  em.create(D, { id: 1, name: 'd', c });
  const r = em.create(R, { id: 1 });
  em.create(A, { id: 1, b: em.create(B, { id: 1, c }), r });
  await em.flush();
});

afterAll(() => orm.close(true));

test('fields with a nested to-many relation do not reload entities with select-in strategy (GH #8980)', async () => {
  const mock = mockLogger(orm);
  const a = await orm.em.fork().findOneOrFail(A, 1, {
    strategy: 'select-in',
    fields: ['b.c.name', 'b.c.items.name', 'b.c.items.c'],
  });
  expect(a.b.c.name).toBe('c');
  expect(a.b.c.items.getItems().map(d => d.name)).toEqual(['d']);
  expect(mock.mock.calls).toHaveLength(4);
});

test('fields with a deeper nested to-many relation do not reload entities with select-in strategy (GH #8980)', async () => {
  const mock = mockLogger(orm);
  const r = await orm.em.fork().findOneOrFail(R, 1, {
    strategy: 'select-in',
    fields: ['as.b.c.name', 'as.b.c.items.name', 'as.b.c.items.c'],
  });
  expect(r.as[0].b.c.items.getItems().map(d => d.name)).toEqual(['d']);
  expect(mock.mock.calls).toHaveLength(5);
});
