import { MikroORM } from '@mikro-orm/sqlite';
import { Entity, OneToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity({ abstract: true, discriminatorColumn: 'type' })
abstract class Event {
  @PrimaryKey()
  id!: number;

  @Property({ nullable: true })
  name?: string;

  // owning 1:1 typed to the abstract STI root, no inverse side
  @OneToOne(() => Event, { nullable: true, owner: true })
  pending?: Event;
}

@Entity({ discriminatorValue: 'visit' })
class Visit extends Event {}

@Entity({ discriminatorValue: 'run' })
class Run extends Event {}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Event, Visit, Run],
    dbName: ':memory:',
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.close(true);
});

test('GH #8897: removed STI entity is unset from a sibling subtype referencing it via a relation typed to the root', async () => {
  const em = orm.em.fork();
  const pending = em.create(Run, {});
  const origin = em.create(Visit, { pending });
  await em.flush();
  em.clear();

  const loadedOrigin = await em.findOneOrFail(Visit, origin.id, { populate: ['pending'] });
  expect(loadedOrigin.pending).toBeInstanceOf(Run);
  await em.remove(loadedOrigin.pending!).flush();
  expect(loadedOrigin.pending).toBeUndefined();

  // a later flush touching the referrer must not re-insert the removed entity
  loadedOrigin.name = 'changed';
  await em.flush();

  const check = orm.em.fork();
  await expect(check.findOne(Event, pending.id)).resolves.toBeNull();
  const reloaded = await check.findOneOrFail(Visit, origin.id);
  expect(reloaded.name).toBe('changed');
  expect(reloaded.pending).toBeNull();
});
