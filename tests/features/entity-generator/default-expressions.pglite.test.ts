import { MikroORM } from '@mikro-orm/pglite';
import { EntityGenerator } from '@mikro-orm/entity-generator';

test('numeric and date defaults are valid values of their properties', async () => {
  const orm = await MikroORM.init({
    dbName: 'memory://',
    discovery: { warnWhenNoEntities: false },
    extensions: [EntityGenerator],
  });
  await orm.schema.execute(`
    create table book (
      id int primary key,
      rating double precision not null default -0.5,
      views double precision not null default 100000000000,
      balance numeric(10,2) not null default -1.5,
      score double precision not null default random() * 10,
      meta jsonb not null default '{}',
      created_at timestamptz not null default '2024-01-01 10:00:00+00'
    );
  `);
  const [src] = await orm.entityGenerator.generate({ entityDefinition: 'defineEntity' });
  await orm.close(true);
  expect(src).toMatchSnapshot();
});
