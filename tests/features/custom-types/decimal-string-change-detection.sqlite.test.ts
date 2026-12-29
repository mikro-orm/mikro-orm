import { DecimalType, type EntityProperty, MikroORM } from '@mikro-orm/sqlite';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { mockLogger } from '../../helpers.js';

@Entity()
class Wallet {
  @PrimaryKey()
  id!: number;

  @Property({ type: 'decimal', precision: 38, scale: 18 })
  balance!: string;

  @Property({ type: 'decimal', precision: 30, scale: 0 })
  total!: string;

  @Property({ type: 'decimal', precision: 10, scale: 2 })
  price!: string;

  @Property({ type: 'decimal', runtimeType: 'number', precision: 38, scale: 18 })
  fee!: number;

  @Property({ type: 'decimal', nullable: true })
  amount?: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Wallet],
    metadataProvider: ReflectMetadataProvider,
  });
  await orm.schema.create();
});

afterAll(async () => {
  await orm.close(true);
});

test('string decimals beyond double precision are detected as changed', async () => {
  const em = orm.em.fork();
  const wallet = em.create(Wallet, {
    balance: '1.000000000000000001',
    total: '-123456789012345678901',
    price: '1',
    fee: 0,
  });
  await em.flush();

  // both values round to the same double as the ones they replace
  wallet.balance = '1.000000000000000002';
  wallet.total = '-123456789012345678902';
  const mock = mockLogger(orm, ['query', 'query-params']);
  await em.flush();

  expect(mock.mock.calls[1][0]).toMatch(
    /update `wallet` set `balance` = '1.000000000000000002', `total` = '-123456789012345678902'/,
  );
});

test('formatting and sub-scale differences of string decimals are not detected as changed', async () => {
  const em = orm.em.fork();
  const wallet = em.create(Wallet, { balance: '10.5', total: '7', price: '10.5', fee: 0 });
  await em.flush();

  wallet.balance = '10.500000000000000000';
  wallet.total = '007';
  wallet.price = '10.50';
  const mock = mockLogger(orm, ['query', 'query-params']);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();

  // the database rounds to the column scale, so digits beyond it do not change the stored value
  wallet.balance = '10.5000000000000000004';
  wallet.total = '7.4';
  wallet.price = '10.501';
  await em.flush();
  expect(mock).not.toHaveBeenCalled();

  wallet.balance = '10.5000000000000000005';
  await em.flush();
  expect(mock.mock.calls[1][0]).toMatch(/update `wallet` set `balance` = '10.5000000000000000005'/);
});

test('negative string decimals at half-scale are detected as changed', async () => {
  const em = orm.em.fork();
  const wallet = em.create(Wallet, { balance: '0', total: '0', price: '-1.00', fee: 0 });
  await em.flush();

  wallet.price = '-1.004';
  const mock = mockLogger(orm, ['query', 'query-params']);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();

  wallet.price = '-1.005';
  await em.flush();
  expect(mock.mock.calls[1][0]).toMatch(/update `wallet` set `price` = '-1\.005'/);
});

test.each([
  ['-1.004', 2, -1],
  ['-1.005', 2, -1.01],
  ['2.135', 2, 2.14],
  ['9007199254740990', 0, 9007199254740990],
  ['9007199254740991', 0, 9007199254740991],
  ['-45035996273704.97', 2, -45035996273704.97],
])('formatDecimal(%s, %i) returns %d', (value, scale, expected) => {
  expect(orm.em.getPlatform().formatDecimal(value, scale)).toBe(expected);
});

test('number mode decimals keep the numeric comparison', async () => {
  const em = orm.em.fork();
  const wallet = em.create(Wallet, { balance: '1', total: '1', price: '1', fee: '1.000000000000000001' as any });
  await em.flush();

  wallet.fee = '1.000000000000000002' as any;
  const mock = mockLogger(orm, ['query', 'query-params']);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();

  wallet.fee = 1.5;
  await em.flush();
  expect(mock.mock.calls[1][0]).toMatch(/update `wallet` set `fee` = 1.5/);
});

test('high precision string decimals are rounded to scale like the database does', () => {
  const type = orm.getMetadata().get(Wallet).properties.balance.customType!;

  expect(type.compareValues!('0.9999999999999999995', '1')).toBe(true);
  expect(type.compareValues!('-1.0000000000000000015', '-1.000000000000000002')).toBe(true);
  expect(type.compareValues!('-1.0000000000000000015', '-1.000000000000000001')).toBe(false);
  expect(type.compareValues!('-0.0000000000000000001', '0')).toBe(true);
  // other notations fall back to the numeric comparison
  expect(type.compareValues!('1.000000000000000001e0', '1')).toBe(true);
  expect(type.compareValues!(1 as unknown as string, '1.000000000000000001')).toBe(true);

  const props = orm.getMetadata().get(Wallet).properties;
  expect(props.amount!.customType!.compareValues!('1.5', '1.50')).toBe(true);

  // a type not bound to a property keeps the numeric comparison
  const bare = new DecimalType();
  bare.platform = orm.em.getPlatform();
  expect(bare.compareValues('1.5', '1.50')).toBe(true);
  expect(bare.compareValues('1.5', '1.6')).toBe(false);

  // without a scale, high precision values are rounded to integers
  bare.prop = { precision: 20 } as EntityProperty;
  expect(bare.compareValues('12345678901234567890.4', '12345678901234567890')).toBe(true);
  expect(bare.compareValues('12345678901234567891', '12345678901234567890')).toBe(false);
});
