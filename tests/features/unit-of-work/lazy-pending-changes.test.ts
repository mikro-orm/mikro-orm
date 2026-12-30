import { queryObjects } from 'node:v8';
import { ChangeSetComputer, defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Author = defineEntity({
  name: 'Author',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    books: () => p.oneToMany(Book).mappedBy('author').orphanRemoval(),
  },
});

const Book = defineEntity({
  name: 'Book',
  properties: {
    id: p.integer().primary(),
    title: p.string(),
    author: () => p.manyToOne(Author).nullable(),
  },
});

let orm: MikroORM;

// the pending changes state owns the computer, so the live instances tell how many states exist
const countPending = () => queryObjects(ChangeSetComputer, { format: 'count' });

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Author, Book], dbName: ':memory:' });
  await orm.schema.create();
  await orm.em.fork().insert(Author, { id: 1, name: 'a1' });
  await orm.em.fork().insert(Book, { id: 1, title: 'b1', author: 1 });
});

afterAll(() => orm.close(true));

test('forks used only for reading do not allocate the pending changes state', async () => {
  const em = orm.em.fork();
  const author = await em.findOneOrFail(Author, 1, { populate: ['books'] });
  await em.find(Book, {});
  expect(author.books).toHaveLength(1);
  expect(countPending()).toBe(0);

  const fork = em.fork({ clear: false });
  expect(fork.getUnitOfWork().getById(Author, 1)).toBe(author);
  expect(countPending()).toBe(0);

  em.persist(author);
  expect(countPending()).toBe(1);
});
