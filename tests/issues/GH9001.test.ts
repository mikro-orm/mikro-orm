import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const Point = defineEntity({
  name: 'Point',
  embeddable: true,
  properties: { at: p.string(), length: p.integer() },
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
  orm = await MikroORM.init({ entities: [Point, Track], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('array embeddable with properties named like array members', async () => {
  orm.em.create(Track, { id: 1, points: [{ at: '10:00', length: 5 }] });
  await orm.em.flush();
  orm.em.clear();

  const track = await orm.em.findOneOrFail(Track, 1);
  expect(track.points).toEqual([{ at: '10:00', length: 5 }]);
});
