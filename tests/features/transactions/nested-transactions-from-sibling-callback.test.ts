import { defineEntity, MikroORM, p, TransactionPropagation, type EntityManager } from '@mikro-orm/core';
import { MariaDbDriver } from '@mikro-orm/mariadb';
import { MsSqlDriver } from '@mikro-orm/mssql';
import { MySqlDriver } from '@mikro-orm/mysql';
import { PostgreSqlDriver } from '@mikro-orm/postgresql';
import { SqliteDriver } from '@mikro-orm/sqlite';

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const dbName = 'mikro_orm_test_nested_from_sibling';
const options = {
  sqlite: { driver: SqliteDriver, dbName: ':memory:' },
  postgresql: { driver: PostgreSqlDriver, dbName },
  mysql: { driver: MySqlDriver, dbName, port: 3308 },
  mariadb: { driver: MariaDbDriver, dbName, port: 3309 },
  mssql: { driver: MsSqlDriver, dbName, password: 'Root.Root' },
};

async function add(em: EntityManager, id: number, name: string, fail = false) {
  await em.insert(Item, { id, name });
  await em.count(Item);

  if (fail) {
    throw new Error(`${name} failed`);
  }
}

describe.each(Object.keys(options) as (keyof typeof options)[])(
  'nested transactions started from the callback of a sibling (%s)',
  type => {
    let orm: MikroORM;

    beforeAll(async () => {
      orm = await MikroORM.init({ entities: [Item], ...options[type] } as any);
      await orm.schema.refresh();
    });

    beforeEach(() => orm.schema.clear());

    afterAll(async () => {
      if (type !== 'sqlite') {
        await orm.schema.dropDatabase();
      }

      await orm.close(true);
    });

    async function getNames() {
      const items = await orm.em.fork().find(Item, {}, { orderBy: { id: 'asc' } });
      return items.map(item => item.name);
    }

    test('it is rolled back together with that sibling', async () => {
      await orm.em.fork().transactional(async outer => {
        const failing = outer.transactional(async em => {
          await add(em, 1, 'a');
          await outer.transactional(em2 => add(em2, 2, 'b'));
          throw new Error('failed');
        });
        await expect(failing).rejects.toThrow('failed');
        await outer.transactional(em => add(em, 3, 'c'));
      });

      await expect(getNames()).resolves.toEqual(['c']);
    });

    test('parallel ones run one after another', async () => {
      await orm.em.fork().transactional(async outer => {
        await outer.transactional(async em => {
          await add(em, 1, 'a');
          const results = await Promise.allSettled([
            outer.transactional(em2 => add(em2, 2, 'b', true)),
            outer.transactional(em2 => add(em2, 3, 'c')),
            em.transactional(em2 => add(em2, 4, 'd', true)),
            em.transactional(em2 => add(em2, 5, 'e')),
          ]);
          expect(results.map(r => (r.status === 'rejected' ? r.reason.message : r.status))).toEqual([
            'b failed',
            'fulfilled',
            'd failed',
            'fulfilled',
          ]);
        });
      });

      await expect(getNames()).resolves.toEqual(['a', 'c', 'e']);
    });

    // a second connection would wait for the locks held by the first one there
    test.skipIf(type === 'sqlite')('it can be started from a new transaction opened by that sibling', async () => {
      await orm.em.fork().transactional(async outer => {
        const failing = outer.transactional(async em => {
          await em.transactional(() => outer.transactional(em2 => add(em2, 1, 'a')), {
            propagation: TransactionPropagation.REQUIRES_NEW,
          });
          throw new Error('failed');
        });
        await expect(failing).rejects.toThrow('failed');
      });

      await expect(getNames()).resolves.toEqual([]);
    });

    test('it can be started from a start event of that sibling', { timeout: 5000 }, async () => {
      await orm.em.fork().transactional(async outer => {
        const started: string[] = [];
        const start = (event: string, id: number) => async () => {
          if (!started.includes(event)) {
            started.push(event);
            await outer.transactional(em => add(em, id, event));
          }
        };
        outer.getEventManager().registerSubscriber({
          beforeTransactionStart: start('beforeStart', 1),
          afterTransactionStart: start('afterStart', 2),
        });
        await outer.transactional(em => add(em, 3, 'a'));
      });

      await expect(getNames()).resolves.toEqual(['beforeStart', 'afterStart', 'a']);
    });
  },
);
