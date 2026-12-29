import { defineEntity, MikroORM, OptimisticLockError, p } from '@mikro-orm/pglite';
import { mockLogger } from '../../helpers.js';

const Report = defineEntity({
  name: 'Report',
  properties: {
    id: p.integer().primary(),
    status: p.string().nullable().concurrencyCheck(),
  },
});

const Reviewer = defineEntity({
  name: 'Reviewer',
  properties: {
    clinic: p.integer().primary(),
    code: p.integer().primary(),
  },
});

const Review = defineEntity({
  name: 'Review',
  properties: {
    id: p.integer().primary(),
    reviewer: () => p.manyToOne(Reviewer).nullable().concurrencyCheck(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Report, Reviewer, Review], dbName: 'memory://' });
  await orm.schema.create();
});

beforeEach(() => orm.schema.clear());
afterAll(() => orm.close(true));

// two or more rows of the same entity are updated by a single batch query
describe.each([1, 2, 3])('concurrency checks of null values with %i entities', count => {
  const ids = Array.from({ length: count }, (_, index) => index + 1);
  const findReports = () => orm.em.fork().execute('select * from report order by id');

  async function loadReports(status: (id: number) => string | null) {
    const em = orm.em.fork();
    await em.insertMany(
      Report,
      ids.map(id => ({ id, status: status(id) })),
    );
    return { em, reports: await em.find(Report, {}, { orderBy: { id: 'asc' } }) };
  }

  test.each([
    { name: 'all', status: () => null },
    { name: 'some', status: (id: number) => (id === 2 ? null : 'draft') },
  ])('accepts an update when $name original values are null', async ({ status }) => {
    const { em, reports } = await loadReports(status);
    reports.forEach(report => (report.status = `s${report.id}`));
    await em.flush();

    expect(await findReports()).toEqual(ids.map(id => ({ id, status: `s${id}` })));
  });

  test('rejects an update when another writer has replaced the null', async () => {
    const { em, reports } = await loadReports(() => null);
    await em.fork().nativeUpdate(Report, { id: count }, { status: 'signed' });
    reports.forEach(report => (report.status = `s${report.id}`));

    const error = await em.flush().catch((error: unknown) => error);
    expect(error).toBeInstanceOf(OptimisticLockError);
    expect((error as OptimisticLockError).getEntity()).toBe(reports[count - 1]);
    expect(await findReports()).toEqual(ids.map(id => ({ id, status: id === count ? 'signed' : null })));
  });

  test('accepts an update of an empty composite FK', async () => {
    const em = orm.em.fork();
    await em.insert(Reviewer, { clinic: 1, code: 7 });
    await em.insertMany(
      Review,
      ids.map(id => ({ id })),
    );
    const reviews = await em.find(Review, {});
    reviews.forEach(review => (review.reviewer = em.getReference(Reviewer, [1, 7])));
    await em.flush();

    expect(await em.execute('select * from review order by id')).toEqual(
      ids.map(id => ({ id, reviewer_clinic: 1, reviewer_code: 7 })),
    );
  });
});

test('a batch without null values still compares tuples', async () => {
  const em = orm.em.fork();
  await em.insertMany(Report, [{ id: 1 }, { id: 2, status: 'draft' }]);
  const reports = await em.find(Report, {}, { orderBy: { id: 'asc' } });
  const mock = mockLogger(orm);
  reports.forEach(report => (report.status = 'done'));
  await em.flush();
  reports.forEach(report => (report.status = 'signed'));
  await em.flush();

  const updates = mock.mock.calls.map(call => call[0] as string).filter(sql => sql.includes('update'));
  expect(updates).toHaveLength(2);
  expect(updates[0]).toMatch(`where ("id" = 1 and "status" is null) or ("id" = 2 and "status" = 'draft')`);
  expect(updates[1]).toMatch(`where ("id", "status") in ((1, 'done'), (2, 'done'))`);
});
