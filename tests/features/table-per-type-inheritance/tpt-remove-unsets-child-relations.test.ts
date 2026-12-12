import { MikroORM } from '@mikro-orm/sqlite';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity()
class Toy {
  @PrimaryKey()
  id!: number;
}

@Entity({ inheritance: 'tpt' })
class Animal {
  @PrimaryKey()
  id!: number;
}

@Entity()
class Dog extends Animal {
  @Property({ nullable: true })
  breed?: string;

  @ManyToOne(() => Toy, { nullable: true })
  toy?: Toy;

  @ManyToOne(() => Animal, { nullable: true })
  mate?: Animal;
}

@Entity()
class Cat extends Animal {
  @Property({ nullable: true })
  color?: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Toy, Animal, Dog, Cat],
    dbName: ':memory:',
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.close(true);
});

test('removed entity is unset from a relation declared on a TPT child', async () => {
  const em = orm.em.fork();
  const toy = em.create(Toy, {});
  const dog = em.create(Dog, { toy });
  await em.flush();
  em.clear();

  const loaded = await em.findOneOrFail(Dog, dog.id, { populate: ['toy'] });
  await em.remove(loaded.toy!).flush();
  expect(loaded.toy).toBeUndefined();

  loaded.breed = 'changed';
  await em.flush();
  await expect(orm.em.fork().findOne(Toy, toy.id)).resolves.toBeNull();
});

test('removed TPT child is unset from a sibling relation typed to the TPT root', async () => {
  const em = orm.em.fork();
  const mate = em.create(Cat, {});
  const dog = em.create(Dog, { mate });
  await em.flush();
  em.clear();

  const loaded = await em.findOneOrFail(Dog, dog.id, { populate: ['mate'] });
  expect(loaded.mate).toBeInstanceOf(Cat);
  await em.remove(loaded.mate!).flush();
  expect(loaded.mate).toBeUndefined();

  loaded.breed = 'changed';
  await em.flush();
  await expect(orm.em.fork().findOne(Animal, mate.id)).resolves.toBeNull();
});
