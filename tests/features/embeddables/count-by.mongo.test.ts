import { MikroORM, defineEntity, p } from '@mikro-orm/mongodb';

const Geo = defineEntity({
  name: 'Geo',
  embeddable: true,
  properties: {
    zone: p.string(),
  },
});

const Address = defineEntity({
  name: 'Address',
  embeddable: true,
  properties: {
    city: p.string(),
    geo: () => p.embedded(Geo),
    label: p.string().persist(false).nullable(),
  },
});

const Shop = defineEntity({
  name: 'Shop',
  properties: {
    _id: p.integer().primary(),
    type: p.string(),
    address: () => p.embedded(Address),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Geo, Address, Shop],
    dbName: 'mikro_orm_test_embeddables_count_by',
  });
  await orm.schema.clear();
});

afterAll(async () => {
  await orm.schema.drop();
  await orm.close(true);
});

test('em.countBy groups by all fields of an inline embeddable', async () => {
  const em = orm.em.fork();
  em.create(Shop, { _id: 1, type: 'a', address: { city: 'Prague', geo: { zone: 'A' } } });
  em.create(Shop, { _id: 2, type: 'a', address: { city: 'Prague', geo: { zone: 'A' } } });
  em.create(Shop, { _id: 3, type: 'a', address: { city: 'Prague', geo: { zone: 'B' } } });
  em.create(Shop, { _id: 4, type: 'b', address: { city: 'Brno', geo: { zone: 'A' } } });
  await em.flush();

  expect(await em.countBy(Shop, 'address')).toEqual({ 'Prague~~~A': 2, 'Prague~~~B': 1, 'Brno~~~A': 1 });
  expect(await em.countBy(Shop, ['address', 'type'])).toEqual({
    'Prague~~~A~~~a': 2,
    'Prague~~~B~~~a': 1,
    'Brno~~~A~~~b': 1,
  });
});
