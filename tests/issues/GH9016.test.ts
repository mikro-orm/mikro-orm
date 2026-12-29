import { Entity, MikroORM, PrimaryKey, Property, ReflectMetadataProvider, Unique, UniqueConstraintViolationException } from '@mikro-orm/sqlite';

@Entity()
class User {

  @PrimaryKey()
  id!: number;

  @Property()
  @Unique()
  email: string;

  constructor(email: string) {
    this.email = email;
  }

}

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User],
    dbName: ':memory:',
  });
  await orm.schema.createSchema();
  await orm.em.fork().persist(new User('taken')).flush();
});

afterEach(() => orm.close(true));

test('queued flushes reject with the error of the failed running flush', async () => {
  const em = orm.em.fork();
  em.persist(new User('taken'));
  const flushes = [em.flush()];
  em.persist(new User('queued'));
  flushes.push(em.flush(), em.flush());

  const [first, ...queued] = await Promise.allSettled(flushes);
  expect(first).toMatchObject({ status: 'rejected', reason: expect.any(UniqueConstraintViolationException) });
  expect(queued).toEqual([first, first]);

  // the failure drops all pending changes, and the entity manager stays usable
  await em.persist(new User('later')).flush();
  const users = await orm.em.fork().findAll(User, { orderBy: { id: 1 } });
  expect(users.map(u => u.email)).toEqual(['taken', 'later']);
});

test('failed parallel flushes do not leave the transaction open', async () => {
  const work = orm.em.fork().transactional(async em => {
    em.persist(new User('taken'));
    const results = await Promise.allSettled([em.flush(), em.flush()]);
    expect(results.map(r => r.status)).toEqual(['rejected', 'rejected']);
    throw (results[1] as PromiseRejectedResult).reason;
  });

  await expect(work).rejects.toThrow(UniqueConstraintViolationException);
  await orm.em.fork().persist(new User('later')).flush();
  await expect(orm.em.fork().count(User)).resolves.toBe(2);
});
