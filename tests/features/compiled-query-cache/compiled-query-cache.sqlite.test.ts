import * as sqlite from '@mikro-orm/sqlite';
import {
  defineEntity,
  LockMode,
  MikroORM,
  p,
  QueryBuilder,
  raw,
  ref,
  RequestContext,
  SqlEntityManager,
  SqliteDriver,
  TableNotFoundException,
  Type,
  type Dictionary,
  type EntityManager,
  type Options,
} from '@mikro-orm/sqlite';
import { CompiledQuery, CompiledQueryRecording } from '../../../packages/core/src/utils/CompiledQueryCache.js';
import { setFlagsFromString } from 'node:v8';
import { runInNewContext } from 'node:vm';
import { mockLogger } from '../../helpers.js';

class UpperCaseType extends Type<string | null, string | null> {
  override convertToDatabaseValue(value: string | null): string | null {
    return value ? value.toUpperCase() : null;
  }

  override getColumnType(): string {
    return 'text';
  }
}

class TruthyType extends Type<string | null, number | null> {
  override convertToDatabaseValue(value: string | null): number | null {
    return value == null ? null : value ? 1 : 0;
  }

  override convertToJSValue(value: number | null): string | null {
    return value == null ? null : value ? 'yes' : '';
  }

  override getColumnType(): string {
    return 'integer';
  }
}

// a conversion that is not repeatable, so binding the values cannot reproduce the parameters of the real query
class SequenceType extends Type<string | null, string | null> {
  static counter = 0;

  override convertToDatabaseValue(value: string | null): string | null {
    return value == null ? null : `${value}#${SequenceType.counter++}`;
  }

  override getColumnType(): string {
    return 'text';
  }
}

// ambient state read by a filter callback, like a clock or an async context would be
let clock = 0;
const minAge = (args: Dictionary) => ({ age: { $gte: args.min } });

const Address = defineEntity({
  name: 'Address',
  embeddable: true,
  properties: {
    city: p.string(),
    zip: p.string(),
  },
});

const Publisher = defineEntity({
  name: 'Publisher',
  properties: {
    id: p.bigint().primary(),
    name: p.string(),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    age: p.integer().nullable(),
    born: p.date().nullable(),
    balance: p.decimal().nullable(),
    active: p.boolean(),
    code: p.type(UpperCaseType).nullable(),
    rank: p.type(TruthyType).nullable(),
    seq: p.type(SequenceType).nullable(),
    meta: p.json<{ level: number; label: string }>().nullable(),
    createdAt: p.datetime(),
    address: () => p.embedded(Address),
    books: () => p.oneToMany(Book).mappedBy('author'),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    price: p.double(),
    deletedAt: p.datetime().nullable(),
    author: () => p.manyToOne(Author),
    publisher: () => p.manyToOne(Publisher).nullable(),
    tags: () => p.manyToMany(Tag),
  },
  filters: {
    softDelete: { name: 'softDelete', cond: { deletedAt: null }, default: true },
    expensive: { name: 'expensive', cond: (args: Dictionary) => ({ price: { $gte: args.min } }), default: false },
    cheap: {
      name: 'cheap',
      cond: async (args: Dictionary) => (args.max % 2 ? { price: { $lte: args.max } } : {}),
      default: false,
    },
    recent: { name: 'recent', cond: () => ({ id: { $lt: clock } }), default: false, args: false },
    ownTitle: {
      name: 'ownTitle',
      cond: (args: Dictionary, type: string, em: EntityManager) => ({ title: { $ne: em.name + args.title } }),
      default: false,
    },
  },
});

let cached: MikroORM;
let plain: MikroORM;

async function init(enabled: boolean) {
  const orm = await MikroORM.init({
    entities: [Author, Book, Tag, Publisher, Address],
    dbName: ':memory:',
    compiledQueryCache: { enabled, verify: true },
  });
  await orm.schema.create();
  const em = orm.em.fork();
  const tags = [1, 2, 3].map(id => em.create(Tag, { id, name: `tag ${id}` }));
  const publishers = [1n, 2n].map(id => em.create(Publisher, { id, name: `publisher ${id}` }));

  for (let i = 1; i <= 8; i++) {
    const author = em.create(Author, {
      id: i,
      name: `author ${i}`,
      age: i % 4 === 0 ? null : 20 + i,
      born: i % 3 === 0 ? null : `199${i}-0${i}-1${i}`,
      balance: `${i * 10}.50`,
      active: i % 2 === 0,
      code: i % 2 === 0 ? `code${i}` : null,
      rank: i % 2 ? 'yes' : '',
      meta: { level: i % 3, label: `label ${i % 2}` },
      createdAt: new Date(Date.UTC(2020, i, i)),
      address: { city: `city ${i % 3}`, zip: `${10000 + i}` },
    });

    for (let j = 1; j <= 3; j++) {
      em.create(Book, {
        id: i * 10 + j,
        title: `book ${i}/${j}`,
        price: i * j * 1.5,
        deletedAt: j === 3 ? new Date(Date.UTC(2021, 0, i)) : null,
        author,
        publisher: j === 1 ? null : publishers[(i + j) % 2],
        tags: tags.filter(tag => (i + j + tag.id) % 2 === 0),
      });
    }
  }

  await em.flush();

  return orm;
}

beforeAll(async () => {
  cached = await init(true);
  plain = await init(false);
});

afterAll(async () => {
  await cached.close(true);
  await plain.close(true);
});

type Scenario = (em: EntityManager, i: number) => Promise<unknown>;

