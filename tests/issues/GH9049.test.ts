import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const A = defineEntity({
  name: 'A',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    parent: () => p.manyToOne(A).nullable().deleteRule('no action'),
  },
});
const B = defineEntity({ name: 'B', extends: A, properties: { b: p.string() } });
const C = defineEntity({ name: 'C', extends: B, properties: { c: p.string() } });
const C2 = defineEntity({ name: 'C2', extends: C, properties: { c2: p.string() } });
const D = defineEntity({ name: 'D', extends: A, properties: { d: p.string() } });
const E = defineEntity({ name: 'E', extends: D, properties: { e: p.string() } });

// no self-reference here, the cycle goes through a nullable relation to an entity outside of the hierarchy
const Animal = defineEntity({
  name: 'Animal',
  inheritance: 'tpt',
  properties: { id: p.integer().primary() },
});
const Dog = defineEntity({
  name: 'Dog',
  extends: Animal,
  properties: { owner: () => p.manyToOne(Owner).nullable() },
});
const Puppy = defineEntity({ name: 'Puppy', extends: Dog, properties: { age: p.integer() } });
const Owner = defineEntity({
  name: 'Owner',
  properties: { id: p.integer().primary(), dog: () => p.manyToOne(Dog).nullable() },
});

let orm: MikroORM;

const create = {
  A: (em: MikroORM['em'], id: number) => em.create(A, { id }),
  B: (em: MikroORM['em'], id: number) => em.create(B, { id, b: 'b' }),
  C: (em: MikroORM['em'], id: number) => em.create(C, { id, b: 'b', c: 'c' }),
  C2: (em: MikroORM['em'], id: number) => em.create(C2, { id, b: 'b', c: 'c', c2: 'c2' }),
  D: (em: MikroORM['em'], id: number) => em.create(D, { id, d: 'd' }),
  E: (em: MikroORM['em'], id: number) => em.create(E, { id, d: 'd', e: 'e' }),
};

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [A, B, C, C2, D, E, Animal, Dog, Puppy, Owner],
    dbName: ':memory:',
  });
});

beforeEach(() => orm.schema.refresh());
afterAll(() => orm.close(true));

const orders: (keyof typeof create)[][] = [
  ['C', 'D'],
  ['D', 'C'],
  ['C2', 'E'],
  ['E', 'C2'],
  ['C2', 'D', 'C', 'E', 'B', 'A'],
  ['E', 'C', 'A', 'D', 'C2', 'B'],
];

test.each(orders)('TPT parent tables are inserted first when creating %s, %s', async (...types) => {
  const em = orm.em.fork();
  types.forEach((type, idx) => create[type](em, idx + 1));
  await em.flush();

  const rows = await orm.em.fork().find(A, {}, { orderBy: { id: 'asc' } });
  expect(rows.map(row => row.constructor.name)).toEqual(types);
});

test.each([
  ['C', 'D'],
  ['D', 'C'],
  ['C2', 'E'],
  ['E', 'C2'],
] as const)('new %s and %s referencing each other are inserted and removed', async (first, second) => {
  for (const [child, parent] of [
    [1, 2],
    [2, 1],
  ]) {
    const em = orm.em.fork();
    const entities = [create[first](em, 1), create[second](em, 2)];
    entities[child - 1].parent = entities[parent - 1];
    await em.flush();

    const em2 = orm.em.fork();
    const rows = await em2.find(A, {}, { orderBy: { id: 'asc' } });
    expect(rows.map(row => row.constructor.name)).toEqual([first, second]);
    expect(rows[child - 1].parent).toBe(rows[parent - 1]);

    em2.remove(rows[child - 1]);
    await em2.flush();
    em2.remove(rows[parent - 1]);
    await em2.flush();
    expect(await em2.fork().count(A)).toBe(0);
  }
});

test('TPT parent tables are inserted first with a nullable cycle through another entity', async () => {
  const em = orm.em.fork();
  const puppy = em.create(Puppy, { id: 1, age: 1 });
  em.create(Owner, { id: 1, dog: puppy });
  await em.flush();

  const found = await orm.em.fork().findOneOrFail(Owner, 1, { populate: ['dog'] });
  expect(found.dog).toMatchObject({ id: 1, age: 1 });
});
