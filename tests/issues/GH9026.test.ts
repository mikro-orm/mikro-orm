import { defineEntity, MikroORM, p, raw, Type } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

class PrefixedId extends Type<string, string> {
  override convertToDatabaseValue(value: string): string {
    return value.slice(2);
  }

  override convertToJSValue(value: string): string {
    return `u-${value}`;
  }

  override getColumnType(): string {
    return 'varchar(20)';
  }
}

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
  },
});

const Team = defineEntity({
  name: 'Team',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    team: () => p.manyToOne(Team).nullable(),
    tags: () => p.manyToMany(Tag).owner(),
  },
  filters: {
    named: { name: 'named', cond: { name: 'a' }, default: false },
  },
});

const Param = defineEntity({
  name: 'Param',
  properties: {
    team: () => p.manyToOne(Team).primary(),
    pos: p.integer().primary(),
    name: p.string(),
    tags: () => p.manyToMany(Tag).owner(),
  },
});

const Custom = defineEntity({
  name: 'Custom',
  properties: {
    id: p.type(PrefixedId).primary(),
    name: p.string(),
    tags: () => p.manyToMany(Tag).owner(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Tag, Team, User, Param, Custom],
    dbName: ':memory:',
  });
});

beforeEach(async () => {
  await orm.schema.refresh();
  const em = orm.em.fork();
  await em.insertMany(Tag, [{ id: 1 }, { id: 2 }]);
  await em.insertMany(Team, [
    { id: 1, name: 't1' },
    { id: 2, name: 't2' },
  ]);
  await em.insertMany(User, [
    { id: 1, name: 'a', team: 1, tags: [1] },
    { id: 2, name: 'b', team: 1, tags: [1] },
    { id: 3, name: 'c', team: 2, tags: [1] },
  ]);
  await em.insertMany(Param, [
    { team: 1, pos: 1, name: 'a', tags: [1] },
    { team: 1, pos: 2, name: 'b', tags: [1] },
    { team: 2, pos: 1, name: 'c', tags: [1] },
  ]);
  await em.insert(Custom, { id: 'u-x', name: 'a', tags: [1] });
  await em.insert(Custom, { id: 'u-y', name: 'b', tags: [1] });
});

afterAll(() => orm.close(true));

async function links(table = 'user_tags') {
  const rows = await orm.em.getConnection().execute<Record<string, unknown>[]>(`select * from ${table}`);
  return rows.map(row => Object.values(row).join(':')).sort();
}

async function names() {
  const rows = await orm.em.getConnection().execute<{ name: string }[]>('select name from user order by id');
  return rows.map(row => row.name).join('');
}

test.each([
  ['plain pk', 1, ['1:2', '2:1', '3:1'], 'zbc'],
  ['pk object', { id: 1 }, ['1:2', '2:1', '3:1'], 'zbc'],
  ['pk operator', { id: { $in: [1, 2] } }, ['1:2', '2:2', '3:1'], 'zzc'],
  ['pk operator with a single value', { id: { $in: [1] } }, ['1:2', '2:1', '3:1'], 'zbc'],
  ['non-pk condition on an updated column', { name: 'a' }, ['1:2', '2:1', '3:1'], 'zbc'],
  ['relation condition', { team: { name: 't1' } }, ['1:2', '2:2', '3:1'], 'zzc'],
  ['to-many relation condition', { tags: { id: [1, 2] } }, ['1:2', '2:2', '3:2'], 'zzz'],
  ['raw condition', { [raw('lower(name)')]: 'a' }, ['1:2', '2:1', '3:1'], 'zbc'],
  ['empty condition', {}, ['1:2', '2:2', '3:2'], 'zzz'],
  ['pk with a non-matching condition', { id: 1, name: 'nope' }, ['1:1', '2:1', '3:1'], 'abc'],
  ['non-existing pk', { id: 99 }, ['1:1', '2:1', '3:1'], 'abc'],
])('nativeUpdate replaces M:N items of the matched rows only: %s', async (_, where, expected, expectedNames) => {
  const affected = await orm.em.fork().nativeUpdate(User, where as { id: number }, { name: 'z', tags: [2] });
  expect(await links()).toEqual(expected);
  expect(await names()).toBe(expectedNames);
  expect(affected).toBe(expectedNames.split('z').length - 1);
});

