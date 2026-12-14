import { MikroORM } from '@mikro-orm/postgresql';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'item', schema: 'same_name_a' })
class ItemA {
  @PrimaryKey()
  id!: number;

  @Property({ comment: 'name in schema a' })
  name!: string;
}

@Entity({ tableName: 'item', schema: 'same_name_b' })
class ItemB {
  @PrimaryKey()
  id!: number;

  @Property({ comment: 'name in schema b' })
  name!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [ItemA, ItemB],
    dbName: 'mikro_orm_test_same_table_name',
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.schema.drop();
  await orm.close(true);
});

test('columns are read from their own schema when another schema has a table with the same name', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff).toBe('');
});
