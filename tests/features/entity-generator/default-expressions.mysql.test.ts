import { MikroORM } from '@mikro-orm/mysql';
import { EntityGenerator } from '@mikro-orm/entity-generator';

test('expression defaults are not mistaken for strings', async () => {
  const orm = await MikroORM.init({
    dbName: 'mikro_orm_test_default_expressions_eg',
    port: 3308,
    discovery: { warnWhenNoEntities: false },
    extensions: [EntityGenerator],
  });
  await orm.schema.ensureDatabase();
  await orm.schema.execute(`
    drop table if exists book;
    create table book (
      id int primary key,
      token varchar(36) not null default (uuid()),
      label varchar(36) not null default 'uuid()',
      note varchar(36) not null default 'current_timestamp',
      active tinyint(1) not null default (false),
      slug varchar(36) not null default (concat('it''s', uuid())),
      pages int not null default (1 + 2),
      price decimal(10,2) not null default 1.5,
      meta json not null default (json_object()),
      tags json not null default ('[]'),
      released date not null default '2024-01-01',
      opens time not null default '10:00:00',
      created_at datetime not null default '2024-01-01 10:00:00',
      updated_at datetime not null default current_timestamp
    );
  `);
  const [src] = await orm.entityGenerator.generate({ entityDefinition: 'defineEntity' });
  await orm.schema.dropDatabase();
  await orm.close(true);
  expect(src).toMatchSnapshot();
});
