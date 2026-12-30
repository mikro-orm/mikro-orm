import { defineEntity, EntitySchema, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Address = defineEntity({
  name: 'Address',
  embeddable: true,
  properties: {
    city: p.string(),
    street: p.string().encrypted({ blindIndex: true }),
  },
});

const Customer = defineEntity({
  name: 'Customer',
  properties: {
    id: p.integer().primary(),
    email: p
      .string()
      .encrypted({ blindIndex: { fieldName: 'email_hash', normalize: (email: string) => email.toLowerCase() } })
      .index(),
    notes: p.text().encrypted().lazy().nullable(),
    balance: p.decimal().encrypted().nullable(),
    visits: p.bigint().encrypted().nullable(),
    avatar: p.blob().encrypted().nullable(),
    roles: p.array().encrypted().nullable(),
    address: () => p.embedded(Address).nullable(),
    billing: () => p.embedded(Address).object().nullable(),
    previous: () => p.embedded(Address).array().nullable(),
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

class Account {
  id!: number;
  type!: string;
  tenant!: string;
  iban!: string;
}

class PinAccount extends Account {
  pin?: string;
}

const AccountSchema = new EntitySchema<Account>({
  class: Account,
  discriminatorColumn: 'type',
  discriminatorMap: { basic: Account, pin: PinAccount },
  uniques: [{ properties: ['tenant', 'iban'] }],
  properties: {
    id: { type: 'number', primary: true },
    type: { type: 'string' },
    tenant: { type: 'string' },
    iban: { type: 'string', encrypted: { blindIndex: true } },
  },
});

const PinAccountSchema = new EntitySchema<PinAccount, Account>({
  class: PinAccount,
  extends: AccountSchema,
  properties: {
    pin: { type: 'string', encrypted: { blindIndex: true }, nullable: true },
  },
});

const key = Buffer.alloc(32, 1).toString('base64');
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Customer, Address, AccountSchema, PinAccountSchema, Vehicle, Car],
    dbName: ':memory:',
    encryption: { keys: { main: key } },
  });
  await orm.schema.create();
});

afterAll(() => orm.close(true));
beforeEach(() => orm.schema.clear());

test('schema', async () => {
  const sql = await orm.schema.getCreateSchemaSQL();
  expect(sql).toMatch(/`email` text not null, `email_hash` text not null/);
  expect(sql).toMatch(/`address_street` text null, `address_street_blind_index` text null/);
  expect(sql).toMatch(
    /`iban` text not null, `pin` text null, `iban_blind_index` text not null, `pin_blind_index` text null/,
  );
  expect(sql).toMatch(/create index `customer_email_hash_index` on `customer` \(`email_hash`\)/);
  expect(sql).toMatch(/unique.*\(`tenant`, `iban_blind_index`\)/);
  expect(sql).not.toMatch(/index.*\(`email`\)/);
  await expect(orm.schema.getUpdateSchemaSQL()).resolves.toBe('');
});

test('defineEntity with various types, lazy properties and embeddables', async () => {
  const customer = orm.em.create(Customer, {
    email: 'Jon@Snow.com',
    notes: 'knows nothing',
    balance: '123.45',
    visits: 9007199254740993n as any,
    avatar: Buffer.from([1, 2, 3]),
    roles: ['king', 'crow'],
    address: { city: 'Winterfell', street: 'Main 1' },
    billing: { city: 'Castle Black', street: 'Wall 2' },
    previous: [
      { city: 'Winterfell', street: 'Crypt 3' },
      { city: 'Dragonstone', street: 'Cave 4' },
    ],
  });
  await orm.em.flush();
  orm.em.clear();

  const [row] = await orm.em.execute('select * from customer');
  expect(JSON.stringify(row)).not.toMatch(/@snow|knows nothing|123\.45|9007199254740993|Main 1|Wall 2|Crypt 3|Cave 4/i);
  expect(row.address_city).toBe('Winterfell');
  expect(row.address_street).toMatch(/^enc:v1:main:/);
  expect(row.address_street_blind_index).toMatch(/^[0-9a-f]{64}$/);
  expect(JSON.parse(row.billing)).toMatchObject({
    city: 'Castle Black',
    street: expect.stringMatching(/^enc:v1:main:/),
  });

  const mock = mockLogger(orm);
  const loaded = await orm.em.findOneOrFail(Customer, { email: 'jon@snow.COM' });
  expect(mock.mock.calls[0][0]).not.toContain('`notes`');
  expect(loaded.id).toBe(customer.id);
  expect(loaded.email).toBe('Jon@Snow.com');
  expect(loaded.notes).toBeUndefined();
  expect(loaded.balance).toBe('123.45');
  expect(loaded.visits).toBe(9007199254740993n);
  expect(loaded.avatar).toEqual(Buffer.from([1, 2, 3]));
  expect(loaded.roles).toEqual(['king', 'crow']);
  expect(loaded.address).toEqual({ city: 'Winterfell', street: 'Main 1' });
  expect(loaded.billing).toEqual({ city: 'Castle Black', street: 'Wall 2' });
  expect(loaded.previous).toEqual([
    { city: 'Winterfell', street: 'Crypt 3' },
    { city: 'Dragonstone', street: 'Cave 4' },
  ]);

  await orm.em.populate(loaded, ['notes']);
  expect(loaded.notes).toBe('knows nothing');
  mock.mockReset();
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();

  await expect(orm.em.count(Customer, { address: { street: 'Main 1' } })).resolves.toBe(1);
  await expect(orm.em.count(Customer, { address: { street: 'Main 2' } })).resolves.toBe(0);
  await expect(orm.em.count(Customer, { billing: { street: 'Wall 2' } })).resolves.toBe(1);
  await expect(orm.em.count(Customer, { billing: { street: 'Wall 3' } })).resolves.toBe(0);

  loaded.address!.street = 'Main 2';
  loaded.billing!.street = 'Wall 3';
  loaded.avatar![0] = 9;
  await orm.em.flush();
  expect(mock.mock.calls.filter(call => call[0].includes('update'))).toHaveLength(1);
  orm.em.clear();

  const reloaded = await orm.em.findOneOrFail(Customer, { address: { street: 'Main 2' } });
  expect(reloaded.billing!.street).toBe('Wall 3');
  expect(reloaded.avatar).toEqual(Buffer.from([9, 2, 3]));
});

