import { MikroORM, PrimaryKeyProp, Type } from '@mikro-orm/sqlite';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { mockLogger } from '../../helpers.js';

@Entity()
class Organization {
  @PrimaryKey({ type: 'string' })
  id!: string;
}

@Entity()
class Inbox {
  [PrimaryKeyProp]?: ['id', 'organization'];

  @PrimaryKey({ type: 'string', defaultRaw: '(lower(hex(randomblob(16))))' })
  id!: string;

  @ManyToOne(() => Organization, { primary: true })
  organization!: Organization;
}

/** both relations map `organization_id` */
@Entity()
class InboxItem {
  [PrimaryKeyProp]?: ['organization', 'inbox', 'type'];

  @ManyToOne(() => Organization, { primary: true })
  organization!: Organization;

  @ManyToOne(() => Inbox, { primary: true, joinColumns: ['inbox_id', 'organization_id'] })
  inbox!: Inbox;

  @PrimaryKey({ type: 'string' })
  type!: string;
}

@Entity()
class Thread {
  [PrimaryKeyProp]?: ['id', 'inbox'];

  @PrimaryKey({ type: 'string', defaultRaw: '(lower(hex(randomblob(16))))' })
  id!: string;

  @ManyToOne(() => Inbox, { primary: true })
  inbox!: Inbox;
}

class PrefixedType extends Type<string, string> {
  override convertToDatabaseValue(value?: string) {
    return value?.replace(/^tag:/, '') as string;
  }

  override convertToJSValue(value: string) {
    return `tag:${value}`;
  }

  override getColumnType() {
    return 'text';
  }
}

@Entity()
class Tag {
  [PrimaryKeyProp]?: ['id', 'organization'];

  @PrimaryKey({ type: PrefixedType, defaultRaw: '(lower(hex(randomblob(16))))' })
  id!: string;

  @ManyToOne(() => Organization, { primary: true })
  organization!: Organization;
}

@Entity()
class Message {
  @PrimaryKey({ type: 'number' })
  id!: number;

  @Property({ type: 'string' })
  subject!: string;

  @ManyToOne(() => Inbox, { nullable: true })
  inbox?: Inbox | null;

  @ManyToOne(() => Thread, { nullable: true })
  thread?: Thread | null;

  @ManyToOne(() => Tag, { nullable: true })
  tag?: Tag | null;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [Organization, Inbox, InboxItem, Thread, Tag, Message],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.clear();
  await orm.em.fork().insert(Organization, { id: 'org-1' });
});

afterAll(() => orm.close(true));

test('composite PK with a composite FK sharing a column with another relation', async () => {
  const em = orm.em.fork();
  const inbox = em.create(Inbox, { organization: 'org-1' });
  em.create(InboxItem, { organization: 'org-1', inbox, type: 'a' });
  em.create(InboxItem, { organization: 'org-1', inbox, type: 'b' });
  await em.flush();

  await expect(em.execute('select * from inbox_item order by type')).resolves.toEqual([
    { organization_id: 'org-1', inbox_id: inbox.id, type: 'a' },
    { organization_id: 'org-1', inbox_id: inbox.id, type: 'b' },
  ]);

  // the snapshot holds the whole FK too
  const mock = mockLogger(orm);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('composite FK without another relation covering its columns', async () => {
  const em = orm.em.fork();
  const inbox = em.create(Inbox, { organization: 'org-1' });
  em.create(Message, { subject: 'm1', inbox });
  await em.flush();

  await expect(em.execute('select inbox_id, inbox_organization_id from message')).resolves.toEqual([
    { inbox_id: inbox.id, inbox_organization_id: 'org-1' },
  ]);

  const mock = mockLogger(orm);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('composite FK targeting a nested composite PK', async () => {
  const em = orm.em.fork();
  const inbox = em.create(Inbox, { organization: 'org-1' });
  const thread = em.create(Thread, { inbox });
  em.create(Message, { subject: 'm1', thread });
  await em.flush();

  await expect(
    em.execute('select thread_id, thread_inbox_id, thread_inbox_organization_id from message'),
  ).resolves.toEqual([{ thread_id: thread.id, thread_inbox_id: inbox.id, thread_inbox_organization_id: 'org-1' }]);

  const mock = mockLogger(orm);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();
});

test('composite FK targeting a generated PK with a custom type', async () => {
  const em = orm.em.fork();
  const tag = em.create(Tag, { organization: 'org-1' });
  em.create(Message, { subject: 'm1', tag });
  await em.flush();

  expect(tag.id).toMatch(/^tag:/);
  await expect(em.execute('select tag_id, tag_organization_id from message')).resolves.toEqual([
    { tag_id: tag.id.substring(4), tag_organization_id: 'org-1' },
  ]);

  const mock = mockLogger(orm);
  await em.flush();
  expect(mock).not.toHaveBeenCalled();
});
