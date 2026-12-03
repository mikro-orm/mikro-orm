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

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [User, Address],
  });
  await orm.schema.create();
  orm.em.create(User, {
    id: 1,
    name: 'Jon',
    address: { city: 'Prague', street: 'Main' },
    addresses: [{ city: 'Brno', street: 'Side' }],
  });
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
  await orm.em.execute(`update user set addresses = '[null, {"city":"Brno","street":"Side"}]' where id = 1`);
  const user = await orm.em.fork().findOneOrFail(User, 1);
  user.address = { city: 'Ostrava', street: 'New' };

  expect(serialize(user)).toEqual(wrap(user).toObject());
  expect(serialize(user)).toEqual({
    id: 1,
    name: 'Jon',
    address: { city: 'Ostrava', street: 'New' },
    addresses: [null, { city: 'Brno', street: 'Side' }],
  });
});
