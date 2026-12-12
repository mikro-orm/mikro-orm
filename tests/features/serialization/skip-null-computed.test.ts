import { serialize } from '@mikro-orm/core';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sql-js';

@Entity()
class Subscription {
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
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Subscription],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
});

afterAll(() => orm.close(true));

test('skipNull omits null computed properties and methods', () => {
  const subscription = orm.em.create(Subscription, { id: 1, email: null });

  expect(serialize(subscription)).toEqual({ id: 1, email: null, address: null, preferredAddress: null });
  expect(serialize(subscription, { skipNull: true })).toEqual({ id: 1 });

  subscription.email = 'person@example.com';
  expect(serialize(subscription, { skipNull: true })).toEqual({
    id: 1,
    email: 'person@example.com',
    address: 'person@example.com',
    preferredAddress: 'person@example.com',
  });
});
