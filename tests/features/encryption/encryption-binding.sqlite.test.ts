import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Address = defineEntity({
  name: 'Address',
  embeddable: true,
  properties: {
    city: p.string(),
    street: p.string().encrypted({ blindIndex: true }),
  },
});

const User = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    email: p.string().encrypted({ blindIndex: true }),
    backupEmail: p.string().encrypted({ blindIndex: true }).nullable(),
    home: () => p.embedded(Address).nullable(),
    work: () => p.embedded(Address).nullable(),
  },
});

const Company = defineEntity({
  name: 'Company',
  properties: {
    id: p.integer().primary(),
    email: p.string().encrypted({ blindIndex: true }),
    seat: () => p.embedded(Address).nullable(),
  },
});

const Vehicle = defineEntity({
  name: 'Vehicle',
  inheritance: 'tpt',
  properties: {
    id: p.integer().primary(),
    vin: p.string().encrypted({ blindIndex: true }),
  },
});

const Car = defineEntity({
  name: 'Car',
  extends: Vehicle,
  properties: {
    plate: p.string().encrypted({ blindIndex: true }),
  },
});

const key = Buffer.alloc(32, 1).toString('base64');
const encryption = { keys: { 1: key } };
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [User, Company, Address, Vehicle, Car], dbName: ':memory:', encryption });
  await orm.schema.create();
});

afterAll(() => orm.close(true));
beforeEach(() => orm.schema.clear());

test('a value copied to another column or table cannot be decrypted', async () => {
  orm.em.create(User, { email: 'jon@snow.com', backupEmail: 'jon@wall.com' });
  orm.em.create(Company, { email: 'office@wall.com' });
  await orm.em.flush();
  orm.em.clear();

  await orm.em.execute('update user set backup_email = email');
  await expect(orm.em.fork().find(User, {})).rejects.toThrow(
    "Failed to decrypt User.backupEmail: Value cannot be decrypted with the encryption key '1', it was modified, encrypted with another key, or encrypted for another column",
  );

  await orm.em.execute('update user set backup_email = null');
  await orm.em.execute('update company set email = (select email from user)');
  await expect(orm.em.fork().find(Company, {})).rejects.toThrow('Failed to decrypt Company.email');
  // copying it between the rows of the same column is not detected
  await expect(orm.em.fork().find(User, {})).resolves.toMatchObject([{ email: 'jon@snow.com' }]);
});

test('equal values have different blind indexes in different columns', () => {
  const hash = orm.encryption.blindIndex(User, 'email', 'jon@snow.com');
  expect(orm.encryption.blindIndex(User, 'email', 'jon@snow.com')).toBe(hash);
  expect(orm.encryption.blindIndex(User, 'backupEmail', 'jon@snow.com')).not.toBe(hash);
  expect(orm.encryption.blindIndex(Company, 'email', 'jon@snow.com')).not.toBe(hash);

  const street = orm.encryption.blindIndex(User, 'home_street' as never, 'Main 1');
  expect(orm.encryption.blindIndex(User, 'work_street' as never, 'Main 1')).not.toBe(street);
  expect(orm.encryption.blindIndex(Company, 'seat_street' as never, 'Main 1')).not.toBe(street);
  expect(() => orm.encryption.blindIndex(Address, 'street', 'Main 1')).toThrow(
    "Address is an embeddable, use the entity that embeds it and the name of its embedded property, e.g. 'address_street'",
  );
});

test('the same embeddable in several places', async () => {
  orm.em.create(User, {
    email: 'jon@snow.com',
    home: { city: 'Winterfell', street: 'Main 1' },
    work: { city: 'Castle Black', street: 'Main 1' },
  });
  orm.em.create(Company, { email: 'office@wall.com', seat: { city: 'Castle Black', street: 'Main 1' } });
  await orm.em.flush();
  orm.em.clear();

  const [row] = await orm.em.execute('select * from user');
  expect(row.home_street_blind_index).not.toBe(row.work_street_blind_index);

  const user = await orm.em.findOneOrFail(User, { home: { street: 'Main 1' }, work: { street: 'Main 1' } });
  expect(user).toMatchObject({ home: { street: 'Main 1' }, work: { city: 'Castle Black', street: 'Main 1' } });
  await expect(orm.em.findOneOrFail(Company, { seat: { street: 'Main 1' } })).resolves.toMatchObject({
    seat: { street: 'Main 1' },
  });
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();

  await orm.em.execute('update user set home_street = work_street');
  await expect(orm.em.fork().find(User, {})).rejects.toThrow('Failed to decrypt User.home_street');
});

test('table per type inheritance binds to the table that holds the column', async () => {
  expect(orm.encryption.blindIndex(Car, 'vin', 'VIN1')).toBe(orm.encryption.blindIndex(Vehicle, 'vin', 'VIN1'));
  expect(orm.encryption.decrypt(Car, 'vin', orm.encryption.encrypt(Vehicle, 'vin', 'VIN1'))).toBe('VIN1');
  expect(() => orm.encryption.decrypt(Car, 'plate', orm.encryption.encrypt(Vehicle, 'vin', 'VIN1'))).toThrow(
    'Failed to decrypt Car.plate',
  );
});

