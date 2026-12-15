import { MikroORM, ObjectId, type UpsertOptions, ValidationError } from '@mikro-orm/mongodb';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider, Unique } from '@mikro-orm/decorators/legacy';

@Entity()
class User {
  @PrimaryKey({ name: '_id' })
  id!: ObjectId;

  @Unique()
  @Property()
  email!: string;

  @Property()
  name!: string;

  @Property()
  age!: number;

  @Property({ type: 'json', nullable: true })
  settings?: Record<string, unknown>;

  @Property({ name: 'rank', nullable: true })
  $rank?: number;
}

describe('upsert data with top-level operator keys (mongo)', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      metadataProvider: ReflectMetadataProvider,
      entities: [User],
      clientUrl: 'mongodb://localhost:27017/mikro-orm-test-upsert-operator-keys',
    });
  });

  beforeEach(async () => {
    await orm.schema.clear();
    orm.em.create(User, { email: 'a@a', name: 'a', age: 10 });
    await orm.em.flush();
    orm.em.clear();
  });

  afterAll(async () => {
    await orm.schema.drop();
    await orm.close(true);
  });

  const users = async () => {
    const rows = await orm.em.fork().find(User, {}, { orderBy: { email: 'asc' } });
    return rows.map(row => [row.email, row.name, row.age]);
  };

  test.each<[string, UpsertOptions<User, any> | undefined]>([
    ['no options', undefined],
    ['onConflictAction: ignore', { onConflictFields: ['email'], onConflictAction: 'ignore' }],
    ['onConflictMergeFields', { onConflictFields: ['email'], onConflictMergeFields: ['name'] }],
    ['onConflictExcludeFields', { onConflictFields: ['email'], onConflictExcludeFields: ['name'] }],
  ])('operator keys are rejected with %s', async (_, options) => {
    const data = { email: 'a@a', name: 'b', $inc: { age: 5 } } as any;
    const message = 'Invalid upsert data for User, operators are not allowed: $inc';

    await expect(orm.em.fork().upsert(User, { ...data }, { ...options })).rejects.toThrow(new ValidationError(message));
    await expect(orm.em.fork().upsertMany(User, [{ ...data }], { ...options })).rejects.toThrow(
      new ValidationError(message),
    );
    expect(await users()).toEqual([['a@a', 'a', 10]]);
  });

  test('data with only operator keys is rejected', async () => {
    const data = { $set: { email: 'a@a', name: 'b' } } as any;
    await expect(orm.em.fork().upsert(User, { ...data })).rejects.toThrow(ValidationError);
    await expect(orm.em.fork().upsertMany(User, [{ ...data }])).rejects.toThrow(ValidationError);
    expect(await users()).toEqual([['a@a', 'a', 10]]);
  });

  test('operator keys inside JSON values are stored as they are', async () => {
    await orm.em.fork().upsert(User, { email: 'a@a', name: 'a', age: 10, settings: { $inc: { age: 5 } } });
    const user = await orm.em.fork().findOneOrFail(User, { email: 'a@a' });
    expect(user.settings).toEqual({ $inc: { age: 5 } });
    expect(user.age).toBe(10);
  });

  test('mapped properties prefixed with `$` are allowed', async () => {
    await orm.em.fork().upsert(User, { email: 'a@a', name: 'a', age: 10, $rank: 1 });
    await orm.em.fork().upsertMany(User, [{ email: 'b@b', name: 'b', age: 20, $rank: 2 }]);
    const rows = await orm.em.fork().find(User, {}, { orderBy: { email: 'asc' } });
    expect(rows.map(row => row.$rank)).toEqual([1, 2]);
  });
});
