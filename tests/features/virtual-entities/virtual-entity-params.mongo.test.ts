import { defineEntity, ObjectId, p, type EntityManager, type ExpressionOptions, MikroORM } from '@mikro-orm/mongodb';

const User = defineEntity({
  name: 'User',
  properties: {
    _id: p.type(ObjectId).primary(),
    name: p.string(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    _id: p.type(ObjectId).primary(),
    genre: p.string(),
    user: () => p.manyToOne(User),
  },
});

// `genre` is matched before `$group`, so it is not part of the result
const Publisher = defineEntity({
  name: 'Publisher',
  expression: (em: EntityManager, where, { params, limit }: ExpressionOptions<{ genre: string }>, stream) => {
    const pipeline = [
      { $match: params ? { genre: params.genre } : {} },
      { $group: { _id: '$user' } },
      { $lookup: { from: 'user', localField: '_id', foreignField: '_id', as: 'publisher' } },
      { $unwind: '$publisher' },
      { $replaceRoot: { newRoot: '$publisher' } },
      { $match: where },
      { $sort: { name: 1 } },
      ...(limit ? [{ $limit: limit }] : []),
    ];

    return stream ? em.streamAggregate(Book, pipeline) : em.aggregate(Book, pipeline);
  },
  properties: {
    name: p.string(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [User, Book, Publisher],
    dbName: 'mikro_orm_virtual_entity_params',
  });
  await orm.schema.clear();
  const [u1, u2] = ['u1', 'u2'].map(name => orm.em.create(User, { name }));
  orm.em.create(Book, { genre: 'fiction', user: u1 });
  orm.em.create(Book, { genre: 'fiction', user: u1 });
  orm.em.create(Book, { genre: 'fiction', user: u2 });
  orm.em.create(Book, { genre: 'non-fiction', user: u2 });
  await orm.em.flush();
});

beforeEach(() => orm.em.clear());

afterAll(async () => {
  await orm.schema.drop();
  await orm.close(true);
});

test('params are passed to the aggregation', async () => {
  const names = (rows: { name: string }[]) => rows.map(r => r.name);
  const params = { genre: 'non-fiction' };

  expect(names(await orm.em.find(Publisher, {}, { params }))).toEqual(['u2']);
  expect(names(await orm.em.find(Publisher, {}, { params: { genre: 'fiction' } }))).toEqual(['u1', 'u2']);
  expect(names(await orm.em.find(Publisher, { name: 'u1' }, { params }))).toEqual([]);
  expect(names(await orm.em.find(Publisher, {}))).toEqual(['u1', 'u2']);
  expect((await orm.em.findOne(Publisher, {}, { params }))?.name).toBe('u2');
  expect(names(await orm.em.getRepository(Publisher).findAll({ params }))).toEqual(['u2']);

  const streamed = [];

  for await (const row of orm.em.stream(Publisher, { params })) {
    streamed.push(row);
  }

  expect(names(streamed)).toEqual(['u2']);

  // @ts-expect-error wrong type of the param
  expect(await orm.em.find(Publisher, {}, { params: { genre: 1 } })).toEqual([]);
});

test('params are part of the result cache key', async () => {
  const find = (genre: string) => orm.em.fork().find(Publisher, {}, { params: { genre }, cache: 5000 });

  for (let i = 0; i < 2; i++) {
    expect(await find('fiction')).toHaveLength(2);
    expect(await find('non-fiction')).toHaveLength(1);
  }
});
