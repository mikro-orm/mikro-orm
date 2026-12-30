import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Other = defineEntity({
  name: 'Other',
  properties: {
    id: p.integer().primary(),
  },
});

const init = (properties: Parameters<typeof defineEntity>[0]['properties'], options: object = {}) => {
  const Invalid = defineEntity({
    name: 'Invalid',
    properties: { id: p.integer().primary(), ...properties },
    ...options,
  });
  return MikroORM.init({ entities: [Invalid, Other], dbName: ':memory:' });
};

test.each([
  ['version', { v: p.integer().version().encrypted() }],
  ['concurrencyCheck', { v: p.string().concurrencyCheck().encrypted() }],
  ['default', { v: p.string().default('foo').encrypted() }],
  ['generated', { v: p.string().generated('(1)').encrypted() }],
  ['check', { v: p.string().check('v > 1').encrypted() }],
] as const)('`%s` option is not supported on encrypted properties', async (option, properties) => {
  await expect(init(properties)).rejects.toThrow(
    `Invalid.v uses the '${option}' option, which is not supported on an encrypted property.`,
  );
});

test('primary keys and relations cannot be encrypted', async () => {
  const Pk = defineEntity({ name: 'Pk', properties: { id: p.string().primary().encrypted() } });
  await expect(MikroORM.init({ entities: [Pk], dbName: ':memory:' })).rejects.toThrow(
    "Pk.id uses the 'primary' option, which is not supported on an encrypted property.",
  );
  await expect(init({ other: () => p.manyToOne(Other).encrypted() })).rejects.toThrow(
    'Invalid.other cannot be encrypted, only scalar properties are supported.',
  );
});

test('indexes require a blind index', async () => {
  await expect(init({ v: p.string().encrypted().unique() })).rejects.toThrow(
    "Invalid.v uses the 'unique' option, which is not supported without a blind index, use `encrypted: { blindIndex: true }`.",
  );
  await expect(init({ v: p.string().encrypted().index() })).rejects.toThrow(
    "Invalid.v uses the 'index' option, which is not supported without a blind index, use `encrypted: { blindIndex: true }`.",
  );
  await expect(init({ v: p.string().encrypted() }, { indexes: [{ properties: ['v'] }] })).rejects.toThrow(
    "Invalid.v uses the 'index' option, which is not supported without a blind index, use `encrypted: { blindIndex: true }`.",
  );
  await expect(init({ v: p.string().encrypted() }, { uniques: [{ properties: ['id', 'v'] }] })).rejects.toThrow(
    "Invalid.v uses the 'unique' option, which is not supported without a blind index, use `encrypted: { blindIndex: true }`.",
  );
});

test('blind index property name cannot be taken', async () => {
  await expect(init({ v: p.string().encrypted({ blindIndex: true }), vBlindIndex: p.string() })).rejects.toThrow(
    "Invalid.v needs the 'vBlindIndex' property for its blind index, but the entity already defines it.",
  );
});

test('encryption is skipped for properties that are not persisted', async () => {
  const Virtual = defineEntity({
    name: 'Virtual',
    properties: {
      id: p.integer().primary(),
      v: p.string().encrypted({ blindIndex: true }).persist(false),
    },
  });
  const orm = await MikroORM.init({ entities: [Virtual], dbName: ':memory:' });
  expect(Object.keys(orm.getMetadata(Virtual).properties)).toEqual(['id', 'v']);
  await orm.close();
});

test('helpers for raw queries', async () => {
  const Raw = defineEntity({
    name: 'Raw',
    properties: {
      id: p.integer().primary(),
      email: p.string().encrypted({ blindIndex: { normalize: (v: string) => v.toLowerCase() } }),
      age: p.integer().encrypted().nullable(),
    },
  });
  const orm = await MikroORM.init({
    entities: [Raw],
    dbName: ':memory:',
    encryption: { keys: { 1: Buffer.alloc(32, 1) } },
  });
  await orm.schema.create();

  const email = orm.encryption.encrypt(Raw, 'email', 'Jon@Snow.com');
  const age = orm.encryption.encrypt(Raw, 'age', 42);
  const hash = orm.encryption.blindIndex(Raw, 'email', 'Jon@Snow.com');
  expect(hash).toBe(orm.encryption.blindIndex(Raw, 'email', 'jon@snow.com'));
  await orm.em.execute('insert into raw (email, email_blind_index, age) values (?, ?, ?)', [email, hash, age]);

  const [row] = await orm.em.execute('select * from raw where email_blind_index = ?', [hash]);
  expect(orm.encryption.decrypt(Raw, 'email', row.email)).toBe('Jon@Snow.com');
  expect(orm.encryption.decrypt(Raw, 'age', row.age)).toBe(42);
  await expect(orm.em.findOneOrFail(Raw, { email: 'JON@snow.com' })).resolves.toMatchObject({ age: 42 });
  expect(() => orm.encryption.encrypt(Raw, 'id', 1)).toThrow('Raw.id is not an encrypted property');
  await orm.close();
});

test('properties of object and array embeddables cannot be encrypted', async () => {
  const Address = defineEntity({
    name: 'Address',
    embeddable: true,
    properties: { city: p.string(), street: p.string().encrypted() },
  });
  const init = (address: () => any) => {
    const User = defineEntity({ name: 'User', properties: { id: p.integer().primary(), address } });
    return MikroORM.init({ entities: [User, Address], dbName: ':memory:' });
  };

  await expect(init(() => p.embedded(Address).object())).rejects.toThrow(
    "User.address is stored as JSON, so its property 'street' cannot be encrypted. Encrypted properties are supported only in inline embeddables.",
  );
  await expect(init(() => p.embedded(Address).array())).rejects.toThrow(
    "User.address is stored as JSON, so its property 'street' cannot be encrypted.",
  );
  const orm = await init(() => p.embedded(Address));
  await orm.close();
});
