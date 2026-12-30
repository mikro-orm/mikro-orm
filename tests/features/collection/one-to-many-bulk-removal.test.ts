import { defineEntity, MikroORM, p, raw, Type } from '@mikro-orm/core';
import { MySqlDriver } from '@mikro-orm/mysql';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqliteDriver } from '@mikro-orm/sqlite';

class PositionType extends Type<string, string> {
  override convertToDatabaseValue(value: string) {
    return `pos:${value}`;
  }

  override convertToJSValue(value: string) {
    return value.substring(4);
  }

  override getColumnType() {
    return 'varchar(50)';
  }
}

const Team = defineEntity({
  name: 'Team',
  properties: {
    id: p.integer().primary().autoincrement(false),
    number: p.integer().unsigned().unique().nullable(),
    players: () => p.oneToMany(Player).mappedBy('team'),
    injured: () => p.oneToMany(Player).mappedBy('team').where({ injured: true }),
    goalies: () => p.oneToMany(Player).mappedBy('team').where({ position: 'goalie' }),
    foreigners: () =>
      p
        .oneToMany(Player)
        .mappedBy('team')
        .where({ country: { name: 'Norway' } }),
    rawPicks: () =>
      p
        .oneToMany(Player)
        .mappedBy('team')
        .where({ [raw('shirt = 1 or shirt = 9')]: [] }),
    contracts: () => p.oneToMany(Contract).mappedBy('team').orphanRemoval(),
    expired: () => p.oneToMany(Contract).mappedBy('team').where({ expired: true }).orphanRemoval(),
    rawContracts: () =>
      p
        .oneToMany(Contract)
        .mappedBy('team')
        .where({ [raw('length = 1 or length = 5')]: [] })
        .orphanRemoval(),
  },
});

const Country = defineEntity({
  name: 'Country',
  properties: {
    id: p.integer().primary().autoincrement(false),
    name: p.string(),
  },
});

const Player = defineEntity({
  name: 'Player',
  properties: {
    shirt: p.integer().primary().autoincrement(false),
    injured: p.boolean(),
    position: p.type(PositionType),
    country: () => p.manyToOne(Country),
    team: () => p.manyToOne(Team).nullable(),
  },
});

const Contract = defineEntity({
  name: 'Contract',
  properties: {
    id: p.integer().primary().autoincrement(false),
    expired: p.boolean(),
    length: p.integer(),
    team: () => p.manyToOne(Team).targetKey('number').nullable(),
  },
});

const dbName = 'mikro_orm_1m_bulk_removal';

describe.each([
  ['sqlite', SqliteDriver, { dbName: ':memory:' }],
  ['postgresql', PostgreSqlDriver, { dbName }],
  ['mysql', MySqlDriver, { dbName, port: 3308 }],
] as const)('bulk removal from a 1:M collection that is not loaded (%s)', (_, driver, options) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<any>({ entities: [Team, Country, Player, Contract], driver, ...options });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    // the numbers are swapped PKs, so mixing them up hits the other team
    await orm.em.insertMany(Team, [
      { id: 1, number: 2 },
      { id: 2, number: 1 },
      { id: 3, number: null },
    ]);
    await orm.em.insertMany(Country, [
      { id: 1, name: 'Norway' },
      { id: 2, name: 'Peru' },
    ]);
    await orm.em.insertMany(Player, [
      { shirt: 1, injured: false, position: 'goalie', country: 1, team: 1 },
      { shirt: 7, injured: true, position: 'striker', country: 2, team: 1 },
      { shirt: 9, injured: true, position: 'goalie', country: 1, team: 2 },
    ]);
    const em = orm.em.fork();
    const [red, blue] = await em.find(Team, { number: { $ne: null } }, { orderBy: { id: 1 } });
    em.create(Contract, { id: 100, expired: true, length: 1, team: red });
    em.create(Contract, { id: 101, expired: false, length: 3, team: red });
    em.create(Contract, { id: 200, expired: true, length: 5, team: blue });
    em.create(Contract, { id: 300, expired: true, length: 5, team: null });
    await em.flush();
  });

  afterAll(async () => {
    await orm.schema.dropDatabase();
    await orm.close(true);
  });

  async function clear(id: number, name: 'contracts' | 'expired' | 'rawContracts') {
    const em = orm.em.fork();
    const team = await em.findOneOrFail(Team, id);
    team[name].removeAll();
    await em.flush();
    const left = await em.fork().findAll(Contract, { orderBy: { id: 1 } });

    return left.map(contract => contract.id);
  }

  async function shirts(id: number) {
    const players = await orm.em.fork().find(Player, { team: id }, { orderBy: { shirt: 1 } });
    return players.map(player => player.shirt);
  }

  test('orphan removal uses the target key of the owner', async () => {
    await expect(clear(1, 'contracts')).resolves.toEqual([200, 300]);
  });

  test('orphan removal keeps detached rows when the owner has no target key', async () => {
    await expect(clear(3, 'contracts')).resolves.toEqual([100, 101, 200, 300]);
  });

  test('orphan removal respects the condition', async () => {
    await expect(clear(1, 'expired')).resolves.toEqual([101, 200, 300]);
  });

  test('orphan removal does not leak a raw disjunction to other owners', async () => {
    await expect(clear(1, 'rawContracts')).resolves.toEqual([101, 200, 300]);
  });

  test.each([
    ['players', []],
    ['injured', [1]],
    ['goalies', [7]],
    ['foreigners', [7]],
    ['rawPicks', [7]],
  ] as const)('detaching all `%s` keeps the other players', async (name, left) => {
    const em = orm.em.fork();
    const team = await em.findOneOrFail(Team, 1);
    team[name].removeAll();
    await em.flush();

    await expect(shirts(1)).resolves.toEqual(left);
    await expect(shirts(2)).resolves.toEqual([9]);
  });

  test('replacing the items detaches only the matching rows', async () => {
    await orm.em.nativeUpdate(Player, { shirt: 9 }, { team: 1 });
    const em = orm.em.fork();
    const team = await em.findOneOrFail(Team, 1);
    team.injured.set([em.getReference(Player, 9)]);
    await em.flush();

    await expect(shirts(1)).resolves.toEqual([1, 9]);
  });
});
