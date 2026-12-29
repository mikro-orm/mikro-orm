import { defineEntity, MikroORM, p, type FindOptions, type InferEntity } from '@mikro-orm/sqlite';
import { mockLogger } from '../helpers.js';

const Priority = { Low: 'low', Medium: 'medium', High: 'high' } as const;

const Project = defineEntity({
  name: 'Project',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    priority: p
      .enum(() => Priority)
      .customOrder('low', 'medium', 'high')
      .nullable(),
    tasks: () => p.oneToMany(Task).mappedBy('project'),
  },
});

const Task = defineEntity({
  name: 'Task',
  properties: {
    id: p.integer().primary(),
    points: p.integer().nullable(),
    priority: p.enum(() => Priority).customOrder('low', 'medium', 'high'),
    project: () => p.manyToOne(Project),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Project, Task],
    dbName: ':memory:',
  });
  await orm.schema.create();

  const em = orm.em.fork();
  em.create(Project, {
    id: 1,
    name: 'wide range',
    priority: 'high',
    tasks: [
      { id: 1, points: 10, priority: 'high' },
      { id: 2, points: 1, priority: 'low' },
    ],
  });
  em.create(Project, {
    id: 2,
    name: 'middle',
    priority: 'low',
    tasks: [
      { id: 3, points: 5, priority: 'medium' },
      { id: 4, points: 4, priority: 'medium' },
    ],
  });
  em.create(Project, { id: 3, name: 'empty', priority: 'medium' });
  await em.flush();
});

afterAll(() => orm.close(true));

async function getIds(options: Pick<FindOptions<InferEntity<typeof Project>>, 'orderBy' | 'limit' | 'offset'>) {
  const projects = await orm.em.fork().find(Project, {}, { populate: ['tasks'], strategy: 'joined', ...options });
  return projects.map(project => project.id);
}

test.each([
  ['desc', [1, 2, 3]],
  ['DESC NULLS LAST', [1, 2, 3]],
  ['desc nulls first', [3, 1, 2]],
  [-1, [1, 2, 3]],
  ['asc nulls last', [1, 2, 3]],
  [1, [3, 1, 2]],
] as const)(
  'a page starts with the same rows as the whole result when ordering by a collection (%s)',
  async (direction, ids) => {
    const orderBy = { tasks: { points: direction } };
    await expect(getIds({ orderBy })).resolves.toEqual(ids);

    for (let offset = 0; offset < ids.length; offset++) {
      await expect(getIds({ orderBy, limit: 1, offset })).resolves.toEqual([ids[offset]]);
    }
  },
);

test('the highest value of a collection is used for descending order', async () => {
  const mock = mockLogger(orm);
  await getIds({ orderBy: { tasks: { points: 'desc' } }, limit: 1 });
  expect(mock.mock.calls[0][0]).toMatch('order by max(`t1`.`points`) desc limit 1');
});

test.each([
  [{ priority: 'asc' }, [2, 3, 1]],
  [{ priority: 'desc' }, [1, 3, 2]],
  [{ tasks: { priority: 'desc' } }, [1, 2, 3]],
  [{ tasks: { priority: 'asc nulls last' } }, [1, 2, 3]],
] as const)('custom order is respected when paginating (%j)', async (orderBy, ids) => {
  await expect(getIds({ orderBy })).resolves.toEqual(ids);

  for (let offset = 0; offset < ids.length; offset++) {
    await expect(getIds({ orderBy, limit: 1, offset })).resolves.toEqual([ids[offset]]);
  }
});

test('cursor pagination picks pages by the raw value, same as the cursor condition', async () => {
  const mock = mockLogger(orm);
  await orm.em
    .fork()
    .findByCursor(Project, { populate: ['tasks'], strategy: 'joined', orderBy: { priority: 'asc' }, first: 1 });
  // the first query is the count
  expect(mock.mock.calls[1][0]).toMatch('order by min(`p0`.`priority`) asc limit 2');
});
