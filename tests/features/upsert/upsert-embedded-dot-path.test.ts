import { MikroORM } from '@mikro-orm/sqlite';
import {
  Embeddable,
  Embedded,
  Entity,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Embeddable()
class Address {
  @Property()
  city!: string;

  @Property()
  street!: string;
}

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Property({ unique: true })
  email!: string;

  @Embedded(() => Address)
  address!: Address;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [User, Address],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  orm.em.create(User, { email: 'foo', address: { city: 'Prague', street: 'Old' } });
  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

test('onConflictMergeFields with a property of an embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New' } },
    { onConflictFields: ['email'], onConflictMergeFields: ['address.city'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Brno', street: 'Old' });
});

test('onConflictExcludeFields with a property of an embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New' } },
    { onConflictFields: ['email'], onConflictExcludeFields: ['address.city'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Prague', street: 'New' });
});
