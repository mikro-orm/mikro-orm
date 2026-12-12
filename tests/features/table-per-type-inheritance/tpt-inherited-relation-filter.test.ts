import { MikroORM } from '@mikro-orm/sqlite';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity()
class Owner {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

@Entity({ inheritance: 'tpt' })
abstract class Vehicle {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Owner)
  owner!: Owner;
}

@Entity()
class Car extends Vehicle {
  @Property()
  brand!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [Owner, Vehicle, Car],
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.close(true);
});

test('TPT child can be filtered by a relation inherited from the parent', async () => {
  orm.em.create(Car, { owner: orm.em.create(Owner, { name: 'Alice' }), brand: 'Skoda' });
  orm.em.create(Car, { owner: orm.em.create(Owner, { name: 'Bob' }), brand: 'Tatra' });
  await orm.em.flush();
  orm.em.clear();

  const cars = await orm.em.find(Car, { owner: { name: 'Alice' } });
  expect(cars).toHaveLength(1);
  expect(cars[0].brand).toBe('Skoda');
});
