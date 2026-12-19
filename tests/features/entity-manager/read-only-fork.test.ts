import { FlushMode, MikroORM, RequestContext, ValidationError, defineEntity, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author).ref(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Author, Book],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  await orm.em.fork().insert(Author, { id: 1, name: 'a1' });
  await orm.em.fork().insert(Book, { id: 1, title: 'b1', author: 1 });
});

afterAll(async () => {
  await orm.close(true);
});

const error = /You cannot call em\.flush\(\) on a read-only EntityManager/;

test('flush throws and nothing is written', async () => {
  const em = orm.em.fork({ readOnly: true });
  const author = await em.findOneOrFail(Author, 1);
  author.name = 'changed';
  em.persist(em.create(Author, { id: 2, name: 'a2' }));
  em.remove(await em.findOneOrFail(Book, 1));

  const mock = mockLogger(orm);
  await expect(em.flush()).rejects.toThrow(ValidationError);
  await expect(em.flush()).rejects.toThrow(error);
  expect(mock).not.toHaveBeenCalled();

  const check = orm.em.fork();
  expect(await check.findOneOrFail(Author, 1)).toMatchObject({ name: 'a1' });
  expect(await check.count(Author)).toBe(1);
  expect(await check.count(Book)).toBe(1);
});

test('flush throws even without changes', async () => {
  const em = orm.em.fork({ readOnly: true });
  await expect(em.flush()).rejects.toThrow(error);
});

test('queries do not auto-flush', async () => {
  const em = orm.em.fork({ readOnly: true });
  const author = await em.findOneOrFail(Author, 1);
  author.name = 'changed';
  em.persist(em.create(Author, { id: 2, name: 'a2' }));

  const mock = mockLogger(orm);
  const authors = await em.find(Author, {});
  expect(authors).toHaveLength(1);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(mock.mock.calls[0][0]).toMatch('select `a0`.* from `author` as `a0`');
});

test('flush mode is set to commit, overriding the parent and the `flushMode` option', async () => {
  const parent = orm.em.fork({ flushMode: FlushMode.ALWAYS });
  const forks = [parent.fork({ readOnly: true }), orm.em.fork({ readOnly: true, flushMode: 'always' })];

  for (const em of forks) {
    const author = await em.findOneOrFail(Author, 1);
    author.name = 'changed';
    await expect(em.find(Author, {})).resolves.toHaveLength(1);
  }

  // an explicit per-query flush mode is still honoured, so it hits the read-only check
  await expect(forks[0].find(Author, {}, { flushMode: 'always' })).rejects.toThrow(error);
});

test('child forks inherit the flag, unless they opt out', async () => {
  const em = orm.em.fork({ readOnly: true });
  await expect(em.fork().flush()).rejects.toThrow(error);
  await expect(em.fork().fork({ clear: false }).flush()).rejects.toThrow(error);

  const writable = em.fork({ readOnly: false });
  writable.create(Author, { id: 2, name: 'a2' });
  await writable.flush();
  expect(await orm.em.fork().count(Author)).toBe(2);

  // regular forks stay writable
  const regular = orm.em.fork();
  regular.create(Author, { id: 3, name: 'a3' });
  await regular.flush();
  expect(await orm.em.fork().count(Author)).toBe(3);
});

test('transactional() and commit() throw', async () => {
  const em = orm.em.fork({ readOnly: true });
  const cb = vi.fn(async (trx: typeof em) => {
    trx.create(Author, { id: 2, name: 'a2' });
    return trx.count(Author);
  });

  await expect(em.transactional(cb)).rejects.toThrow(error);
  expect(cb).toHaveBeenCalledTimes(1);

  await em.begin();
  em.create(Author, { id: 3, name: 'a3' });
  await expect(em.commit()).rejects.toThrow(error);
  await em.rollback();

  // with disabled transactions, `transactional()` only runs the callback without flushing
  const noTrx = orm.em.fork({ readOnly: true, disableTransactions: true });
  await expect(noTrx.transactional(trx => trx.count(Author))).resolves.toBe(1);

  expect(await orm.em.fork().count(Author)).toBe(1);
});

test('works via RequestContext', async () => {
  await RequestContext.create(
    orm.em,
    async () => {
      const author = await orm.em.findOneOrFail(Author, 1);
      author.name = 'changed';
      await expect(orm.em.flush()).rejects.toThrow(error);
      // forks are created from the current context, so they are read-only too
      await expect(orm.em.fork().flush()).rejects.toThrow(error);
      await expect(orm.em.transactional(trx => trx.count(Author))).rejects.toThrow(error);
    },
    { readOnly: true },
  );

  expect(await orm.em.fork().findOneOrFail(Author, 1)).toMatchObject({ name: 'a1' });
});

test('reads, populate, refresh and lazy loading still work', async () => {
  const em = orm.em.fork({ readOnly: true });
  const book = await em.findOneOrFail(Book, 1);
  const author = await book.author.loadOrFail();
  expect(author.name).toBe('a1');

  const child = em.fork();
  const [book2] = await child.find(Book, {});
  const populated = await child.populate(book2, ['author']);
  expect(populated.author.$.name).toBe('a1');

  await orm.em.fork().nativeUpdate(Author, 1, { name: 'a1 updated' });
  await em.refresh(author);
  expect(author.name).toBe('a1 updated');
});

test('query builder and native methods are not restricted', async () => {
  const em = orm.em.fork({ readOnly: true });
  await em.nativeUpdate(Author, 1, { name: 'native' });
  await em.insert(Author, { id: 2, name: 'a2' });
  await em.upsert(Author, { id: 3, name: 'a3' });
  await em.createQueryBuilder(Author).insert({ id: 4, name: 'a4' }).execute();
  expect(await orm.em.fork().count(Author)).toBe(4);
  expect(await orm.em.fork().findOneOrFail(Author, 1)).toMatchObject({ name: 'native' });
});