/** Runs the scenario with and without the cache, compares the queries and results, returns the number of cache hits. */
async function run(scenario: Scenario, iterations = 16): Promise<number> {
  const cachedLog = mockLogger(cached);
  const plainLog = mockLogger(plain);
  // `bind()` also runs when a recording is built, only executions of the cached SQL are hits
  const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
  // `findAndCount()` runs its two queries concurrently, so their order is not stable
  const queries = (mock: typeof cachedLog) =>
    mock.mock.calls
      .splice(0)
      .map(call => call[0].replace(/ \[took .*$/, ''))
      .sort();

  for (let i = 0; i < iterations; i++) {
    const [actual, expected] = [await capture(scenario, cached, i), await capture(scenario, plain, i)];
    expect(actual).toEqual(expected);
    expect(queries(cachedLog)).toEqual(queries(plainLog));
  }

  const count = hits.mock.calls.length;
  hits.mockRestore();

  return count;
}

async function capture(scenario: Scenario, orm: MikroORM, i: number): Promise<string> {
  try {
    return JSON.stringify(await scenario(orm.em.fork(), i));
  } catch (e) {
    return `error: ${(e as Error).message}`;
  }
}

const cacheable: Record<string, Scenario> = {
  'findOne by primary key': (em, i) => em.findOne(Author, i + 1),
  'findOne by multiple properties': (em, i) => em.findOne(Author, { id: i + 1, name: `author ${i + 1}` }),
  'findOne with populate': (em, i) => em.findOne(Author, { id: i + 1 }, { populate: ['books.tags'] }),
  'findOne with joined to-many populate': (em, i) =>
    em.findOne(Author, { name: `author ${i + 1}` }, { populate: ['books'], strategy: 'joined' }),
  'findOne without a match': (em, i) => em.findOne(Author, { id: 100 + i }),
  'find with operators': (em, i) =>
    em.find(Author, { age: { $gte: 20 + i, $lt: 30 }, name: { $like: `author ${i}%` }, id: { $ne: i } }),
  'find with $in': (em, i) => em.find(Author, { id: { $in: [i, i + 1, i + 2] } }, { orderBy: { id: 'desc' } }),
  'find with $in of varying length': (em, i) =>
    em.find(Author, { id: { $in: i % 2 ? [i, i + 1] : [i, i + 1, i + 2] } }),
  'find with a list of booleans before a list of values': (em, i) =>
    em.find(Author, { active: { $in: [true, false] }, id: { $in: [i, i + 1, 3] } }),
  'find with a filter callback registered per entity manager': (em, i) => {
    em.addFilter({ name: 'older', entity: Author, cond: () => ({ age: { $gte: 20 + i } }) });
    return em.find(Author, { id: { $gt: 0 } });
  },
  'find with empty $in': (em, i) => em.find(Author, { id: { $in: i % 2 ? [] : [i, i + 1] } }),
  'find with null and value': (em, i) => em.find(Author, { age: i % 2 ? null : 20 + i }),
  'find with booleans': (em, i) => em.find(Author, { active: i % 2 === 0, age: { $ne: null } }),
  'find with $and/$or/$not': (em, i) =>
    em.find(Author, {
      $and: [{ $or: [{ id: i }, { age: { $gt: 20 + i } }] }, { $not: { name: `author ${i + 2}` } }],
      $or: [{ active: true }, { id: { $lte: i + 3 } }],
    }),
  'find by to-one relation property': (em, i) => em.find(Book, { author: { age: { $gte: 20 + i } } }),
  'find by to-many relation property': (em, i) =>
    em.find(Author, { books: { title: { $like: `book ${i + 1}/%` }, tags: { name: `tag ${(i % 3) + 1}` } } }),
  'find by entity and reference': async (em, i) => [
    await em.find(Book, { author: em.getReference(Author, i + 1) }),
    await em.find(Book, { author: ref(em.getReference(Author, i + 1)) }),
    await em.find(Book, { author: i + 1 }),
  ],
  'find by embedded property': (em, i) =>
    em.find(Author, { address: { city: `city ${i % 3}`, zip: { $gt: '10003' } } }),
  'find by json property': (em, i) => em.find(Author, { meta: { level: i % 3, label: `label ${i % 2}` } }),
  'find by date, decimal and bigint': async (em, i) => [
    await em.find(Author, { born: { $gte: `199${i + 1}-01-01` }, balance: { $gte: `${i * 10}.25` } }),
    await em.find(Author, { createdAt: { $lt: new Date(Date.UTC(2020, i + 2, 1)) } }),
    await em.find(Book, { publisher: BigInt((i % 2) + 1) }),
    await em.find(Book, { publisher: { id: { $in: [1n, BigInt(i)] } } }),
  ],
  'find with a date next to a padded list': (em, i) =>
    em.find(Author, { createdAt: { $lt: new Date(Date.UTC(2021, i, 1)) }, id: { $in: [i, i + 1, i + 2] } }),
  'find with options unknown to the key': async (em, i) => [
    await em.find(Author, { id: i + 1 }, { marker: 1n } as Dictionary),
    await em.find(Author, { id: i + 1 }, { marker: new Date(0) } as Dictionary),
  ],
  'find by a padded list of a custom type': (em, i) =>
    em.find(Author, { code: { $in: ['code2', `code${i}`, 'code6'] } }),
  'find by custom type': (em, i) => em.find(Author, { code: `code${i + 1}` }),
  'find by custom type collapsing to null': (em, i) => em.find(Author, { code: i === 4 ? '' : `code${i + 1}` }),
  'find with limit and offset': (em, i) =>
    em.find(Author, { id: { $gt: i } }, { limit: 2 + (i % 2), offset: i + 1, orderBy: { name: 'asc' } }),
  'findAll with where': (em, i) => em.findAll(Author, { where: { id: { $gt: i } }, limit: 3 }),
  'find with zero and non-zero offset': (em, i) => em.find(Author, {}, { limit: 3, offset: i % 2 ? 0 : i }),
  'find with fields, exclude and populate': async (em, i) => [
    await em.find(Book, { id: { $gt: i * 10 } }, { fields: ['title', 'author.name'], limit: 3 }),
    await em.find(Author, { id: i + 1 }, { exclude: ['meta'], populate: ['books:ref'] }),
    await em.find(Book, { price: { $gt: i } }, { populate: ['author', 'publisher', 'tags'], strategy: 'select-in' }),
  ],
  'find with static filter': async (em, i) => [
    await em.find(Book, { author: i + 1 }),
    await em.find(Book, { author: i + 1 }, { filters: { softDelete: false } }),
    await em.find(Book, { author: i + 1 }, { filters: false }),
    await em.find(Author, { id: i + 1 }, { populate: ['books'], strategy: 'joined' }),
  ],
  'find with callback filter': (em, i) =>
    em.find(Book, { author: { $ne: null } }, { filters: { expensive: { min: i } } }),
  'find with async callback filter changing its shape': (em, i) =>
    em.find(Book, { id: { $gt: i } }, { filters: { cheap: { max: i } } }),
  'find with callback filter reading ambient state': (em, i) => {
    clock = 40 + i * 5;
    return em.find(Book, { id: { $gt: i } }, { filters: { recent: true } });
  },
  'find with callback filter on a joined relation': async (em, i) => [
    await em.find(
      Author,
      { id: { $gt: i } },
      { populate: ['books'], strategy: 'joined', filters: { expensive: { min: i } } },
    ),
    await em.find(Book, { id: { $gt: i } }, { populate: ['author.books'], filters: { expensive: { min: i } } }),
  ],
  'find with callback filter on a select-in relation': (em, i) =>
    em.find(
      Author,
      { id: { $gt: i } },
      { populate: ['books.tags'], strategy: 'select-in', filters: { expensive: { min: i } } },
    ),
  'findOne with callback filter': (em, i) =>
    em.findOne(Book, { id: { $gt: i } }, { filters: { expensive: { min: i } }, orderBy: { id: 'asc' } }),
  'count with callback filter': (em, i) => em.count(Book, { id: { $gt: i } }, { filters: { expensive: { min: i } } }),
  'findAndCount with paginated to-many join': (em, i) =>
    em.findAndCount(
      Author,
      { books: { price: { $gte: i } } },
      { populate: ['books'], strategy: 'joined', limit: 2, offset: i % 3, orderBy: { id: 'asc' } },
    ),
  count: async (em, i) => [
    await em.count(Author, { age: { $gte: 20 + i } }),
    await em.count(Book, { author: { name: `author ${i + 1}` }, tags: { id: (i % 3) + 1 } }),
    await em.count(Author),
  ],
};

const bypassed: Record<string, Scenario> = {
  'raw fragment as a key': (em, i) => em.find(Author, { [raw('lower(name)')]: `author ${i}` }),
  'raw fragment as a value': (em, i) => em.find(Author, { age: raw('? + 20', [i]) }),
  'callback filter reading the entity manager': (em, i) =>
    em.find(Book, { id: { $gt: i } }, { filters: { ownTitle: { title: ` ${i}` } } }),
  'callback filter without its arguments': (em, i) => em.find(Book, { id: { $gt: i } }, { filters: ['expensive'] }),
  '$in list over the size limit': (em, i) =>
    em.find(Author, { id: { $in: Array.from({ length: 600 }, (_, idx) => idx + i) } }),
  'long list that is not padded': (em, i) =>
    em.find(
      Author,
      Array.from({ length: 40 }, (_, idx) => idx + i),
    ),
  'function as a value': (em, i) => em.find(Author, { id: i, name: (() => 'author') as unknown as string }),
  'function in an unknown option': (em, i) => em.find(Author, { id: i }, { marker: () => i } as Dictionary),
  'limit that is not a number': (em, i) => em.find(Author, { id: { $gt: i } }, { limit: null as unknown as number }),
  'pessimistic lock': (em, i) =>
    em.transactional(() => em.findOne(Author, { id: i + 1 }, { lockMode: LockMode.PESSIMISTIC_WRITE })),
  'cursor pagination': (em, i) => em.findByCursor(Author, { first: 2 + (i % 2), orderBy: { id: 'asc' } }),
  'populateWhere infer': (em, i) =>
    em.find(Author, { books: { title: `book ${i + 1}/1` } }, { populate: ['books'], populateWhere: 'infer' }),
  'result cache': (em, i) => em.find(Author, { id: i + 1 }, { cache: 50 }),
  'regular expression': (em, i) => em.find(Author, { name: new RegExp(`author ${i}`) }),
};

describe('compiled query cache', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    cached.config.set('compiledQueryCache', { enabled: true, verify: true });

    for (const orm of [cached, plain]) {
      orm.config.set('loadStrategy', 'balanced');
    }
  });

  test.each(Object.keys(cacheable))('%s produces the same queries and hits the cache', async name => {
    await expect(run(cacheable[name])).resolves.toBeGreaterThan(0);
  });

  test.each(Object.keys(bypassed))('%s produces the same queries and bypasses the cache', async name => {
    await expect(run(bypassed[name])).resolves.toBe(0);
  });

  test('identity map lookups keep working on a cache hit', async () => {
    mockLogger(cached);
    const em = cached.em.fork();

    for (let i = 1; i <= 4; i++) {
      await cached.em.fork().findOne(Author, { id: i });
    }

    const a1 = await em.findOne(Author, { id: 5 });
    const mock = mockLogger(cached);
    const a2 = await em.findOne(Author, { id: 5 });
    expect(a2).toBe(a1);
    expect(mock).not.toHaveBeenCalled();
  });

  test('filters registered at runtime are not served from older entries', async () => {
    const scenario: Scenario = (em, i) => em.find(Author, { id: { $gt: i } });
    await expect(run(scenario)).resolves.toBeGreaterThan(0);

    const withFilter: Scenario = (em, i) => {
      em.addFilter({ name: 'adults', cond: { age: { $gte: 25 } }, entity: Author });
      return em.find(Author, { id: { $gt: i } });
    };
    await expect(run(withFilter)).resolves.toBeGreaterThan(0);
  });

  test('filter params are passed to the callback on every call', async () => {
    const scenario: Scenario = (em, i) => {
      em.addFilter({ name: 'minAge', cond: minAge, entity: Author });
      em.setFilterParams('minAge', { min: 21 + i });

      return em.find(Author, { active: true }, { populate: ['books'] });
    };
    await expect(run(scenario)).resolves.toBeGreaterThan(0);
  });

  test('filter callbacks on a joined relation run once per call on a cache hit', async () => {
    // verify mode compiles every hit again, which invokes the callbacks too
    cached.config.set('compiledQueryCache', { enabled: true, verify: false });
    let calls = 0;
    const cond = (args: Dictionary) => {
      calls++;
      return { price: { $gte: args.min } };
    };
    const find = (i: number) => {
      const em = cached.em.fork();
      em.addFilter({ name: 'counted', cond, entity: Book, default: false });
      em.setFilterParams('counted', { min: i });

      return em.find(Author, { id: { $gt: i } }, { populate: ['books'], strategy: 'joined', filters: ['counted'] });
    };

    // the fourth call records the compiled query, invoking the callbacks again
    for (let i = 0; i < 4; i++) {
      await find(i);
    }

    calls = 0;
    const bind = vi.spyOn(CompiledQuery.prototype, 'bind');

    for (let i = 4; i < 8; i++) {
      await find(i);
    }

    expect(bind).toHaveBeenCalledTimes(4);
    bind.mockRestore();
    expect(calls).toBe(4);
  });

  test('$in lists of similar sizes share the compiled query and keep their own SQL', async () => {
    const mock = mockLogger(cached);
    const sizes = [3, 4, 3, 4, 3, 4, 2];

    for (const size of sizes) {
      const ids = Array.from({ length: size }, (_, i) => i + 1);
      const authors = await cached.em.fork().find(Author, { id: { $in: ids }, name: { $ne: 'bucket' } });
      expect(authors.map(a => a.id)).toEqual(ids);
    }

    const lists = mock.mock.calls.map(call => / in \(([^)]*)\)/.exec(call[0])![1]);
    expect(lists).toEqual(['1, 2, 3', '1, 2, 3, 4', '1, 2, 3', '1, 2, 3, 4', '1, 2, 3', '1, 2, 3, 4', '1, 2']);
    // sizes 3 and 4 are one entry, size 2 is another one
    expect(cached.config.getCompiledQueryCache()!.size).toBe(2);
  });

  test('custom type mapping values to a constant of the query is not cached', async () => {
    // both `'yes'` and the placeholder convert to 1, the same value as the `limit 1` of `findOne()`
    await expect(
      run((em, i) => em.findOne(Author, { rank: i < 6 ? 'yes' : '' }, { orderBy: { id: 'asc' } })),
    ).resolves.toBe(0);
  });

  test('names containing the separators of the key do not share the compiled query', async () => {
    const scenario: Scenario = (em, i) =>
      em.find(Author, { meta: i % 2 ? { 'level:n,label': 'label 1' } : { level: i % 3, label: 'label 0' } } as any);
    await expect(run(scenario)).resolves.toBeGreaterThan(0);
  });

  test('changing the configuration drops the compiled queries', async () => {
    const scenario: Scenario = (em, i) => em.find(Book, { id: { $gt: i } }, { populate: ['author'], limit: 2 });
    await expect(run(scenario)).resolves.toBeGreaterThan(0);

    for (const orm of [cached, plain]) {
      orm.config.set('loadStrategy', 'select-in');
    }

    await expect(run(scenario)).resolves.toBeGreaterThan(0);
  });

  test('resetting an option drops the compiled queries', async () => {
    await run((em, i) => em.find(Book, { id: { $gt: i } }, { limit: 2 }));
    expect(cached.config.getCompiledQueryCache()!.size).toBeGreaterThan(0);
    cached.config.reset('loadStrategy');
    expect(cached.config.getCompiledQueryCache()!.size).toBe(0);
  });

  test.each(['limit', 'offset'])('%s values that change the shape of the query are not bound', async option => {
    const values = [2, 3, 4, 5, -1, 0, NaN, -5, 3];
    const scenario: Scenario = (em, i) =>
      em.find(
        Author,
        { id: { $gt: 0 } },
        { populate: ['books'], strategy: 'joined', limit: 4, [option]: values[i], orderBy: { id: 'asc' } },
      );
    await expect(run(scenario, values.length)).resolves.toBeGreaterThan(0);
  });

  test('custom type with a conversion that is not repeatable is not cached', async () => {
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');

    for (let i = 0; i < 6; i++) {
      await cached.em.fork().find(Author, { seq: `seq ${i}` });
    }

    expect(hits).not.toHaveBeenCalled();
  });

  test('one value converted by two custom types is not cached', () => {
    const { code, rank } = cached.getMetadata(Author).properties;
    const build = (...props: (typeof code)[]) => {
      const recording = new CompiledQueryRecording(['a'], { code: 'a' }, {});
      const sentinel = (recording.where as Dictionary).code;
      props.forEach(prop => recording.onConvert(sentinel, 'X', prop));
      Object.assign(recording.compilation, { count: 1, sql: 'select ?', params: ['A'], overrides: {} });

      return recording.build({ dry: true, count: 1, sql: 'select ?', params: ['X'] }, cached.em.getPlatform());
    };

    expect(build(code, code)).toBeInstanceOf(CompiledQuery);
    expect(build(code, rank)).toBeUndefined();
  });

  test('lists that are not rendered as plain values are not cached', () => {
    const build = (render: (placeholders: string[]) => string, reverse = false) => {
      const values = [1, 2, 3];
      const lists = [{ start: 0, length: 3, size: 4, values }];
      const recording = new CompiledQueryRecording([1, 2, 3, 3], { id: { $in: values } }, {}, lists);
      const sentinels = [...((recording.where as Dictionary).id.$in as number[])];
      const sql = (size: number) =>
        `select * from t where c = '\\\\?' and id in (${render(new Array(size).fill('?'))})`;
      Object.assign(recording.compilation, { count: 1, sql: sql(3), params: [1, 2, 3], overrides: {} });
      const params = reverse ? sentinels.reverse() : sentinels;

      return recording.build({ dry: true, count: 1, sql: sql(4), params }, cached.em.getPlatform());
    };

    const query = build(placeholders => placeholders.join(', '))!;
    expect(query).toBeInstanceOf(CompiledQuery);
    const params = [1, 2, 2, 2];
    expect(query.resolve([{ start: 0, length: 2, size: 4, values: [1, 2] }], params)).toBe(
      "select * from t where c = '\\\\?' and id in (?, ?)",
    );
    expect(params).toEqual([1, 2]);
    expect(build(placeholders => placeholders.map(p => `lower(${p})`).join(', '))).toBeUndefined();
    expect(build(placeholders => placeholders.join(', '), true)).toBeUndefined();
  });

  test('entries in use survive the eviction of older ones', async () => {
    cached.config.set('compiledQueryCache', { enabled: true, size: 4, verify: true });
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const used = () => cached.em.fork().find(Author, { id: 1 });
    const other = (i: number) =>
      cached.em.fork().find(Author, { ['id age name active balance born'.split(' ')[i]]: null });
    for (let i = 0; i < 4; i++) {
      await used();
    }

    for (let i = 0; i < 3; i++) {
      await other(i);
    }

    await used();

    for (let i = 3; i < 6; i++) {
      await other(i);
    }

    hits.mockClear();
    await used();
    expect(hits).toHaveBeenCalledTimes(1);
  });

  test('missing filter arguments are reported on a cache hit too', async () => {
    const find = (em: EntityManager) => em.find(Book, { id: { $gt: 20 } }, { filters: { expensive: true } });

    for (let i = 0; i < 4; i++) {
      const em = cached.em.fork();
      em.setFilterParams('expensive', { min: i });
      await find(em);
    }

    await expect(find(cached.em.fork())).rejects.toThrow(`No arguments provided for filter 'expensive'`);
  });

  test('entity manager with other filters than the context does not use the cache', async () => {
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const em = cached.em.fork({ useContext: true });
    em.addFilter({ name: 'adult', entity: Author, cond: { age: { $gte: 18 } } });

    for (let i = 0; i < 8; i++) {
      await RequestContext.create(cached.em.fork(), () => em.find(Author, { id: { $gt: i } }));
    }

    expect(hits).not.toHaveBeenCalled();
  });

  test('subclasses changing how the condition or the query is built are never served from the cache', async () => {
    let current = 1;
    let calls = 0;

    class CustomDriver extends SqliteDriver {
      override async find(entityName: any, where: any, options: any): Promise<any> {
        calls++;
        return super.find(entityName, { ...where, name: `tag ${current}` }, options);
      }
    }

    class CustomEntityManager extends SqlEntityManager {
      protected override async processWhere(entityName: any, where: any, options: any, type: any): Promise<any> {
        calls++;
        return super.processWhere(entityName, { ...where, name: `tag ${current}` }, options, type);
      }
    }

    class FindEntityManager extends SqlEntityManager {
      override async find(entityName: any, where: any, options?: any): Promise<any> {
        calls++;
        return super.find(entityName, { ...where, name: `tag ${current}` }, options);
      }
    }

    class BuilderDriver extends SqliteDriver {
      override createQueryBuilder(...args: any[]): any {
        const qb = (super.createQueryBuilder as any)(...args);
        calls++;
        const where = qb.where.bind(qb);
        qb.where = (cond: any, ...rest: any[]) => where({ ...cond, name: `tag ${current}` }, ...rest);

        return qb;
      }
    }

    const customs = [
      { driver: CustomDriver },
      { driver: BuilderDriver },
      { entityManager: CustomEntityManager },
      { entityManager: FindEntityManager },
    ];
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');

    for (const custom of customs) {
      const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:', ...custom } as Options);
      await orm.schema.create();
      await orm.em.fork().insertMany(
        Tag,
        [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
      );
      const names: string[] = [];
      calls = 0;

      for (let i = 0; i < 12; i++) {
        current = (i % 3) + 1;
        const tags = await orm.em.fork().find(Tag, { id: { $gt: 0 } });
        names.push(tags.map(tag => tag.name).join());
      }

      expect(names).toEqual(Array.from({ length: 12 }, (_, i) => `tag ${(i % 3) + 1}`));
      // no compilation with placeholder values ever reaches the custom code
      expect(calls).toBe(12);
      await orm.close(true);
    }

    expect(hits).not.toHaveBeenCalled();
  });

  test('SQL produced by formulas and custom types is checked before a compiled query is used', async () => {
    let factor = 1;
    let broken = false;

    class SuffixType extends Type<string, string> {
      override convertToJSValueSQL(key: string): string {
        return `${key} || '${factor}'`;
      }

      override getColumnType(): string {
        return 'text';
      }
    }

    const Thing = defineEntity({
      name: 'Thing',
      properties: {
        id: p.integer().primary(),
        label: p.type(SuffixType),
        scaled: p
          .integer()
          .formula(cols => {
            if (broken) {
              throw new Error('no factor');
            }

            return `${cols.id} * ${factor}`;
          })
          .persist(false),
      },
    });
    const orm = await MikroORM.init({ entities: [Thing], dbName: ':memory:', compiledQueryCache: { verify: true } });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Thing,
      [1, 2].map(id => ({ id, label: `l${id}` })),
    );
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const rows: string[] = [];

    for (let i = 0; i < 12; i++) {
      // stable for the first calls, so the shape gets recorded and served, then it changes
      factor = i < 8 ? 3 : i;
      const things = await orm.em.fork().find(Thing, { id: { $gt: 0 } }, { orderBy: { id: 'asc' } });
      rows.push(things.map(thing => `${thing.label}:${thing.scaled}`).join());
    }

    const expected = Array.from({ length: 12 }, (_, i) => (i < 8 ? 3 : i)).map(f => `l1${f}:${f},l2${f}:${2 * f}`);
    expect(rows).toEqual(expected);
    expect(hits.mock.calls.length).toBe(4);

    // user code that fails is reported the same way as without the compiled query
    factor = 3;

    for (let i = 0; i < 6; i++) {
      await orm.em.fork().find(Thing, { id: { $lt: 10 + i } });
    }

    expect(hits.mock.calls.length).toBe(6);
    broken = true;
    await expect(orm.em.fork().find(Thing, { id: { $lt: 20 } })).rejects.toThrow('no factor');
    await orm.close(true);
  });

  test('result cache enabled in place and an empty cache option do not break compiled queries', async () => {
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
    await orm.schema.create();
    await orm.em.fork().insertMany(Tag, [{ id: 1, name: 'tag 1' }]);
    const find = () => orm.em.fork().find(Tag, { name: { $ne: 'x' } });

    for (let i = 0; i < 6; i++) {
      await expect(find()).resolves.toHaveLength(1);
    }

    orm.config.get('resultCache').global = 1000;
    await expect(find()).resolves.toHaveLength(1);
    orm.config.get('resultCache').global = false;
    orm.config.set('compiledQueryCache', undefined as never);
    await expect(find()).resolves.toHaveLength(1);
    await orm.close(true);
  });

  test('SQL of formulas and custom types used only in collection operator sub-queries is checked too', async () => {
    let factor = 1;

    class DividedType extends Type<number, number> {
      override convertToJSValueSQL(key: string): string {
        return `${key} / ${factor}`;
      }

      override getColumnType(): string {
        return 'integer';
      }
    }

    const Shelf = defineEntity({
      name: 'Shelf',
      properties: {
        id: p.integer().primary(),
        items: () => p.oneToMany(Item).mappedBy('shelf'),
      },
    });
    const Item = defineEntity({
      name: 'Item',
      properties: {
        id: p.integer().primary(),
        price: p.integer(),
        weight: p.type(DividedType),
        taxed: p
          .integer()
          .formula(alias => `${alias}.price * ${factor}`)
          .persist(false),
        shelf: () => p.manyToOne(Shelf),
      },
    });
    const orm = await MikroORM.init({
      entities: [Shelf, Item],
      dbName: ':memory:',
      compiledQueryCache: { verify: true },
    });
    await orm.schema.create();
    await orm.em.fork().insertMany(Shelf, [{ id: 1 }, { id: 2 }]);
    await orm.em.fork().insertMany(Item, [
      { id: 1, price: 10, weight: 10, shelf: 1 },
      { id: 2, price: 30, weight: 30, shelf: 2 },
    ]);
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const rows: string[] = [];

    for (let i = 0; i < 10; i++) {
      // stable for the first calls, so the shapes get recorded and served, then it changes
      factor = i < 8 ? 1 : 3;
      const em = orm.em.fork();
      const some = await em.find(Shelf, { items: { $some: { taxed: { $gt: 20 } } } }, { orderBy: { id: 'asc' } });
      const none = await em.count(Shelf, { items: { $none: { weight: { $gt: 5 } } } });
      rows.push(`${some.map(shelf => shelf.id).join()} / ${none}`);
    }

    expect(rows).toEqual([...Array.from({ length: 8 }, () => '2 / 0'), '1,2 / 1', '1,2 / 1']);
    expect(hits.mock.calls.length).toBe(8);
    await orm.close(true);
  });

  test('filters added to and removed from the configuration in place apply to compiled queries', async () => {
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Tag,
      [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
    );
    const filters = orm.config.get('filters');
    const find = async () => (await orm.em.fork().find(Tag, { id: { $gt: 0 } })).map(tag => tag.id).join();
    const ids: string[] = [];

    for (let i = 0; i < 6; i++) {
      ids.push(await find());
    }

    filters.first = { name: 'first', cond: { id: 1 }, default: true };
    ids.push(await find());
    delete filters.first;
    filters.second = { name: 'second', cond: { id: 2 }, default: true };
    ids.push(await find());
    delete filters.second;
    ids.push(await find());

    expect(ids).toEqual([...Array.from({ length: 6 }, () => '1,2,3'), '1', '2', '1,2,3']);
    await orm.close(true);
  });

  test('a callback filter of the configuration replaced in place applies to compiled queries', async () => {
    const orm = await MikroORM.init({
      entities: [Tag],
      dbName: ':memory:',
      filters: { scope: { name: 'scope', entity: ['Tag'], cond: () => ({ id: { $lte: 1 } }) } },
    });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Tag,
      [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
    );
    const find = async () => (await orm.em.fork().find(Tag, { name: { $ne: 'x' } })).map(tag => tag.id).join();
    const ids: string[] = [];

    for (let i = 0; i < 6; i++) {
      ids.push(await find());
    }

    orm.config.get('filters').scope = {
      name: 'scope',
      entity: ['Tag'],
      cond: () => ({ id: { $lte: 2 } }),
      default: true,
    };
    ids.push(await find());

    expect(ids).toEqual([...Array.from({ length: 6 }, () => '1'), '1,2']);
    await orm.close(true);
  });

  test('filter callbacks reading the entity manager are never invoked for a compilation', async () => {
    const queries: number[][] = [];

    for (const enabled of [true, false]) {
      let calls = 0;
      const orm = await MikroORM.init({
        entities: [Tag],
        dbName: ':memory:',
        compiledQueryCache: { enabled, verify: false },
        filters: {
          first: {
            name: 'first',
            entity: ['Tag'],
            args: false,
            cond: async (args: Dictionary, type: string, em: EntityManager) => {
              calls++;
              return { id: { $gte: (await em.findOneOrFail(Tag, { name: 'tag 1' }, { filters: false })).id } };
            },
          },
        },
      });
      await orm.schema.create();
      await orm.em.fork().insertMany(Tag, [{ id: 1, name: 'tag 1' }]);
      const mock = mockLogger(orm);
      const counts: number[] = [];

      // the callback queries on the connection of the transaction, another one is never available here
      await orm.em.fork().transactional(async em => {
        for (let i = 0; i < 6; i++) {
          em.clear();
          mock.mockClear();
          calls = 0;
          await em.find(Tag, { name: { $ne: `tag ${i + 2}` } });
          counts.push(mock.mock.calls.length, calls);
        }
      });

      queries.push(counts);
      await orm.close(true);
    }

    expect(queries[0]).toEqual(queries[1]);
  });

  test('array values are converted for every call of a compiled query', async () => {
    const Post = defineEntity({
      name: 'Post',
      properties: { id: p.integer().primary(), tags: p.array() },
    });
    const rows: number[][][] = [];

    for (const enabled of [true, false]) {
      const orm = await MikroORM.init({ entities: [Post], dbName: ':memory:', compiledQueryCache: { enabled } });
      await orm.schema.create();
      const tags = [['x'], ['a,b'], ['a', 'b'], [''], []];
      await orm.em.fork().insertMany(
        Post,
        tags.map((tags, idx) => ({ id: idx + 1, tags })),
      );
      const found: number[][] = [];

      for (const value of [['x'], ['x'], ['x'], ['x'], ['x'], ['a,b'], [''], ['a', 'b']]) {
        const posts = await orm.em.fork().find(Post, { tags: { $eq: value } });
        found.push(posts.map(post => post.id));
      }

      rows.push(found);
      await orm.close(true);
    }

    expect(rows[0]).toEqual(rows[1]);
    expect(rows[1].slice(4)).toEqual([[1], [2], [4], [3]]);
  });

  test('custom type turning a list into one value is not bound as a constant', async () => {
    const flags: Dictionary<number> = { read: 1, write: 2 };

    class FlagsType extends Type<string[], number> {
      override convertToDatabaseValue(value: string[]): number {
        return value.reduce((mask, flag) => mask | (flags[flag] ?? 0), 0);
      }

      override convertToJSValue(value: number | string[]): string[] {
        return Array.isArray(value) ? value : Object.keys(flags).filter(flag => value & flags[flag]);
      }

      override getColumnType(): string {
        return 'int';
      }
    }

    const Account = defineEntity({
      name: 'Account',
      properties: { id: p.integer().primary(), flags: p.type(FlagsType) },
    });
    const orm = await MikroORM.init({ entities: [Account], dbName: ':memory:' });
    await orm.schema.create();
    await orm.em.fork().insertMany(Account, [
      { id: 1, flags: ['read'] },
      { id: 2, flags: ['write'] },
    ]);
    const found: number[][] = [];

    // unknown flags map to the same value as the placeholders the fourth call is recorded with
    for (const flag of ['x', 'x', 'x', 'x', 'read', 'write']) {
      const accounts = await orm.em.fork().find(Account, { flags: { $eq: [flag] } });
      found.push(accounts.map(account => account.id));
    }

    expect(found).toEqual([[], [], [], [], [1], [2]]);
    await orm.close(true);
  });

  test('filter callbacks reading the entity manager or the options are found regardless of their signature', async () => {
    const rows: string[][] = [];

    for (const enabled of [true, false]) {
      const orm = await MikroORM.init({
        entities: [Tag],
        dbName: ':memory:',
        compiledQueryCache: { enabled },
        filters: {
          counted: {
            name: 'counted',
            entity: ['Tag'],
            cond: async (args = {}, type: string, em: EntityManager) => ({
              id: { $lte: await em.count(Tag, {}, { filters: false }) },
            }),
          },
          limited: {
            name: 'limited',
            entity: ['Tag'],
            cond: (...args: any[]) => ({ id: { $gt: args[3].limit - 10 } }),
          },
          inspected: {
            name: 'inspected',
            entity: ['Tag'],
            cond: (...args: any[]) => ('limit' in args[3] ? { id: { $lt: 90 + Object.keys(args[3]).length } } : {}),
          },
          pattern: { name: 'pattern', entity: ['Tag'], cond: () => ({ name: /tag/ }) },
        },
      });
      await orm.schema.create();
      await orm.em.fork().insertMany(
        Tag,
        [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
      );
      const found: string[] = [];

      // the callback queries on the connection of the transaction, another one is never available here
      await orm.em.fork().transactional(async em => {
        for (let i = 0; i < 8; i++) {
          em.clear();
          const tags = await em.find(Tag, { name: { $ne: `x${i}` } }, { limit: 10 + (i % 2) });
          found.push(tags.map(tag => tag.id).join());
        }
      });

      rows.push(found);
      await orm.close(true);
    }

    expect(rows[0]).toEqual(rows[1]);
    expect(rows[1].slice(0, 2)).toEqual(['1,2,3', '2,3']);
  });

  test('option values that cannot be described do not break the call', async () => {
    const cyclic: Dictionary = { name: 'cyclic' };
    cyclic.self = cyclic;
    const authors = await cached.em.fork().find(Author, { id: 1 }, { custom: cyclic } as Dictionary);
    expect(authors).toHaveLength(1);
  });

  test('findAndCount starts its queries the same way as before when the cache is disabled', async () => {
    const orm = await MikroORM.init({
      entities: [Tag],
      dbName: ':memory:',
      compiledQueryCache: { enabled: false },
      filters: {
        slow: {
          name: 'slow',
          entity: ['Tag'],
          cond: async () => {
            await new Promise(resolve => setTimeout(resolve, 1));
            return { id: { $gt: 0 } };
          },
        },
      },
    });
    await orm.schema.create();
    const mock = mockLogger(orm);
    await orm.em.fork().findAndCount(Tag, { name: { $ne: 'x' } });
    const order = mock.mock.calls.map(call => (call[0].includes('count(*)') ? 'count' : 'select'));
    expect(order).toEqual(['select', 'count']);
    await orm.close(true);
  });

  test('values of filter conditions that are not plain data are left alone', async () => {
    const Owner = defineEntity({
      name: 'Owner',
      properties: { id: p.integer().primary(), key: p.blob(), name: p.string() },
      filters: { keyed: { name: 'keyed', cond: { key: Buffer.from('owner-key-000001') }, default: true } },
    });
    const Item = defineEntity({
      name: 'Item',
      properties: { id: p.integer().primary(), qty: p.integer(), owner: () => p.manyToOne(Owner) },
    });
    const orm = await MikroORM.init({
      entities: [Owner, Item],
      dbName: ':memory:',
      filters: {
        owned: {
          name: 'owned',
          entity: ['Owner'],
          cond: (args: Dictionary, type: string, em: SqlEntityManager) => ({
            id: {
              $in: em
                .createQueryBuilder(Item, 'i')
                .select('i.owner')
                .where({ qty: { $gte: 0 } }),
            },
          }),
          args: false,
        },
      },
    });
    await orm.schema.create();
    await orm.em.fork().insertMany(Owner, [{ id: 1, key: Buffer.from('owner-key-000001'), name: 'owner' }]);
    await orm.em.fork().insertMany(
      Item,
      [1, 2, 3].map(id => ({ id, qty: id, owner: 1 })),
    );

    for (let i = 0; i < 8; i++) {
      await expect(orm.em.fork().find(Item, { qty: { $lte: i } })).resolves.toHaveLength(Math.min(i, 3));
      await expect(orm.em.fork().count(Item, { qty: { $lte: i } })).resolves.toBe(Math.min(i, 3));
    }

    expect(Object.isFrozen(orm.em.getDriver())).toBe(false);
    expect(Object.isFrozen(orm.config)).toBe(false);
    await orm.close(true);
  });

  test('filter callbacks returning another shape than the compiled one are invoked once per call', async () => {
    const invocations: number[][] = [];

    for (const enabled of [true, false]) {
      let calls = 0;
      let size = 2;
      const orm = await MikroORM.init({
        entities: [Tag],
        dbName: ':memory:',
        compiledQueryCache: { enabled, verify: false },
        filters: {
          listed: {
            name: 'listed',
            entity: ['Tag'],
            args: false,
            cond: async () => {
              calls++;
              return { id: { $in: Array.from({ length: size }, (_, i) => i + 1) } };
            },
          },
        },
      });
      await orm.schema.create();
      const counts: number[] = [];

      for (let i = 0; i < 12; i++) {
        const before = calls;
        // the shape gets compiled for a list of two items first
        size = i < 6 ? 2 : (i % 3) + 1;
        await orm.em.fork().find(Tag, { name: { $ne: `x${i}` } });
        counts.push(calls - before);
      }

      invocations.push(counts);
      await orm.close(true);
    }

    // the call recording the query compiles it two more times
    expect(invocations[0].filter((_, i) => i !== 3)).toEqual(invocations[1].filter((_, i) => i !== 3));
  });

  test('compiled queries do not share the populate hints of the call they were recorded for', async () => {
    const books: number[][] = [];

    for (const orm of [cached, plain]) {
      const shared = { books: { orderBy: { id: 'asc' as 'asc' | 'desc' } } };
      const find = async (populateHints: typeof shared) => {
        const [author] = await orm.em.fork().find(Author, { id: 3 }, { populate: ['books'], populateHints });
        return author.books.getItems().map(book => book.id);
      };

      for (let i = 0; i < 6; i++) {
        await find(shared);
      }

      shared.books.orderBy.id = 'desc';
      books.push(await find({ books: { orderBy: { id: 'asc' } } }));
    }

    expect(books[0]).toEqual(books[1]);
  });

  test('the env var enabling the verify mode can be set to a falsy value', async () => {
    const env = process.env.MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY;
    const verify: boolean[] = [];

    for (const value of ['1', 'false', '0']) {
      process.env.MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY = value;
      const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
      verify.push(orm.config.getCompiledQueryCache()!.verify);
      await orm.close(true);
    }

    if (env === undefined) {
      delete process.env.MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY;
    } else {
      process.env.MIKRO_ORM_COMPILED_QUERY_CACHE_VERIFY = env;
    }

    expect(verify).toEqual([true, false, false]);
  });

  test('the cache can be switched by a plain boolean', async () => {
    for (const enabled of [true, false]) {
      const orm = await MikroORM.init({
        entities: [Tag],
        dbName: ':memory:',
        compiledQueryCache: enabled,
      } as Dictionary);
      expect(!!orm.config.getCompiledQueryCache()).toBe(enabled);
      await orm.close(true);
    }
  });

  test('filter callbacks are invoked on their filter for compiled queries too', async () => {
    const scoped = {
      name: 'scoped',
      entity: ['Tag'],
      max: 2,
      cond(this: { max: number }) {
        return { id: { $lte: this.max } };
      },
      args: false,
    };
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:', filters: { scoped } });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Tag,
      [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
    );
    const local = { ...scoped, name: 'local', max: 1 };

    for (let i = 0; i < 8; i++) {
      await expect(orm.em.fork().find(Tag, { name: { $ne: `x${i}` } })).resolves.toHaveLength(2);
      const em = orm.em.fork();
      em.addFilter(local as any);
      await expect(em.find(Tag, { name: { $ne: `y${i}` } })).resolves.toHaveLength(1);
    }

    await orm.close(true);
  });

  test('query hooks patched after a query was compiled are not skipped', async () => {
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Tag,
      [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
    );
    const find = (em: EntityManager, i: number) => em.find(Tag, { name: { $ne: `x${i}` } });

    for (let i = 0; i < 6; i++) {
      await expect(find(orm.em.fork(), i)).resolves.toHaveLength(3);
    }

    const em = orm.em.fork() as Dictionary;
    const processWhere = em.processWhere.bind(em);
    em.processWhere = async (...args: unknown[]) => ({ $and: [await processWhere(...args), { id: { $gt: 1 } }] });
    await expect(find(em as EntityManager, 6)).resolves.toHaveLength(2);

    const driver = orm.em.getDriver() as Dictionary;
    const driverFind = driver.find.bind(driver);
    driver.find = (entityName: unknown, where: Dictionary, options: unknown) => {
      return driverFind(entityName, { $and: [where, { id: { $gt: 2 } }] }, options);
    };
    await expect(find(orm.em.fork(), 7)).resolves.toHaveLength(1);
    await orm.close(true);
  });

  test('query hooks patched on a prototype or on the driver are never served from the cache', async () => {
    let current = 1;
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const run = async (patch: (orm: MikroORM) => () => void) => {
      const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
      await orm.schema.create();
      await orm.em.fork().insertMany(
        Tag,
        [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
      );
      const restore = patch(orm);
      const names: string[] = [];

      try {
        for (let i = 0; i < 12; i++) {
          current = (i % 3) + 1;
          const tags = await orm.em.fork().find(Tag, { id: { $gt: 0 } });
          names.push(tags.map(tag => tag.name).join());
        }
      } finally {
        restore();
      }

      expect(names).toEqual(Array.from({ length: 12 }, (_, i) => `tag ${(i % 3) + 1}`));
      await orm.close(true);
    };

    await run(() => {
      const proto = SqlEntityManager.prototype as Dictionary;
      const processWhere = proto.processWhere;
      proto.processWhere = function (entityName: unknown, where: Dictionary, ...rest: unknown[]) {
        return processWhere.call(this, entityName, { ...where, name: `tag ${current}` }, ...rest);
      };

      return () => delete proto.processWhere;
    });
    await run(orm => {
      const driver = orm.em.getDriver() as Dictionary;
      const createQueryBuilder = driver.createQueryBuilder.bind(driver);
      driver.createQueryBuilder = (...args: unknown[]) => {
        const qb = createQueryBuilder(...args);
        const where = qb.where.bind(qb);
        qb.where = (cond: Dictionary, ...rest: unknown[]) => where({ ...cond, name: `tag ${current}` }, ...rest);

        return qb;
      };

      return () => delete driver.createQueryBuilder;
    });
    expect(hits).not.toHaveBeenCalled();
  });

  test('a query is compiled again when user code keeps producing other SQL', async () => {
    let factor = 3;
    const Thing = defineEntity({
      name: 'Thing',
      properties: {
        id: p.integer().primary(),
        scaled: p
          .integer()
          .formula(cols => `${cols.id} * ${factor}`)
          .persist(false),
      },
    });
    const orm = await MikroORM.init({ entities: [Thing], dbName: ':memory:', compiledQueryCache: { verify: false } });
    await orm.schema.create();
    await orm.em.fork().insertMany(Thing, [{ id: 1 }, { id: 2 }]);
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');
    const scaled: number[] = [];

    for (let i = 0; i < 40; i++) {
      factor = i < 6 ? 3 : 5;
      const [thing] = await orm.em.fork().find(Thing, { id: { $gt: 1 } });
      scaled.push(thing.scaled);
    }

    expect(scaled).toEqual(Array.from({ length: 40 }, (_, i) => (i < 6 ? 6 : 10)));
    // two hits before the formula changed, the rest once it was recorded again
    expect(hits.mock.calls.length).toBeGreaterThan(10);
    await orm.close(true);
  });

  test('a condition that throws while it is read does not affect later calls', async () => {
    const where = {
      get name(): string {
        throw new Error('broken condition');
      },
    };

    for (const orm of [cached, plain]) {
      await expect(orm.em.fork().count(Author, where)).rejects.toThrow('broken condition');
    }

    const scenario: Scenario = (em, i) => em.find(Author, { id: { $in: [i, i + 1, i + 2] }, age: { $ne: 99 } });
    await expect(run(scenario)).resolves.toBe(12);
  });

  test('findAndCount runs its queries in the same order with compiled queries', async () => {
    const orders: string[][] = [];

    for (const enabled of [true, false]) {
      // verifying compiles every served query once more, which delays it
      const compiledQueryCache = { enabled, verify: false };
      const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:', compiledQueryCache });
      await orm.schema.create();
      await orm.em.fork().insertMany(Tag, [{ id: 1, name: 'tag 1' }]);
      const mock = mockLogger(orm);
      const order: string[] = [];

      // the select of the second shape gets compiled on its own, before its count
      for (let i = 0; i < 6; i++) {
        await orm.em.fork().find(Tag, { id: { $lt: 9 } }, { limit: 5, flushMode: 'commit' });
      }

      mock.mockClear();

      for (let i = 0; i < 10; i++) {
        await orm.em.fork().findAndCount(Tag, i < 2 ? { id: { $lt: 9 } } : { id: { $gt: 0 } }, { limit: 5 });
        order.push(
          mock.mock.calls
            .splice(0)
            .map(call => (call[0].includes('count(*)') ? 'count' : 'select'))
            .join(),
        );
      }

      orders.push(order);
      await orm.close(true);
    }

    expect(orders[0]).toEqual(orders[1]);
  });

  test('question marks in column names are resolved in compiled queries without parameters', async () => {
    const Thing = defineEntity({
      name: 'Thing',
      properties: {
        id: p.integer().primary(),
        ok: p.string().fieldName('ok?').nullable(),
      },
    });
    const results: string[][] = [];

    for (const enabled of [true, false]) {
      const orm = await MikroORM.init({ entities: [Thing], dbName: ':memory:', compiledQueryCache: { enabled } });
      await orm.schema.create();
      await orm.em.fork().insertMany(
        Thing,
        [1, 2, 3].map(id => ({ id, ok: `v${4 - id}` })),
      );
      const rows: string[] = [];

      for (let i = 0; i < 8; i++) {
        const em = orm.em.fork();
        const things = await em.find(Thing, {}, { orderBy: { ok: 'asc' } });
        const count = await em.count(Thing, { ok: { $ne: null } });
        rows.push(`${things.map(thing => thing.id).join()} / ${count}`);
      }

      results.push(rows);
      await orm.close(true);
    }

    expect(results[0]).toEqual(results[1]);
    expect(results[0][7]).toBe('3,2,1 / 3');
  });

  test('filters inherited from the calling entity manager do not keep the context from using the cache', async () => {
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:', compiledQueryCache: { verify: true } });
    await orm.schema.create();
    await orm.em.fork().insertMany(
      Tag,
      [1, 2, 3].map(id => ({ id, name: `tag ${id}` })),
    );
    orm.em.addFilter({ name: 'low', entity: Tag, cond: { id: { $lte: 2 } } });
    const hits = vi.spyOn(QueryBuilder.prototype, 'executeCompiled');

    await RequestContext.create(orm.em, async () => {
      for (let i = 0; i < 6; i++) {
        const tags = await orm.em.find(Tag, { name: { $ne: `tag ${i + 5}` } }, { orderBy: { id: 'asc' } });
        expect(tags.map(tag => tag.id)).toEqual([1, 2]);
        orm.em.clear();
      }
    });

    expect(hits).toHaveBeenCalledTimes(2);
    await orm.close(true);
  });

  test('filters of the calling entity manager are used for joined relations on a cache hit too', async () => {
    const results: string[][] = [];

    for (const enabled of [true, false]) {
      const orm = await init(enabled);
      orm.em.addFilter({ name: 'visible', entity: Book, cond: () => ({ id: { $lt: 1000 } }) });
      const books: string[] = [];

      await RequestContext.create(orm.em, async () => {
        orm.em.addFilter({ name: 'visible', entity: Book, cond: () => ({ id: { $lt: 25 } }) });

        for (let i = 0; i < 12; i++) {
          const authors = await orm.em.find(Author, { id: { $lte: 3 } }, { populate: ['books'], strategy: 'joined' });
          books.push(authors.map(author => author.books.getIdentifiers().join()).join(' | '));
          orm.em.clear();
        }
      });

      results.push(books);
      await orm.close(true);
    }

    expect(results[0]).toEqual(results[1]);
  });

  test('the cache can be skipped for a single call', async () => {
    const scenario: Scenario = async (em, i) => [
      await em.find(
        Author,
        { id: { $gt: i } },
        { compiledQueryCache: false, populate: ['books'], strategy: 'select-in' },
      ),
      await em.findOne(Author, { name: `author ${i + 1}` }, { compiledQueryCache: false }),
      await em.count(Author, { id: { $gt: i } }, { compiledQueryCache: false }),
    ];
    await expect(run(scenario)).resolves.toBe(0);
    expect(cached.config.getCompiledQueryCache()!.size).toBe(0);
    // the option is not part of the shape, so calls with and without it share the compiled query
    const shared: Scenario = (em, i) => em.find(Author, { id: { $lt: i } }, { compiledQueryCache: i % 2 === 0 });
    await expect(run(shared, 16)).resolves.toBe(4);
  });

  test('compiled queries do not keep the entity manager of the call they were recorded for', async () => {
    setFlagsFromString('--expose-gc');
    const gc = runInNewContext('gc') as () => void;
    const alive: number[] = [];

    for (const orm of [cached, plain]) {
      const refs: WeakRef<object>[] = [];

      for (let i = 0; i < 12; i++) {
        const em = orm.em.fork();
        // the sub-queries of collection operators are query builders of their own
        const where = i % 2 ? { id: { $gt: i } } : { books: { $some: { price: { $gt: i } } } };
        await em.find(Author, { ...where, name: { $ne: 'retained' } }, { populate: ['books'] });
        refs.push(new WeakRef(em));
      }

      await new Promise(resolve => setTimeout(resolve, 10));
      gc();
      await new Promise(resolve => setTimeout(resolve, 10));
      gc();
      alive.push(refs.filter(ref => ref.deref()).length);
    }

    // the most recent call can still be referenced by the runtime, with or without the cache
    expect(alive[0]).toBeLessThan(2);
    expect(alive[1]).toBeLessThan(2);
  });

  test('static filter conditions the key cannot describe never share a compiled query', async () => {
    const scenario: Scenario = (em, i) => {
      em.addFilter({ name: 'named', entity: Author, cond: { name: new RegExp(`author ${(i % 3) + 1}`) } });
      return em.find(Author, { id: { $gt: 0 } });
    };
    await expect(run(scenario)).resolves.toBe(0);
  });

  test('filter of the configuration wins over the one registered per entity manager on a cache hit', async () => {
    const results: number[][][] = [];

    for (const enabled of [true, false]) {
      const orm = await MikroORM.init({
        entities: [Tag],
        dbName: ':memory:',
        compiledQueryCache: { enabled },
        filters: { scope: { name: 'scope', entity: ['Tag'], cond: () => ({ id: { $lte: 2 } }) } },
      });
      await orm.schema.create();
      await orm.em.fork().insertMany(
        Tag,
        [1, 2, 3, 4].map(id => ({ id, name: `tag ${id}` })),
      );
      const ids: number[][] = [];

      for (let i = 0; i < 5; i++) {
        const em = orm.em.fork();
        em.addFilter({ name: 'scope', entity: Tag, cond: () => ({ id: { $gte: 3 + i } }) });
        ids.push((await em.find(Tag, { name: { $ne: 'x' } }, { orderBy: { id: 'asc' } })).map(tag => tag.id));
      }

      results.push(ids);
      await orm.close(true);
    }

    expect(results[0]).toEqual(results[1]);
    expect(results[0][4]).toEqual([1, 2]);
  });

  test('errors of a compiled query are converted to driver exceptions', async () => {
    const orm = await MikroORM.init({ entities: [Tag], dbName: ':memory:' });
    await orm.schema.create();

    for (let i = 0; i < 5; i++) {
      await orm.em.fork().find(Tag, { id: i });
    }

    await orm.em.execute('drop table tag');
    await expect(orm.em.fork().find(Tag, { id: 1 })).rejects.toThrow(TableNotFoundException);
    await orm.close(true);
  });

  test('verify mode reports a compiled query that differs from the regular one', async () => {
    cached.config.set('compiledQueryCache', { enabled: true, verify: true });
    const find = (i: number) => cached.em.fork().find(Tag, { id: i });
    for (let i = 1; i <= 4; i++) {
      await find(i);
    }

    vi.spyOn(CompiledQuery.prototype, 'bind').mockReturnValue([100]);
    await expect(find(5)).rejects.toThrow('Compiled query cache mismatch in find(Tag)');
  });

  test('the internals of the cache are not exported', () => {
    // the drivers re-export kysely too, which has its own `CompiledQuery`
    expect(sqlite).not.toHaveProperty('CompiledQuery');
    expect(sqlite).not.toHaveProperty('CompiledQueryCache');
  });

  test('compiled queries do not keep the logger context of the call they were recorded for', async () => {
    const qbs: QueryBuilder<any>[] = [];
    const setCompilation = QueryBuilder.prototype.setCompilation;
    vi.spyOn(QueryBuilder.prototype, 'setCompilation').mockImplementation(function (this: QueryBuilder<any>, c) {
      if (c?.dry) {
        qbs.push(this);
      }

      setCompilation.call(this, c);
    });
    cached.config.set('compiledQueryCache', { enabled: true, verify: false });
    const user = { name: 'request scoped' };

    for (let i = 0; i < 5; i++) {
      await cached.em.fork({ loggerContext: { user } }).find(Author, { id: i, name: { $ne: 'logger context' } });
    }

    expect(qbs).toHaveLength(1);
    expect(qbs[0].getLoggerContext()).not.toHaveProperty('user');
  });

  test('verify mode compiles every cached query again', async () => {
    cached.config.set('compiledQueryCache', { enabled: true, size: 10, verify: true });
    await expect(run((em, i) => em.findAndCount(Author, { id: { $gte: i } }, { limit: 3 }))).resolves.toBeGreaterThan(
      0,
    );
    const cache = cached.config.getCompiledQueryCache()!;
    expect(cache.verify).toBe(true);

    // the oldest shapes are evicted once the cache is full
    for (let i = 1; i <= 30; i++) {
      await cached.em.fork().find(Author, { $or: Array.from({ length: i }, (_, id) => ({ id })) });
    }

    expect(cache.size).toBe(10);
  });
});
