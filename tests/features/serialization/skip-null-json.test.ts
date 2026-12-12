import { defineEntity, p, serialize, type Dictionary } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sql-js';

const Document = defineEntity({
  name: 'Document',
  properties: {
    id: p.integer().primary(),
    settings: p.json<{ displayName: string | null; layers: { color: string | null; opacity: number }[] }>(),
  },
});

const Playlist = defineEntity({
  name: 'Playlist',
  properties: {
    id: p.integer().primary(),
    tracks: p.json<{ title: string | null; plays: number }[]>(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Document, Playlist], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('skipNull leaves managed JSON properties unchanged', async () => {
  const storedSettings = {
    displayName: null,
    layers: [{ color: null, opacity: 1 }],
  };
  orm.em.create(Document, { id: 1, settings: storedSettings });
  await orm.em.flush();
  orm.em.clear();

  const document = await orm.em.findOneOrFail(Document, 1);
  expect(serialize(document, { skipNull: true })).toEqual({ id: 1, settings: { layers: [{ opacity: 1 }] } });

  await orm.em.flush();
  orm.em.clear();

  const reloaded = await orm.em.findOneOrFail(Document, 1);
  expect(reloaded.settings).toEqual({ displayName: null, layers: [{ color: null, opacity: 1 }] });
});

test('skipNull keeps shared and circular references in JSON properties', () => {
  const layer = { color: null, opacity: 1 };
  const settings: Dictionary = { displayName: null, layers: [layer, layer] };
  settings.self = settings;
  const document = orm.em.fork().create(Document, { id: 2, settings: { displayName: 'tmp', layers: [] } });
  document.settings = settings as typeof document.settings;

  const dto = serialize(document, { skipNull: true }) as Dictionary;
  expect(dto.settings.layers).toEqual([{ opacity: 1 }, { opacity: 1 }]);
  expect(dto.settings.layers[0]).toBe(dto.settings.layers[1]);
  expect(dto.settings.self).toBe(dto.settings);
  expect(settings.displayName).toBeNull();
  expect(layer.color).toBeNull();
});

test('skipNull drops nulls nested in a JSON array without touching the entity', () => {
  const tracks = [{ title: null, plays: 1 }];
  const playlist = orm.em.fork().create(Playlist, { id: 1, tracks });

  expect(serialize(playlist, { skipNull: true })).toEqual({ id: 1, tracks: [{ plays: 1 }] });
  expect(playlist.tracks).toEqual([{ title: null, plays: 1 }]);
});

test('skipNull keeps an array containing itself', () => {
  const tracks: Dictionary[] = [{ title: null, plays: 1 }];
  tracks.push(tracks);
  const playlist = orm.em.fork().create(Playlist, { id: 2, tracks: [] });
  playlist.tracks = tracks as typeof playlist.tracks;

  const dto = serialize(playlist, { skipNull: true }) as Dictionary;
  expect(dto.tracks[0]).toEqual({ plays: 1 });
  expect(dto.tracks[1]).toBe(dto.tracks);
  expect(tracks[0].title).toBeNull();
});

test('skipNull does not let a `__proto__` key replace the prototype of the copy', () => {
  const playlist = orm.em.fork().create(Playlist, { id: 3, tracks: [] });
  playlist.tracks = JSON.parse('[{ "title": null, "plays": 1, "__proto__": { "plays": 2 } }]');

  const dto = serialize(playlist, { skipNull: true }) as Dictionary;
  expect(dto.tracks).toEqual([{ plays: 1 }]);
  expect(Object.getPrototypeOf(dto.tracks[0])).toBe(Object.prototype);
});
