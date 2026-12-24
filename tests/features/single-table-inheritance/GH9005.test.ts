import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';

const Animal = defineEntity({
  name: 'Animal',
  abstract: true,
  discriminatorColumn: 'type',
  properties: { id: p.integer().primary(), name: p.string() },
});

const Dog = defineEntity({ name: 'Dog', extends: Animal, discriminatorValue: 'dog', properties: {} });

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({ entities: [Animal, Dog], dbName: ':memory:' });
  await orm.schema.create();
});

afterAll(() => orm.close(true));

test('native inserts and upserts fill the discriminator column of an STI child', async () => {
  const em = orm.em.fork();
  await em.insert(Dog, { id: 1, name: 'a' });
  await em.insertMany(Dog, [{ id: 2, name: 'b' }]);
  await em.upsert(Dog, { id: 3, name: 'c' });
  await em.upsertMany(Dog, [{ id: 4, name: 'd' }]);
  await em.createQueryBuilder(Dog).insert({ id: 5, name: 'e' }).execute();
  await em
    .createQueryBuilder(Dog)
    .insert([{ id: 6, name: 'f' }])
    .execute();

  await expect(orm.em.fork().count(Dog)).resolves.toBe(6);
});