test('nativeUpdate with only the M:N property', async () => {
  await orm.em.fork().nativeUpdate(User, { name: { $in: ['a', 'b'] } }, { tags: [1, 2] });
  expect(await links()).toEqual(['1:1', '1:2', '2:1', '2:2', '3:1']);
  await orm.em.fork().nativeUpdate(User, { name: { $in: ['a', 'b'] } }, { tags: [] });
  expect(await links()).toEqual(['3:1']);
});

test('nativeUpdate with M:N property and an active filter', async () => {
  const em = orm.em.fork();
  await em.nativeUpdate(User, { id: 1 }, { name: 'a', tags: [2] }, { filters: ['named'] });
  await em.nativeUpdate(User, { id: 2 }, { name: 'z', tags: [2] }, { filters: ['named'] });
  expect(await links()).toEqual(['1:2', '2:1', '3:1']);
  expect(await names()).toBe('abc');
});

test('nativeUpdate with M:N property and a changed PK', async () => {
  const em = orm.em.fork();
  await em.nativeUpdate(User, { name: 'a' }, { id: 10, tags: [2] });
  expect(await links()).toEqual(['10:2', '2:1', '3:1']);
  await em.nativeUpdate(Param, { team: 2 }, { pos: 5, tags: [2] });
  expect(await links('param_tags')).toEqual(['1:1:1', '1:2:1', '2:5:2']);
  await em.nativeUpdate(Custom, { name: 'a' }, { id: 'u-z', tags: [2] });
  expect(await links('custom_tags')).toEqual(['y:1', 'z:2']);
});

test('nativeUpdate with M:N property on composite and custom type PKs', async () => {
  const em = orm.em.fork();
  await em.nativeUpdate(Param, { team: 1 }, { name: 'z', tags: [2] });
  expect(await links('param_tags')).toEqual(['1:1:2', '1:2:2', '2:1:1']);
  await em.nativeUpdate(Param, { team: 2, pos: 1 }, { name: 'z', tags: [2] });
  expect(await links('param_tags')).toEqual(['1:1:2', '1:2:2', '2:1:2']);
  await em.nativeUpdate(Custom, { id: 'u-x' }, { name: 'z', tags: [2] });
  expect(await links('custom_tags')).toEqual(['x:2', 'y:1']);
});

test('nativeUpdate with M:N property is atomic', async () => {
  const em = orm.em.fork();
  await expect(em.nativeUpdate(User, { id: 1 }, { name: 'z', tags: [99] })).rejects.toThrow(/FOREIGN KEY/);
  expect(await links()).toEqual(['1:1', '2:1', '3:1']);
  expect(await names()).toBe('abc');

  const mock = mockLogger(orm);
  await em.transactional(em => em.nativeUpdate(User, { id: 1 }, { name: 'z', tags: [2] }));
  expect(mock.mock.calls.filter(call => call[0].includes('begin'))).toHaveLength(1);
  expect(mock.mock.calls.filter(call => call[0].includes('savepoint'))).toHaveLength(0);
  expect(await links()).toEqual(['1:2', '2:1', '3:1']);
});

test('nativeUpdate with M:N property respects disabled transactions', async () => {
  const mock = mockLogger(orm);
  await orm.em.fork({ disableTransactions: true }).nativeUpdate(User, { name: 'a' }, { name: 'z', tags: [2] });
  expect(mock.mock.calls.filter(call => call[0].includes('begin'))).toHaveLength(0);
  expect(await links()).toEqual(['1:2', '2:1', '3:1']);
});

test('nativeUpdate with M:N property respects disabled implicit transactions', async () => {
  orm.config.set('implicitTransactions', false);
  const mock = mockLogger(orm);

  try {
    await orm.em.fork().nativeUpdate(User, { name: 'a' }, { name: 'z', tags: [2] });
  } finally {
    orm.config.set('implicitTransactions', true);
  }

  expect(mock.mock.calls.filter(call => call[0].includes('begin'))).toHaveLength(0);
  expect(await links()).toEqual(['1:2', '2:1', '3:1']);
});
