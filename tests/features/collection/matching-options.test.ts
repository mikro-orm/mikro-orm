import { Collection } from '@mikro-orm/core';
import { Entity, ManyToMany, PrimaryKey, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sql-js';
import { onTestFinished } from 'vitest';

@Entity()
class Playlist {
  @PrimaryKey()
  id!: number;

  @ManyToMany({ entity: () => Track, inversedBy: track => track.playlists })
  tracks = new Collection<Track>(this);
}

@Entity()
class Track {
  @PrimaryKey()
  id!: number;

  @ManyToMany({ entity: () => Playlist, mappedBy: playlist => playlist.tracks })
  playlists = new Collection<Playlist>(this);
}

test('matching accepts reusable read-only options for a pivot collection', async () => {
  const orm = await MikroORM.init({
    entities: [Playlist, Track],
    metadataProvider: ReflectMetadataProvider,
  });
  onTestFinished(() => orm.close(true));
  await orm.schema.create();

  orm.em.create(Playlist, { id: 1, tracks: [{ id: 2 }] });
  await orm.em.flush();
  orm.em.clear();

  const playlist = await orm.em.findOneOrFail(Playlist, 1);
  const options = Object.freeze({ where: { id: 2 }, populate: ['playlists'] as const });
  const tracks = await playlist.tracks.matching(options);

  expect(tracks.map(track => track.id)).toEqual([2]);
  expect(tracks[0].playlists.getIdentifiers()).toEqual([1]);
  expect(options.populate).toEqual(['playlists']);
});