test('EntitySchema with single table inheritance and a composite unique constraint', async () => {
  orm.em.create(Account, { tenant: 'a', iban: 'CZ1', type: 'basic' });
  orm.em.create(PinAccount, { tenant: 'a', iban: 'CZ2', pin: '1234', type: 'pin' });
  orm.em.create(Account, { tenant: 'b', iban: 'CZ1', type: 'basic' });
  await orm.em.flush();
  orm.em.clear();

  const accounts = await orm.em.find(Account, { iban: 'CZ1' });
  expect(accounts.map(a => a.tenant).sort()).toEqual(['a', 'b']);
  await expect(orm.em.findOneOrFail(PinAccount, { pin: '1234' })).resolves.toMatchObject({ iban: 'CZ2', pin: '1234' });
  orm.em.clear();

  const mock = mockLogger(orm);
  await orm.em.find(Account, {});
  await orm.em.flush();
  expect(mock).toHaveBeenCalledTimes(1);

  orm.em.create(Account, { tenant: 'b', iban: 'CZ1', type: 'basic' });
  await expect(orm.em.flush()).rejects.toThrow(/unique/i);
  orm.em.clear();

  // the columns of the whole hierarchy belong to the root entity
  await expect(orm.encryption.reencrypt({ entities: [Account, PinAccount], force: true })).resolves.toEqual({
    Account: 3,
  });
  await expect(orm.em.findOneOrFail(PinAccount, { pin: '1234' })).resolves.toMatchObject({ iban: 'CZ2' });
});

test('table per type inheritance', async () => {
  orm.em.create(Car, { vin: 'VIN1', plate: 'ABC 123' });
  orm.em.create(Vehicle, { vin: 'VIN2' });
  await orm.em.flush();
  orm.em.clear();

  const [car] = await orm.em.execute('select * from car');
  const vehicles = await orm.em.execute('select * from vehicle');
  expect(car).toMatchObject({ plate: expect.stringMatching(/^enc:v1:main:/), plate_blind_index: expect.any(String) });
  expect(Object.keys(car)).not.toContain('vin');
  expect(vehicles.every(row => row.vin.startsWith('enc:v1:main:'))).toBe(true);

  await expect(orm.em.findOneOrFail(Car, { vin: 'VIN1' })).resolves.toMatchObject({ plate: 'ABC 123' });
  await expect(orm.em.findOneOrFail(Car, { plate: 'ABC 123' })).resolves.toMatchObject({ vin: 'VIN1' });
  await expect(orm.em.find(Vehicle, { vin: ['VIN1', 'VIN2'] })).resolves.toHaveLength(2);
  const mock = mockLogger(orm);
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
  orm.em.clear();

  await expect(orm.encryption.reencrypt({ entities: [Vehicle, Car], force: true })).resolves.toEqual({
    Vehicle: 2,
    Car: 1,
  });
  await expect(orm.em.findOneOrFail(Car, { plate: 'ABC 123' })).resolves.toMatchObject({ vin: 'VIN1' });
});

test('result cache stores the ciphertext', async () => {
  orm.em.create(Vehicle, { vin: 'VIN1' });
  orm.em.create(Car, { vin: 'VIN3', plate: 'XYZ 789' });
  await orm.em.flush();
  orm.em.clear();

  const first = await orm.em.find(Vehicle, { vin: 'VIN1' }, { cache: ['vehicles', 5000] });
  const cached = await orm.config.getResultCacheAdapter().get('vehicles');
  expect(JSON.stringify(cached)).toContain('enc:v1:main:');
  expect(JSON.stringify(cached)).not.toContain('VIN1');
  orm.em.clear();

  const mock = mockLogger(orm);
  const second = await orm.em.find(Vehicle, { vin: 'VIN1' }, { cache: ['vehicles', 5000] });
  expect(mock).not.toHaveBeenCalled();
  expect(second.map(vehicle => vehicle.vin)).toEqual(first.map(vehicle => vehicle.vin));
  await orm.em.flush();
  expect(mock).not.toHaveBeenCalled();
  orm.em.clear();

  // the properties of a child entity are found via the hierarchy
  mock.mockRestore();
  await orm.em.find(Vehicle, {}, { cache: ['all-vehicles', 5000] });
  const all = JSON.stringify(await orm.config.getResultCacheAdapter().get('all-vehicles'));
  expect(all).not.toMatch(/XYZ 789|VIN3/);
  orm.em.clear();
  const vehicles = await orm.em.find(Vehicle, {}, { cache: ['all-vehicles', 5000] });
  expect(vehicles.map(vehicle => vehicle.vin).sort()).toEqual(['VIN1', 'VIN3']);
});
