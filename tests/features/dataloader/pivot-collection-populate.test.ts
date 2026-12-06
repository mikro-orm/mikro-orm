import { LoadStrategy, MikroORM, defineEntity, p, wrap } from '@mikro-orm/sql-js';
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
    tags: () => p.oneToMany(Tag).mappedBy('track'),
  },
});

const Album = defineEntity({
  name: 'Album',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    track: () => p.manyToOne(Track),
  },
});

const cases = Object.values(LoadStrategy).flatMap(loadStrategy =>
  [false, true].map(dataloader => ({ loadStrategy, dataloader })),
);

test.each(cases)(
  'pivot collection populates its items ($loadStrategy, dataloader: $dataloader)',
  async ({ loadStrategy, dataloader }) => {
    const orm = await MikroORM.init({ entities: [Playlist, Track, Album, Tag], dbName: ':memory:', loadStrategy });
    onTestFinished(() => orm.close(true));
    await orm.schema.create();
    orm.em.create(Playlist, { id: 1, tracks: [{ id: 1, album: { id: 1, title: 'First Album' }, tags: [{ id: 1 }] }] });
    orm.em.create(Playlist, {
      id: 2,
      tracks: [{ id: 2, album: { id: 2, title: 'Second Album' }, tags: [{ id: 2 }, { id: 3 }] }],
    });
    await orm.em.flush();
    orm.em.clear();

    const playlists = await orm.em.findAll(Playlist, { orderBy: { id: 'asc' } });
    const log = mockLogger(orm);
    const tracks = (
      await Promise.all(
        playlists.map(playlist => playlist.tracks.loadItems({ dataloader, populate: ['album', 'tags'] })),
      )
    ).flat();

    expect(tracks.map(track => wrap(track.album).isInitialized())).toEqual([true, true]);
    expect(tracks.map(track => track.album.title)).toEqual(['First Album', 'Second Album']);
    expect(tracks.map(track => track.tags.getIdentifiers())).toEqual([[1], [2, 3]]);

    if (dataloader) {
      expect(log.mock.calls.filter(([sql]) => sql.includes('playlist_tracks'))).toHaveLength(1);
    }
  },
);
