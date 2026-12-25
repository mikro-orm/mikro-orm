import { Cascade, Collection } from '@mikro-orm/core';
import {
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sqlite';

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Property({ unique: true })
  email!: string;

  @OneToMany(() => Session, s => s.user, { cascade: [Cascade.PERSIST, Cascade.REMOVE] })
  sessions = new Collection<Session>(this);
}

@Entity()
class Session {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => User)
  user!: User;

  @OneToMany(() => Token, t => t.session, { orphanRemoval: true })
  tokens = new Collection<Token>(this);
}

@Entity()
class Token {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Session)
  session!: Session;
}

@Entity()
class Device {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => User, { nullable: true })
  user?: User;
}

@Entity()
class Login {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Device)
  device!: Device;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User, Session, Token, Device, Login],
    dbName: ':memory:',
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  const user = orm.em.create(User, { email: 'foo@bar.com' });
  const session = orm.em.create(Session, { user });
  orm.em.create(Token, { session });
  await orm.em.flush();
  orm.em.clear();
});

afterAll(() => orm.close(true));

test('removed rows referencing an early-deleted row are deleted before it', async () => {
  const user = await orm.em.findOneOrFail(User, { email: 'foo@bar.com' }, { populate: ['sessions.tokens'] });
  orm.em.remove(user);
  const user2 = orm.em.create(User, { email: 'foo@bar.com' });
  await orm.em.flush();
  orm.em.clear();

  const users = await orm.em.findAll(User);
  expect(users.map(u => u.id)).toEqual([user2.id]);
  expect(await orm.em.count(Session)).toBe(0);
  expect(await orm.em.count(Token)).toBe(0);
});

test('removed rows with a `set null` FK to an early-deleted row keep their regular delete', async () => {
  const user = await orm.em.findOneOrFail(User, { email: 'foo@bar.com' }, { populate: ['sessions.tokens'] });
  const device = orm.em.create(Device, { user });
  const device2 = orm.em.create(Device, {});
  const login = orm.em.create(Login, { device });
  await orm.em.flush();

  // the login moves to another device in the same flush, so the old device can only be deleted after that update
  login.device = device2;
  orm.em.remove(device);
  orm.em.remove(user);
  orm.em.create(User, { email: 'foo@bar.com' });
  await orm.em.flush();
  orm.em.clear();

  expect(await orm.em.count(Device)).toBe(1);
  expect(await orm.em.count(Session)).toBe(0);
});
