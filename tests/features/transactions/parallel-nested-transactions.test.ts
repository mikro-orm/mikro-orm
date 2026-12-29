import { MikroORM, TransactionPropagation, type Constructor, type EntityManager } from '@mikro-orm/core';
import { LibSqlDriver } from '@mikro-orm/libsql';
import { PgliteDriver } from '@mikro-orm/pglite';
import { SqliteDriver } from '@mikro-orm/sqlite';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider, Transactional } from '@mikro-orm/decorators/legacy';
import { mockLogger } from '../../helpers.js';

@Entity()
class Item {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

class ItemService {
  constructor(private readonly em: EntityManager) {}

  @Transactional({ propagation: TransactionPropagation.NESTED })
  async add(name: string, error?: string) {
    await add(this.em.getContext(), name, error);
  }
}

// the count keeps the transaction open for one more query, so an overlapping one gets its turn on the connection
async function add(em: EntityManager, name: string, error?: string) {
  await em.insert(Item, { name });
  await em.count(Item);

  if (error) {
    throw new Error(error);
  }
}

describe.each([
  ['sqlite', SqliteDriver, ':memory:'],
  ['libsql', LibSqlDriver, ':memory:'],
  ['pglite', PgliteDriver, 'memory://'],
] as [string, Constructor<any>, string][])('parallel nested transactions (%s)', (_, driver, dbName) => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({ metadataProvider: ReflectMetadataProvider, entities: [Item], driver, dbName });
    await orm.schema.refresh();
  });

  beforeEach(async () => {
    await orm.schema.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await orm.close(true);
  });

  async function getNames() {
    const items = await orm.em.fork().find(Item, {}, { orderBy: { name: 'asc' } });
    return items.map(item => item.name);
  }

  function getStatuses(results: PromiseSettledResult<unknown>[]) {
    return results.map(result => (result.status === 'rejected' ? result.reason.message : result.status));
  }

  test('siblings run one after another and a failing one does not affect the others', async () => {
    const mock = mockLogger(orm, ['query', 'query-params']);

    await orm.em.fork().transactional(async outer => {
      const results = await Promise.allSettled([
        outer.transactional(em => add(em, 'a', 'a failed')),
        outer.transactional(em => add(em, 'b')),
        outer.transactional(em => add(em, 'c', 'c failed')),
        outer.transactional(em => add(em, 'd')),
      ]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled', 'c failed', 'fulfilled']);
    });

    const queries = mock.mock.calls.map(([message]) => {
      return /begin|commit|(release |rollback to )?savepoint \Wtrx\d|insert .*'\w'/.exec(message)?.[0];
    });
    expect(queries.filter(Boolean).map(query => query!.replace(/insert .*(?='\w')|["`]/g, ''))).toEqual([
      'begin',
      ...['savepoint trx1', `'a'`, 'rollback to savepoint trx1'],
      ...['savepoint trx1', `'b'`, 'release savepoint trx1'],
      ...['savepoint trx1', `'c'`, 'rollback to savepoint trx1'],
      ...['savepoint trx1', `'d'`, 'release savepoint trx1'],
      'commit',
    ]);
    await expect(getNames()).resolves.toEqual(['b', 'd']);
  });

  test('siblings started via decorator', async () => {
    const service = new ItemService(orm.em);

    await orm.em.transactional(async () => {
      const results = await Promise.allSettled([service.add('a', 'a failed'), service.add('b')]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b']);
  });

  test('siblings started via explicit ctx', async () => {
    await orm.em.fork().transactional(async outer => {
      const ctx = outer.getTransactionContext();
      const results = await Promise.allSettled([
        orm.em.fork().transactional(em => add(em, 'a', 'a failed'), { ctx }),
        orm.em.fork().transactional(em => add(em, 'b'), { ctx }),
      ]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b']);
  });

  test('siblings with their own parallel nested transactions', async () => {
    await orm.em.fork().transactional(async outer => {
      const start = (name: string, error?: string) => {
        return outer.transactional(async em => {
          const results = await Promise.allSettled([
            em.transactional(em2 => add(em2, `${name}1`, 'nested failed')),
            em.transactional(em2 => add(em2, `${name}2`)),
          ]);
          expect(getStatuses(results)).toEqual(['nested failed', 'fulfilled']);
          await add(em, name, error);
        });
      };
      const results = await Promise.allSettled([start('a', 'a failed'), start('b'), start('c')]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled', 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b', 'b2', 'c', 'c2']);
  });

  test('a nested transaction does not outlive its parent', async () => {
    await orm.em.fork().transactional(async outer => {
      const results = await Promise.allSettled([
        outer.transactional(async em => {
          await Promise.all([
            em.transactional(em2 => add(em2, 'a1', 'a1 failed')),
            em.transactional(async em2 => {
              await add(em2, 'a2');
              await add(em2, 'a3');
            }),
          ]);
        }),
        outer.transactional(em => add(em, 'b')),
      ]);
      expect(getStatuses(results)).toEqual(['a1 failed', 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b']);
  });

  test('a sibling started from the callback of another one does not wait for it', async () => {
    await orm.em.fork().transactional(async outer => {
      const start = (name: string, error?: string) => {
        return outer.transactional(async em => {
          await em.transactional(async em2 => {
            await outer.transactional(em3 => add(em3, `${name}2`));
            await add(em2, `${name}1`);
          });
          await add(em, name, error);
        });
      };
      const results = await Promise.allSettled([start('a', 'a failed'), start('b')]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b', 'b1', 'b2']);
  });

  test('a sibling started from the callback of an ended one waits for its turn', async () => {
    let start!: () => void;
    const started = new Promise<void>(resolve => (start = resolve));

    await orm.em.fork().transactional(async outer => {
      let late!: Promise<void>;
      await outer.transactional(async em => {
        late = started.then(() => outer.transactional(em2 => add(em2, 'late')));
        await add(em, 'a');
      });
      const failing = outer.transactional(async em => {
        start();
        await add(em, 'b');
        await add(em, 'c', 'c failed');
      });
      await expect(failing).rejects.toThrow('c failed');
      await late;
    });

    await expect(getNames()).resolves.toEqual(['a', 'late']);
  });

  test.each(['begin', 'commit'] as const)('a sibling with a failing %s does not block the next one', async method => {
    await orm.em.fork().transactional(async outer => {
      vi.spyOn(outer.getConnection(), method).mockRejectedValueOnce(new Error(`${method} failed`));
      const results = await Promise.allSettled([
        outer.transactional(em => add(em, 'a')),
        outer.transactional(em => add(em, 'b')),
      ]);
      expect(getStatuses(results)).toEqual([`${method} failed`, 'fulfilled']);
    });

    await expect(getNames()).resolves.toEqual(['b']);
  });

  test('a sibling with a failing rollback does not block the next one', async () => {
    const promise = orm.em.fork().transactional(async outer => {
      vi.spyOn(outer.getConnection(), 'rollback').mockRejectedValueOnce(new Error('rollback failed'));
      const results = await Promise.allSettled([
        outer.transactional(em => add(em, 'a', 'a failed')),
        outer.transactional(em => add(em, 'b')),
      ]);
      expect(getStatuses(results)).toEqual(['a failed', 'fulfilled']);
    });

    await expect(promise).rejects.toThrow('rolling back to savepoint "trx1" failed: rollback failed');
    await expect(getNames()).resolves.toEqual([]);
  });

  test('siblings that wait are rejected when the outer transaction is rolled back', async () => {
    const siblings: Promise<void>[] = [];
    const promise = orm.em.fork().transactional(async outer => {
      siblings.push(
        outer.transactional(em => add(em, 'a', 'a failed')),
        outer.transactional(em => add(em, 'b')),
        outer.transactional(em => add(em, 'c')),
      );
      await Promise.all(siblings);
    });

    await expect(promise).rejects.toThrow('a failed');
    expect(getStatuses(await Promise.allSettled(siblings))).toEqual([
      'a failed',
      expect.stringContaining('rolled back'),
      expect.stringContaining('rolled back'),
    ]);
    await expect(getNames()).resolves.toEqual([]);
  });
});
