import { defineEntity, MikroORM, p } from '@mikro-orm/sql-js';

const Project = defineEntity({
  name: 'Project',
  properties: {
    id: p.integer().primary(),
    tasks: () => p.oneToMany(Task).mappedBy('project'),
    allTasks: () => p.oneToMany(Task).mappedBy('project').filters({ active: false }),
  },
});

const Task = defineEntity({
  name: 'Task',
  properties: {
    id: p.integer().primary(),
    archived: p.boolean(),
    project: () => p.manyToOne(Project),
  },
  filters: {
    active: { name: 'active', cond: { archived: false }, default: true },
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Project, Task], dbName: ':memory:' });
  await orm.schema.create();
  const project = orm.em.create(Project, { id: 1 });
  orm.em.create(Task, { id: 1, archived: false, project });
  orm.em.create(Task, { id: 2, archived: true, project });
  await orm.em.flush();
});

afterAll(() => orm.close(true));

test.each([false, true])(
  'loadCount keeps filtered and unfiltered counts separate (dataloader: %s)',
  async dataloader => {
    const project = await orm.em.fork().findOneOrFail(Project, 1);
    expect(await project.tasks.loadCount({ dataloader })).toBe(1);
    expect(await project.tasks.loadCount({ filters: false, dataloader })).toBe(2);

    const other = await orm.em.fork().findOneOrFail(Project, 1);
    expect(await other.tasks.loadCount({ filters: false, dataloader })).toBe(2);
    expect(await other.tasks.loadCount({ dataloader })).toBe(1);
  },
);

test('loadCount does not cache the count narrowed by unionWhere', async () => {
  const project = await orm.em.fork().findOneOrFail(Project, 1);
  expect(await project.tasks.loadCount({ unionWhere: [{ id: 99 }] })).toBe(0);
  expect(await project.tasks.loadCount()).toBe(1);
});

test.each([false, true])('loadCount respects property-level filters (dataloader: %s)', async dataloader => {
  const project = await orm.em.fork().findOneOrFail(Project, 1);
  expect(await project.allTasks.loadCount({ dataloader })).toBe(2);
  expect(await project.allTasks.loadCount({ filters: { active: true }, dataloader })).toBe(1);
  await project.allTasks.init();
  expect(project.allTasks).toHaveLength(2);
});
