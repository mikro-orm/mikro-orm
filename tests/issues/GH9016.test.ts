import { MikroORM, UniqueConstraintViolationException } from '@mikro-orm/sqlite';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider, Unique } from '@mikro-orm/decorators/legacy';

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
  orm = new MikroORM({
    metadataProvider: ReflectMetadataProvider,
    entities: [User],
    dbName: ':memory:',
  });
  await orm.schema.create();
  await orm.em.fork().persist(new User('taken')).flush();
});

afterEach(async () => {
  await orm.close(true);
});

test('queued flushes are rejected when the running flush fails', async () => {
  const em = orm.em.fork();
  const flushes = ['taken', 'a', 'b'].map(email => em.persist(new User(email)).flush());
  const results = await Promise.allSettled(flushes);

  expect(results.map(r => r.status)).toEqual(['rejected', 'rejected', 'rejected']);
  const [error, ...queued] = results.map(r => (r as PromiseRejectedResult).reason);
  expect(error).toBeInstanceOf(UniqueConstraintViolationException);
  expect(queued).toEqual([error, error]);
  await expect(orm.em.fork().count(User)).resolves.toBe(1);

  // the same entity manager can flush again
  await em.persist(new User('c')).flush();
  await expect(orm.em.fork().count(User)).resolves.toBe(2);
});

test('a transaction is rolled back when it waits for all parallel flushes', async () => {
  await expect(
    orm.em.fork().transactional(async em => {
      const flushes = ['taken', 'a'].map(email => em.persist(new User(email)).flush());
      const [first, second] = await Promise.allSettled(flushes);
      expect(second).toEqual(first);
      throw (first as PromiseRejectedResult).reason;
    }),
  ).rejects.toThrow(UniqueConstraintViolationException);

  await expect(orm.em.fork().count(User)).resolves.toBe(1);
});
