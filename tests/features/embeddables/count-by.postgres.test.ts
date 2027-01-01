import { MikroORM, defineEntity, p } from '@mikro-orm/postgresql';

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
    meta: () => p.embedded(Geo).object(),
    zones: () => p.embedded(Geo).array(),
  },
});

const Shop = defineEntity({
  name: 'Shop',
  properties: {
    id: p.integer().primary(),
    address: () => p.embedded(Address),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Geo, Address, Shop],
    dbName: 'mikro_orm_test_embeddables_count_by',
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.schema.dropDatabase();
  await orm.close(true);
});

test('em.countBy keeps groups with different object embeddable values apart', async () => {
  const em = orm.em.fork();
  em.create(Shop, { id: 1, address: { city: 'Prague', meta: { zone: 'X' }, zones: [{ zone: 'A' }] } });
  em.create(Shop, { id: 2, address: { city: 'Prague', meta: { zone: 'X' }, zones: [{ zone: 'B' }] } });
  em.create(Shop, { id: 3, address: { city: 'Prague', meta: { zone: 'Y' }, zones: [{ zone: 'B' }] } });
  await em.flush();

  expect(await em.countBy(Shop, 'address')).toEqual({
    'Prague~~~{"zone":"X"}~~~[{"zone":"A"}]': 1,
    'Prague~~~{"zone":"X"}~~~[{"zone":"B"}]': 1,
    'Prague~~~{"zone":"Y"}~~~[{"zone":"B"}]': 1,
  });
});
