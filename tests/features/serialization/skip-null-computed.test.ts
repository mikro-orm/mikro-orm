import { OptionalProps, serialize, type Dictionary } from '@mikro-orm/core';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sql-js';

const contact = { email: null, tags: [{ label: null }] };
const recipients: object[] = [];

@Entity()
class Subscription {
  [OptionalProps]?: 'details';

  @PrimaryKey()
  id!: number;

  @Property({ type: 'string', nullable: true })
  email?: string | null;

  @Property({ type: 'string', nullable: true, persist: false })
  get address(): string | null {
    return this.email ?? null;
  }

  @Property({ type: 'string', nullable: true, persist: false })
  preferredAddress(): string | null {
    return this.email ?? null;
  }

  @Property({ type: 'json', persist: false })
  get details() {
    return contact;
  }

  @Property({ type: 'json', persist: false })
  contactList() {
    return [contact];
  }
}

@Entity()
class Newsletter {
  @PrimaryKey()
  id!: number;

  @Property({ type: 'json', persist: false })
  recipients() {
    return recipients;
  }
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Subscription, Newsletter],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
});

afterAll(() => orm.close(true));

test('skipNull omits null computed properties and methods', () => {
  const subscription = orm.em.create(Subscription, { id: 1, email: null });

  expect(serialize(subscription)).toEqual({
    id: 1,
    email: null,
    address: null,
    preferredAddress: null,
    details: { email: null, tags: [{ label: null }] },
    contactList: [{ email: null, tags: [{ label: null }] }],
  });
  expect(serialize(subscription, { skipNull: true })).toEqual({
    id: 1,
    details: { tags: [{}] },
    contactList: [{ tags: [{}] }],
  });
  expect(contact).toEqual({ email: null, tags: [{ label: null }] });

  subscription.email = 'person@example.com';
  expect(serialize(subscription, { skipNull: true })).toEqual({
    id: 1,
    email: 'person@example.com',
    address: 'person@example.com',
    preferredAddress: 'person@example.com',
    details: { tags: [{}] },
    contactList: [{ tags: [{}] }],
  });
});

test('skipNull keeps entities returned from computed properties by reference', () => {
  const subscription = orm.em.create(Subscription, { id: 2, email: null });
  recipients.push(subscription);

  const dto = serialize(orm.em.create(Newsletter, { id: 1 }), { skipNull: true }) as Dictionary;
  expect(dto.recipients[0]).toBe(subscription);
});