test('the `binding` option keeps the values readable after a rename', async () => {
  const init = (options: object, encrypted: object = {}) => {
    const Renamed = defineEntity({
      name: 'Renamed',
      ...options,
      properties: {
        id: p.integer().primary(),
        mail: p.string().encrypted({ blindIndex: true, ...encrypted }),
      },
    });
    return MikroORM.init({ entities: [Renamed], dbName: ':memory:', encryption }).then(orm => ({ orm, Renamed }));
  };

  const email = orm.encryption.encrypt(User, 'email', 'jon@snow.com');
  const hash = orm.encryption.blindIndex(User, 'email', 'jon@snow.com');

  // nothing renamed, only the entity and the property are called differently
  const same = await init({ tableName: 'user' }, { blindIndex: { fieldName: 'h' }, binding: { fieldName: 'email' } });
  expect(same.orm.encryption.decrypt(same.Renamed, 'mail', email)).toBe('jon@snow.com');
  expect(same.orm.encryption.blindIndex(same.Renamed, 'mail', 'jon@snow.com')).toBe(hash);
  await same.orm.close();

  // the table and the column were renamed
  const unbound = await init({ tableName: 'customer' });
  expect(() => unbound.orm.encryption.decrypt(unbound.Renamed, 'mail', email)).toThrow(
    'Failed to decrypt Renamed.mail',
  );
  expect(unbound.orm.encryption.blindIndex(unbound.Renamed, 'mail', 'jon@snow.com')).not.toBe(hash);
  await unbound.orm.close();

  const bound = await init({ tableName: 'customer' }, { binding: { tableName: 'user', fieldName: 'email' } });
  expect(bound.orm.encryption.decrypt(bound.Renamed, 'mail', email)).toBe('jon@snow.com');
  expect(bound.orm.encryption.blindIndex(bound.Renamed, 'mail', 'jon@snow.com')).toBe(hash);
  await bound.orm.close();
});

test('the schema is not part of the binding', async () => {
  const init = async (schema?: string) => {
    const Tenant = defineEntity({
      name: 'Tenant',
      schema,
      properties: { id: p.integer().primary(), secret: p.string().encrypted({ blindIndex: true }) },
    });
    const orm = await MikroORM.init({ entities: [Tenant], dbName: ':memory:', encryption });
    const res = [orm.encryption.encrypt(Tenant, 'secret', 'x'), orm.encryption.blindIndex(Tenant, 'secret', 'x')];
    const decrypt = (value: string) => orm.encryption.decrypt(Tenant, 'secret', value);
    await orm.close();

    return { res, decrypt };
  };

  const plain = await init();
  const main = await init('main');
  const wildcard = await init('*');
  expect(main.res[1]).toBe(plain.res[1]);
  expect(wildcard.res[1]).toBe(plain.res[1]);
  expect(main.decrypt(plain.res[0])).toBe('x');
  expect(wildcard.decrypt(plain.res[0])).toBe('x');
});

test('nested embeddables and raw writes use the column of the owner', async () => {
  const Street = defineEntity({
    name: 'Street',
    embeddable: true,
    properties: { name: p.string().encrypted({ blindIndex: true }), city: p.string() },
  });
  const Contact = defineEntity({
    name: 'Contact',
    embeddable: true,
    properties: { label: p.string(), street: () => p.embedded(Street) },
  });
  const Person = defineEntity({
    name: 'Person',
    properties: {
      id: p.integer().primary(),
      name: p.string(),
      street: () => p.embedded(Street),
      contact: () => p.embedded(Contact),
    },
  });
  const orm = await MikroORM.init({ entities: [Person, Contact, Street], dbName: ':memory:', encryption });
  await orm.schema.create();
  orm.em.create(Person, {
    name: 'Jon',
    street: { name: 'Main 1', city: 'Winterfell' },
    contact: { label: 'work', street: { name: 'Main 1', city: 'Castle Black' } },
  });
  await orm.em.flush();
  orm.em.clear();

  const [row] = await orm.em.execute('select * from person');
  expect(row.street_name_blind_index).not.toBe(row.contact_street_name_blind_index);
  const where = { street: { name: 'Main 1' }, contact: { street: { name: 'Main 1' } } };
  const jon = await orm.em.findOneOrFail(Person, where);
  expect(jon.contact.street).toMatchObject({ name: 'Main 1', city: 'Castle Black' });
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
  orm.em.clear();

  await orm.em.nativeUpdate(Person, where, {
    street: { name: 'Raw 2', city: 'x' },
    contact: { label: 'home', street: { name: 'Raw 2', city: 'y' } },
  });
  const raw = { street: { name: 'Raw 2' }, contact: { street: { name: 'Raw 2' } } };
  await expect(orm.em.findOneOrFail(Person, raw)).resolves.toMatchObject({
    street: { name: 'Raw 2' },
    contact: { label: 'home', street: { name: 'Raw 2', city: 'y' } },
  });
  await expect(orm.em.count(Person, where)).resolves.toBe(0);
  await orm.close(true);
});

test('embeddables created via their constructor', async () => {
  class Phone {
    constructor(
      readonly prefix: string,
      readonly number: string,
    ) {}
  }

  const PhoneSchema = defineEntity({
    class: Phone,
    embeddable: true,
    constructorParams: ['prefix', 'number'],
    properties: { prefix: p.string(), number: p.string().encrypted({ blindIndex: true }) },
  });
  const Person = defineEntity({
    name: 'Person',
    properties: {
      id: p.integer().primary(),
      phone: () => p.embedded(PhoneSchema),
      fax: () => p.embedded(PhoneSchema).nullable(),
    },
  });
  const orm = await MikroORM.init({
    entities: [PhoneSchema, Person],
    dbName: ':memory:',
    forceEntityConstructor: true,
    encryption,
  });
  await orm.schema.create();
  orm.em.create(Person, { phone: new Phone('1', '123'), fax: new Phone('2', '123') });
  await orm.em.flush();
  orm.em.clear();

  const person = await orm.em.findOneOrFail(Person, { phone: { number: '123' } });
  expect(person.phone).toBeInstanceOf(Phone);
  expect(person).toMatchObject({ phone: { prefix: '1', number: '123' }, fax: { prefix: '2', number: '123' } });
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
  await orm.close(true);
});
