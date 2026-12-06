import { MikroORM, defineEntity, p } from '@mikro-orm/sql-js';
import { onTestFinished } from 'vitest';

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
    genre: p.string(),
    available: p.boolean(),
  },
  filters: {
    available: { name: 'available', cond: { available: true }, default: true },
    byGenre: { name: 'byGenre', cond: args => ({ genre: args.genre }), default: false },
  },
});

test.each([false, true])('pivot collection honors filters with dataloader: %s', async dataloader => {
  const orm = await MikroORM.init({ entities: [Playlist, Track], dbName: ':memory:' });
  onTestFinished(() => orm.close(true));
  await orm.schema.create();
  orm.em.create(Playlist, {
    id: 1,
    tracks: [
      { id: 1, genre: 'jazz', available: true },
      { id: 2, genre: 'classical', available: true },
      { id: 3, genre: 'jazz', available: false },
    ],
  });
  await orm.em.flush();
  orm.em.clear();

  const playlist = await orm.em.findOneOrFail(Playlist, 1);
  await playlist.tracks.load({ dataloader, filters: { byGenre: { genre: 'jazz' } } });
  expect(playlist.tracks.getIdentifiers()).toEqual([1]);

  await playlist.tracks.load({ dataloader, refresh: true, filters: false, orderBy: { id: 'asc' } });
  expect(playlist.tracks.getIdentifiers()).toEqual([1, 2, 3]);
});
