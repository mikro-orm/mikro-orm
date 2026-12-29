import { Collection, Ref } from '@mikro-orm/core';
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
class Account {
  @PrimaryKey()
  id!: number;

  @OneToMany(() => AccountMember, m => m.account)
  members = new Collection<AccountMember>(this);
}

@Entity()
class AccountMember {
  @PrimaryKey()
  id!: number;

  @Property()
  userId!: string;

  @ManyToOne(() => Account, { ref: true })
  account!: Ref<Account>;
}

@Entity()
class Project {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @ManyToOne(() => Account, { ref: true })
  account!: Ref<Account>;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [Account, AccountMember, Project],
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const account = em.create(Account, { id: 1 });
  em.create(AccountMember, { id: 1, userId: 'u2', account });
  em.create(Project, { id: 1, name: 'Demo', account });
  await em.flush();
});

afterAll(() => orm.close(true));

test.each(['before', 'after'])('GH #8981: $some on a relation with the primary key %s it', async order => {
  const permission = { members: { $some: { userId: 'u1' } } };
  const account = order === 'before' ? { id: 1, ...permission } : { ...permission, id: 1 };
  const em = orm.em.fork();

  await expect(em.count(Project, { id: 1, account })).resolves.toBe(0);
  await expect(
    em.count(Project, { id: 1, account: { ...account, members: { $some: { userId: 'u2' } } } }),
  ).resolves.toBe(1);
});
