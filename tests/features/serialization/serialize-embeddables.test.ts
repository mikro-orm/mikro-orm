import { MikroORM, serialize, wrap } from '@mikro-orm/sqlite';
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

  @Property()
  name!: string;

  @Embedded(() => Address)
  address!: Address;

  @Embedded(() => Address, { array: true })
  addresses: Address[] = [];
}

@Embeddable()
class Geo {
  @Property()
  lat!: number;

  @Property()
  lng!: number;
}

@Embeddable()
class Location {
  @Property()
  city!: string;

  @Property({ serializedName: 'streetName' })
  street!: string;

  @Property({ hidden: true })
  secret!: string;

  @Embedded(() => Geo)
  geo!: Geo;
}

@Entity()
class Place {
  @PrimaryKey()
  id!: number;

  @Embedded(() => Location)
  inline!: Location;

  @Embedded(() => Location, { object: true })
  obj!: Location;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [User, Address, Place, Location, Geo],
  });
  await orm.schema.create();
  const location = { city: 'Prague', street: 'Main', secret: 's', geo: { lat: 1, lng: 2 } };
  orm.em.create(User, {
    id: 1,
    name: 'Jon',
    address: { city: 'Prague', street: 'Main' },
    addresses: [{ city: 'Brno', street: 'Side' }],
  });
  orm.em.create(Place, { id: 1, inline: location, obj: location });
  await orm.em.flush();
});

afterAll(() => orm.close(true));

test('fields and exclude with properties of an embeddable', async () => {
  const user = await orm.em.fork().findOneOrFail(User, 1);

  expect(serialize(user, { fields: ['name', 'address.city'] })).toEqual({
    name: 'Jon',
    address: { city: 'Prague' },
  });
  expect(serialize(user, { exclude: ['address.street', 'addresses.city'] })).toEqual({
    id: 1,
    name: 'Jon',
    address: { city: 'Prague' },
    addresses: [{ street: 'Side' }],
  });
});

test('embedded values that are null items or plain objects', async () => {
  orm.em.create(User, { id: 2, name: 'Arya', address: { city: 'Prague', street: 'Main' }, addresses: [] });
  await orm.em.flush();
  await orm.em.execute(`update user set addresses = '[null, {"city":"Brno","street":"Side"}]' where id = 2`);
  const user = await orm.em.fork().findOneOrFail(User, 2);
  user.address = { city: 'Ostrava', street: 'New' };

  expect(serialize(user)).toEqual(wrap(user).toObject());
  expect(serialize(user)).toEqual({
    id: 2,
    name: 'Arya',
    address: { city: 'Ostrava', street: 'New' },
    addresses: [null, { city: 'Brno', street: 'Side' }],
  });
});

test.each(['inline', 'obj'] as const)('fields and exclude respect serializedName and nesting (%s)', async key => {
  const place = await orm.em.fork().findOneOrFail(Place, 1);

  expect(serialize(place, { fields: [`${key}.city`] })).toEqual({ [key]: { city: 'Prague' } });
  expect(serialize(place, { fields: [`${key}.street`] })).toEqual({ [key]: { streetName: 'Main' } });
  expect(serialize(place, { fields: [`${key}.geo.lat`] })).toEqual({ [key]: { geo: { lat: 1 } } });
  expect((serialize(place, { exclude: [`${key}.street`, `${key}.geo.lat`] }) as any)[key]).toEqual({
    city: 'Prague',
    geo: { lng: 2 },
  });
});

test.each(['inline', 'obj'] as const)('includeHidden reaches embeddables (%s)', async key => {
  const place = await orm.em.fork().findOneOrFail(Place, 1);

  expect((serialize(place) as any)[key]).toEqual({ city: 'Prague', streetName: 'Main', geo: { lat: 1, lng: 2 } });
  expect((serialize(place, { includeHidden: true }) as any)[key].secret).toBe('s');
});
