import { MikroORM } from '@mikro-orm/sqlite';
import {
  Embeddable,
  Embedded,
  Entity,
  ManyToOne,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Embeddable()
class Geo {
  @Property()
  lat!: number;

  @Property()
  lng!: number;
}

@Embeddable()
class Address {
  @Property()
  city!: string;

  @Property()
  street!: string;

  @Embedded(() => Geo)
  geo!: Geo;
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

@Entity()
class Person {
  @PrimaryKey()
  id!: number;
}

@Embeddable({ abstract: true, discriminatorColumn: 'type' })
abstract class Animal {
  @Property()
  type!: string;
}

@Embeddable({ discriminatorValue: 'cat' })
class Cat extends Animal {
  @Property({ nullable: true })
  owner?: string;
}

@Embeddable({ discriminatorValue: 'dog' })
class Dog extends Animal {
  @ManyToOne(() => Person, { nullable: true })
  owner?: Person;
}

@Entity()
class Pet {
  @PrimaryKey()
  id!: number;

  @Property({ unique: true })
  name!: string;

  @Embedded(() => [Cat, Dog])
  animal!: Cat | Dog;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [User, Address, Geo, Person, Pet, Animal, Cat, Dog],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  orm.em.create(User, { email: 'foo', address: { city: 'Prague', street: 'Old', geo: { lat: 1, lng: 1 } } });
  orm.em.create(Person, { id: 1 });
  orm.em.create(Person, { id: 2 });
  orm.em.create(Pet, { name: 'rex', animal: { type: 'dog', owner: 1 } });
  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

test('onConflictMergeFields with a property of an embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New', geo: { lat: 2, lng: 2 } } },
    { onConflictFields: ['email'], onConflictMergeFields: ['address.city'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Brno', street: 'Old', geo: { lat: 1, lng: 1 } });
});

test('onConflictExcludeFields with a property of an embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New', geo: { lat: 2, lng: 2 } } },
    { onConflictFields: ['email'], onConflictExcludeFields: ['address.city'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Prague', street: 'New', geo: { lat: 2, lng: 2 } });
});

test('onConflictMergeFields with a property of a nested embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New', geo: { lat: 2, lng: 2 } } },
    { onConflictFields: ['email'], onConflictMergeFields: ['address.geo.lat'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Prague', street: 'Old', geo: { lat: 2, lng: 1 } });
});

test('onConflictExcludeFields with a property of a nested embeddable', async () => {
  await orm.em.upsert(
    User,
    { email: 'foo', address: { city: 'Brno', street: 'New', geo: { lat: 2, lng: 2 } } },
    { onConflictFields: ['email'], onConflictExcludeFields: ['address.geo.lat'] },
  );
  orm.em.clear();

  const user = await orm.em.findOneOrFail(User, { email: 'foo' });
  expect(user.address).toEqual({ city: 'Brno', street: 'New', geo: { lat: 1, lng: 2 } });
});

test('onConflictMergeFields with a property defined differently by polymorphic embeddables', async () => {
  await orm.em.upsert(
    Pet,
    { name: 'rex', animal: { type: 'dog', owner: 2 } },
    { onConflictFields: ['name'], onConflictMergeFields: ['animal.owner'] },
  );
  orm.em.clear();

  const pet = await orm.em.findOneOrFail(Pet, { name: 'rex' });
  expect((pet.animal as Dog).owner?.id).toBe(2);
});
