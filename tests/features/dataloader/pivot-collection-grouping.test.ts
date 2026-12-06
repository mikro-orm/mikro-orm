import { MikroORM, defineEntity, p } from '@mikro-orm/sql-js';
import { onTestFinished } from 'vitest';
import { mockLogger } from '../../helpers.js';

const Playlist = defineEntity({
  name: 'Playlist',
  properties: {
    id: p.integer().primary(),
    tracks: () => p.manyToMany(Track),
  },
});

const Queue = defineEntity({
  name: 'Queue',
  properties: {
    id: p.integer().primary(),
    tracks: () => p.manyToMany(Track),
  },
});

const Track = defineEntity({
  name: 'Track',
  properties: {
    id: p.integer().primary(),
  },
});

test('batches many-to-many collections by owning entity', async () => {
  const orm = await MikroORM.init({ entities: [Playlist, Queue, Track], dbName: ':memory:' });
  onTestFinished(() => orm.close(true));
  await orm.schema.create();
  orm.em.create(Playlist, { id: 1, tracks: [{ id: 1 }] });
  orm.em.create(Playlist, { id: 2, tracks: [{ id: 2 }] });
  orm.em.create(Queue, { id: 1, tracks: [{ id: 3 }] });
  await orm.em.flush();
  orm.em.clear();

  const playlists = await orm.em.findAll(Playlist, { orderBy: { id: 'asc' } });
  const queue = await orm.em.findOneOrFail(Queue, 1);
  const log = mockLogger(orm);
  await Promise.all([playlists[0], queue, playlists[1]].map(owner => owner.tracks.load({ dataloader: true })));

  expect(playlists.map(playlist => playlist.tracks.getIdentifiers())).toEqual([[1], [2]]);
  expect(queue.tracks.getIdentifiers()).toEqual([3]);
  expect(log).toHaveBeenCalledTimes(2);
});
