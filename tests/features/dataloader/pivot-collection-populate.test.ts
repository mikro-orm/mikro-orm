import { MikroORM, defineEntity, p, wrap } from '@mikro-orm/sql-js';
import { onTestFinished } from 'vitest';
import { mockLogger } from '../../helpers.js';

const Playlist = defineEntity({
  name: 'Playlist',
  properties: {
    id: p.integer().primary(),
    tracks: () => p.manyToMany(Track),
  },
});

const Track = defineEntity({
  name: 'Track',
  properties: {
    id: p.integer().primary(),
    album: () => p.manyToOne(Album),
  },
});

const Album = defineEntity({
  name: 'Album',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

test.each([false, true])('pivot collection populates its items with dataloader: %s', async dataloader => {
  const orm = await MikroORM.init({ entities: [Playlist, Track, Album], dbName: ':memory:' });
  onTestFinished(() => orm.close(true));
  await orm.schema.create();
  orm.em.create(Playlist, { id: 1, tracks: [{ id: 1, album: { id: 1, title: 'First Album' } }] });
  orm.em.create(Playlist, { id: 2, tracks: [{ id: 2, album: { id: 2, title: 'Second Album' } }] });
  await orm.em.flush();
  orm.em.clear();

  const playlists = await orm.em.findAll(Playlist, { orderBy: { id: 'asc' } });
  const log = mockLogger(orm);
  const tracks = await Promise.all(
    playlists.map(playlist => playlist.tracks.loadItems({ dataloader, populate: ['album'] })),
  );
  const albums = tracks.flat().map(track => track.album);
  expect(albums.map(album => wrap(album).isInitialized())).toEqual([true, true]);
  expect(albums.map(album => album.title)).toEqual(['First Album', 'Second Album']);
  if (dataloader) {
    expect(log.mock.calls.filter(([sql]) => /\bfrom\s+[`"]?album\b/i.test(sql))).toHaveLength(1);
  }
});
