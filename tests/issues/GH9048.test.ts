import { MikroORM, Type } from '@mikro-orm/sqlite';
import {
  Embeddable,
  Embedded,
  Entity,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

// not null-safe, as the property is required
class UpperCaseType extends Type<string, string> {
  override convertToDatabaseValue(value: string) {
    return value.toUpperCase();
  }

  override getColumnType() {
    return 'text';
  }
}

@Embeddable()
class Geo {
  @Property({ type: 'number', nullable: true })
  lat?: number;
}

@Embeddable()
class Address {
  @Property({ type: 'string' })
  street!: string;

  @Property({ type: UpperCaseType })
  country!: string;

  @Property({ type: 'json', nullable: true })
  tags?: string[] | null;

  @Embedded(() => Geo, { nullable: true })
  geo?: Geo | null;

  @Property({ type: 'string', persist: false })
  label?: string;
}

@Entity()
class User {
  @PrimaryKey({ type: 'number' })
  id!: number;

  @Property({ type: 'string' })
  name!: string;

  @Embedded(() => Address, { nullable: true })
  address?: Address | null;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  await orm.em.insert(User, {
    id: 1,
    name: 'Foo',
    address: { street: 'Main St', country: 'cz', tags: ['home'], geo: { lat: 1 } },
  });
});

afterAll(() => orm.close(true));

async function getRow() {
  const [row] = await orm.em.getConnection().execute('select * from user');
  return row;
}

test('GH #9048: nativeUpdate clears an inline embeddable set to null', async () => {
  await orm.em.nativeUpdate(User, { id: 1 }, { name: 'Bar', address: null });
  expect(await getRow()).toEqual({
    id: 1,
    name: 'Bar',
    address_street: null,
    address_country: null,
    address_tags: null,
    address_geo_lat: null,
  });
});

test('GH #9048: nativeUpdate works when the inline embeddable is the only updated property', async () => {
  await orm.em.nativeUpdate(User, { id: 1 }, { address: null });
  expect(await getRow()).toMatchObject({ name: 'Foo', address_street: null, address_geo_lat: null });
});

test('GH #9048: nativeUpdate clears a nested inline embeddable set to null', async () => {
  await orm.em.nativeUpdate(
    User,
    { id: 1 },
    { address: { street: 'Main St', country: 'cz', tags: ['home'], geo: null } },
  );
  expect(await getRow()).toMatchObject({ address_street: 'Main St', address_tags: '["home"]', address_geo_lat: null });
});
