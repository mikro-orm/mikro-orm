import { defineEntity, p } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';

const UserV0 = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    label: p.string().generated(`(name || '!') stored`).nullable(),
    phone: p.string().nullable(),
    upper: p.string().generated(`(upper(name)) stored`).nullable(),
  },
  triggers: [
    {
      name: 'user_phone',
      timing: 'after',
      events: ['insert'],
      body: `update user set phone = '123' where id = new.id`,
    },
  ],
});

// `name` becomes nullable, which sqlite can only do by rebuilding the table
const UserV1 = defineEntity({
  name: 'User',
  properties: {
    id: p.integer().primary(),
    name: p.string().nullable(),
    label: p.string().generated(`(name || '?') stored`).nullable(),
  },
});

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({ entities: [UserV0], dbName: ':memory:' });
  await orm.schema.create();
  await orm.em.insert(UserV0, { id: 1, name: 'n1' });
  orm.discoverEntity(UserV1, UserV0);
});

afterEach(() => orm.close(true));

test('safe schema update keeps removed columns and triggers when the table is rebuilt', async () => {
  await orm.schema.update({ safe: true });
  await orm.em.insert(UserV1, { id: 2 });

  await expect(orm.em.execute('select * from user')).resolves.toEqual([
    { id: 1, name: 'n1', label: 'n1?', phone: '123', upper: 'N1' },
    { id: 2, name: null, label: null, phone: '123', upper: null },
  ]);
});

test('schema update still drops removed columns and triggers without the safe mode', async () => {
  await orm.schema.update();
  await orm.em.insert(UserV1, { id: 2 });

  await expect(orm.em.execute('select * from user')).resolves.toEqual([
    { id: 1, name: 'n1', label: 'n1?' },
    { id: 2, name: null, label: null },
  ]);
});
