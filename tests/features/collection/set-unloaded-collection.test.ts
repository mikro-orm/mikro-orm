import { defineEntity, MikroORM, p } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Playlist = defineEntity({
  name: 'Playlist',
  properties: {
    id: p.integer().primary().autoincrement(false),
    songs: () => p.manyToMany(Song),
    comments: () => p.oneToMany(Comment).mappedBy('playlist'),
    covers: () => p.oneToMany(Cover).mappedBy('playlist').orphanRemoval(),
  },
});

const Song = defineEntity({
  name: 'Song',
  properties: {
    id: p.integer().primary().autoincrement(false),
    playlists: () => p.manyToMany(Playlist).mappedBy('songs'),
  },
});

const Comment = defineEntity({
  name: 'Comment',
  properties: {
    id: p.integer().primary().autoincrement(false),
    playlist: () => p.manyToOne(Playlist).nullable(),
  },
});

const Cover = defineEntity({
  name: 'Cover',
  properties: {
    id: p.integer().primary().autoincrement(false),
    playlist: () => p.manyToOne(Playlist),
  },
});

const dbName = 'mikro_orm_set_unloaded_collection';

describe.each([
  ['sqlite', SqliteDriver, { dbName: ':memory:' }],
  ['postgresql', PostgreSqlDriver, { dbName }],
  ['mysql', MySqlDriver, { dbName, port: 3308 }],
] as const)('Collection.set() without loading the items first (%s)', (_, driver, options) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<any>({ entities: [Playlist, Song, Comment, Cover], driver, ...options });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    const songs = [1, 2, 3].map(id => em.create(Song, { id }));

    for (const id of [1, 2]) {
      em.create(Playlist, { id, songs, comments: [{ id: id * 10 }], covers: [{ id: id * 10 }] });
    }

    await em.flush();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  // what is left in both playlists
  async function dump() {
    const populate = ['songs', 'comments', 'covers'] as const;
    const playlists = await orm.em.fork().findAll(Playlist, { populate, orderBy: { id: 1, songs: { id: 1 } } });

    return playlists.map(({ songs, comments, covers }) => [
      songs.getIdentifiers(),
      comments.getIdentifiers(),
      covers.getIdentifiers(),
    ]);
  }

  const untouched = [[1, 2, 3], [20], [20]];

  test.each([
    ['songs', [[], [10], [10]]],
    ['comments', [[1, 2, 3], [], [10]]],
    ['covers', [[1, 2, 3], [10], []]],
  ] as const)('an empty array clears `%s`', async (name, expected) => {
    const em = orm.em.fork();
    const playlist = await em.findOneOrFail(Playlist, 1);
    playlist[name].set([]);
    await em.flush();

    await expect(dump()).resolves.toEqual([expected, untouched]);
    await expect(em.count(Comment)).resolves.toBe(2);
  });

  test('an empty array clears the inverse side of a M:N relation', async () => {
    const em = orm.em.fork();
    const song = await em.findOneOrFail(Song, 2);
    song.playlists.set([]);
    await em.flush();

    await expect(dump()).resolves.toEqual([
      [[1, 3], [10], [10]],
      [[1, 3], [20], [20]],
    ]);
  });

  test('em.assign() with empty arrays clears the collections', async () => {
    const em = orm.em.fork();
    em.assign(await em.findOneOrFail(Playlist, 1), { songs: [], comments: [], covers: [] });
    await em.flush();

    await expect(dump()).resolves.toEqual([[[], [], []], untouched]);
  });

  test('new items replace the ones in the database', async () => {
    const em = orm.em.fork();
    const playlist = await em.findOneOrFail(Playlist, 1);
    playlist.songs.set([em.getReference(Song, 3)]);
    await em.flush();

    await expect(dump()).resolves.toEqual([[[3], [10], [10]], untouched]);
  });

  test('no queries are fired when there is nothing to clear', async () => {
    const em = orm.em.fork();
    em.create(Playlist, { id: 3, songs: [], comments: [], covers: [] });
    const mock = mockLogger(orm);
    await em.flush();
    expect(mock.mock.calls.filter(([msg]) => /delete|update/.test(msg))).toHaveLength(0);

    const em2 = orm.em.fork();
    const empty = await em2.findOneOrFail(Playlist, 3, { populate: ['songs', 'comments', 'covers'] });
    await em2.findOneOrFail(Playlist, 1);
    em2.merge(Playlist, { id: 2, songs: [], comments: [], covers: [] } as any);
    mock.mockReset();
    em2.assign(empty, { songs: [], comments: [], covers: [] });
    await em2.flush();
    expect(mock).not.toHaveBeenCalled();
  });
});
