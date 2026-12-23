import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Point = defineEntity({
  name: 'Point',
  embeddable: true,
  properties: {
    at: p.string(),
    keys: p.string(),
    values: p.string(),
    map: p.string(),
    find: p.string(),
    sort: p.string(),
    includes: p.string(),
    length: p.string(),
  },
});

const Track = defineEntity({
  name: 'Track',
  properties: {
    id: p.integer().primary(),
    points: p.embedded(Point).array(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Point, Track],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('array embeddable with properties named like array members can be persisted', async () => {
  const point = {
    at: '10:00',
    keys: 'keys',
    values: 'values',
    map: 'map',
    find: 'find',
    sort: 'sort',
    includes: 'includes',
    length: '5 km',
  };
  orm.em.create(Track, { id: 1, points: [point] });
  await orm.em.flush();
  orm.em.clear();

  const track = await orm.em.findOneOrFail(Track, 1);
  expect(track.points).toEqual([point]);

  track.points[0].at = '11:00';
  await orm.em.flush();
  orm.em.clear();

  const updated = await orm.em.findOneOrFail(Track, 1);
  expect(updated.points).toEqual([{ ...point, at: '11:00' }]);
});
