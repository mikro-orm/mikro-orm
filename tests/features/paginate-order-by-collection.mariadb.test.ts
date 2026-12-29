import { defineEntity, MikroORM, p } from '@mikro-orm/mariadb';

const Project = defineEntity({
  name: 'Project',
  properties: {
    id: p.integer().primary().autoincrement(false),
    priority: p.string().customOrder('low', 'medium', 'high'),
    tasks: () => p.oneToMany(Task).mappedBy('project'),
  },
});

const Task = defineEntity({
  name: 'Task',
  properties: {
    id: p.integer().primary(),
    points: p.integer(),
    project: () => p.manyToOne(Project),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Project, Task],
    dbName: 'mikro_orm_test_paginate_order_by_collection',
    port: 3309,
  });
  await orm.schema.refresh();

  const em = orm.em.fork();
  em.create(Project, { id: 1, priority: 'medium', tasks: [{ points: 10 }, { points: 1 }] });
  em.create(Project, { id: 2, priority: 'low', tasks: [{ points: 5 }, { points: 4 }] });
  em.create(Project, { id: 3, priority: 'high', tasks: [{ points: 3 }] });
  await em.flush();
});

afterAll(async () => {
  await orm.schema.dropDatabase();
  await orm.close(true);
});

test.each([
  [{ tasks: { points: 'desc' } }, [1, 2, 3]],
  [{ tasks: { points: 'asc' } }, [1, 3, 2]],
  [{ priority: 'asc' }, [2, 1, 3]],
  [{ priority: 'desc' }, [3, 1, 2]],
] as const)('pages follow the order of the whole result (%j)', async (orderBy, ids) => {
  for (let offset = 0; offset < ids.length; offset++) {
    const projects = await orm.em
      .fork()
      .find(Project, {}, { populate: ['tasks'], strategy: 'joined', orderBy, limit: 1, offset });
    expect(projects.map(project => project.id)).toEqual([ids[offset]]);
  }
});
