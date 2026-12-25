import { AbstractSqlDriver, defineEntity, MikroORM, p, Utils } from '@mikro-orm/sql';
import { PLATFORMS } from '../../bootstrap.js';
import { mockLogger } from '../../helpers.js';

const Options = defineEntity({
  name: 'Options',
  embeddable: true,
  properties: {
    meta: p.json<{ count: number }>(),
    since: p.datetime(),
  },
});

const Settings = defineEntity({
  name: 'Settings',
  embeddable: true,
  properties: {
    meta: p.json<{ count: number }>(),
    since: p.datetime(),
    nested: () => p.embedded(Options),
  },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    settings: () => p.embedded(Settings).object(),
    history: () => p.embedded(Settings).array(),
  },
});

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName: 'in-place-embeddable-mutation', port: 3308 },
  postgresql: { dbName: 'in-place-embeddable-mutation' },
};

describe.each(Utils.keys(options))('in-place mutation inside object embeddables [%s]', type => {
  let orm: MikroORM<AbstractSqlDriver>;

  const values = () => ({ meta: { count: 1 }, since: new Date('2020-01-02T03:04:05.000Z') });

  beforeAll(async () => {
    orm = await MikroORM.init<AbstractSqlDriver>({
      entities: [User, Settings, Options],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
    const em = orm.em.fork();
    em.create(User, {
      id: 1,
      settings: { ...values(), nested: values() },
      history: [{ ...values(), nested: values() }],
    });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  describe.each([
    ['object', (user: any) => user.settings],
    ['nested object', (user: any) => user.settings.nested],
    ['array', (user: any) => user.history[0]],
    ['nested in array', (user: any) => user.history[0].nested],
  ])('%s', (_, get) => {
    test.each([
      ['json property', (target: any) => (target.meta.count = 2)],
      ['date property', (target: any) => target.since.setUTCFullYear(2021)],
    ])('%s', async (_, mutate) => {
      const em = orm.em.fork();
      const target = get(await em.findOneOrFail(User, 1));
      mutate(target);
      await em.flush();

      expect(get(await orm.em.fork().findOneOrFail(User, 1))).toEqual(target);
    });
  });

  test('unchanged values are not flushed', async () => {
    const em = orm.em.fork();
    await em.findOneOrFail(User, 1);
    const mock = mockLogger(orm);
    await em.flush();
    expect(mock).not.toHaveBeenCalled();
  });
});
