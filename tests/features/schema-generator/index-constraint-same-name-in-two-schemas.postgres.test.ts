import { DeferMode, MikroORM } from '@mikro-orm/postgresql';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider, Unique } from '@mikro-orm/decorators/legacy';

@Entity({ tableName: 'item', schema: 'index_constraint_a' })
@Unique({ name: 'item_code_unique', properties: ['code'], deferMode: DeferMode.INITIALLY_DEFERRED })
class ItemA {
  @PrimaryKey()
  id!: number;

  @Property()
  code!: string;
}

@Entity({ tableName: 'item', schema: 'index_constraint_b' })
@Unique({ name: 'item_code_unique', properties: ['code'] })
class ItemB {
  @PrimaryKey()
  id!: number;

  @Property()
  code!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [ItemA, ItemB],
    dbName: 'mikro_orm_test_index_constraint_same_name',
  });
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.schema.drop();
  await orm.close(true);
});

test('indexes are matched with the constraint of their own table when another schema has one with the same name', async () => {
  const diff = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff).toBe('');
});
