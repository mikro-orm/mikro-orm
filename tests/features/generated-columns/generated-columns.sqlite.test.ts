import { MikroORM, Opt } from '@mikro-orm/sqlite';
import { Entity, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Property({ length: 50 })
  firstName!: string;

  @Property({ length: 50 })
  lastName!: string;

  @Property({ length: 100, generated: cols => `(${cols.firstName} || ' ' || ${cols.lastName}) virtual` })
  fullName!: string & Opt;

  @Property({ columnType: `text generated always as (first_name || ' ' || last_name) virtual` })
  fullName2!: string & Opt;
}

@Entity({ tableName: 'user' })
class User1 {
  @PrimaryKey()
  id!: number;

  @Property({ length: 50 })
  firstName!: string;

  @Property({ length: 50 })
  lastName!: string;

  @Property({ length: 100, generated: cols => `(${cols.lastName} || ' ' || ${cols.firstName}) virtual` })
  fullName!: string & Opt;

  @Property({ columnType: `text generated always as (first_name || ' ' || last_name) virtual` })
  fullName2!: string & Opt;
}

@Entity()
class Foo {
  @PrimaryKey()
  id!: number;

  @Property()
  col1!: string;

  @Property()
  col2!: string;

  @Property({ unique: true })
  col3!: string;

  @Property({
    generated: `(CASE WHEN (col1 IS NOT NULL) THEN 'one' WHEN (col2 IS NOT NULL) THEN 'two' WHEN (col3 IS NOT NULL) THEN 'three' ELSE 'four' END) STORED`,
    type: 'text',
  })
  generated?: string;

  @Property({
    generated: `(col1 + ' ' + col2) STORED`,
    type: 'text',
  })
  generated2?: string;
}

@Entity({ tableName: 'foo' })
class Foo1 {
  @PrimaryKey()
  id!: number;

  @Property()
  col1!: string;

  @Property()
  col2!: string;

  @Property({ unique: true })
  col3!: string;

  @Property({
    generated: `(CASE WHEN (col1 IS NOT NULL) THEN 'one' WHEN (col2 IS NOT NULL) THEN 'two' WHEN (col3 IS NOT NULL) THEN 'three' ELSE 'four' END) STORED`,
    type: 'text',
  })
  generated?: string;

  @Property({
    generated: `(col1 + ' ' + col2) STORED`,
    type: 'text',
  })
  generated2?: string;
}

@Entity()
class Item {
  @PrimaryKey()
  id!: number;

  @Property()
  price!: number;

  @Property({ type: 'integer', generated: '(price * 2) stored', nullable: true })
  doubled?: number;

  @Property({ type: 'integer', generated: '(price * 3) virtual', nullable: true })
  tripled?: number;

  @Property({ columnType: 'integer generated always as (price * 4) stored', nullable: true })
  quadrupled?: number;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [User, Foo],
    dbName: ':memory:',
  });

  await orm.schema.refresh();
});

afterAll(() => orm.close(true));

test('validation', async () => {
  const user = orm.em.create(User, {
    firstName: 'First',
    lastName: 'Last',
  });
  await orm.em.flush();

  expect(user).toEqual({
    id: 1,
    firstName: 'First',
    lastName: 'Last',
    fullName: 'First Last',
    fullName2: 'First Last',
  });

  user.lastName = 'Changed';
  await orm.em.flush();

  expect(user).toEqual({
    id: 1,
    firstName: 'First',
    lastName: 'Changed',
    fullName: 'First Changed',
    fullName2: 'First Changed',
  });

  const u = await orm.em.fork().findOneOrFail(User, 1);

  expect(u).toEqual({
    id: 1,
    firstName: 'First',
    lastName: 'Changed',
    fullName: 'First Changed',
    fullName2: 'First Changed',
  });
});

test('schema', async () => {
  const createSQL = await orm.schema.getCreateSchemaSQL();
  expect(createSQL).toMatchSnapshot();
  const updateSQL = await orm.schema.getUpdateSchemaSQL();
  expect(updateSQL).toBe('');

  orm.discoverEntity([User1, Foo1], [User, Foo]);
  const diff1 = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  expect(diff1).toMatchSnapshot();
  await orm.schema.execute(diff1);

  const updateSQL2 = await orm.schema.getUpdateSchemaSQL();
  expect(updateSQL2).toBe('');
});

test('nullable generated columns are not dropped and re-added by schema update', async () => {
  const orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Item],
    dbName: ':memory:',
  });
  await orm.schema.create();
  await orm.em.insert(Item, { price: 21 });

  await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');
  await orm.schema.update();

  await expect(orm.em.findOneOrFail(Item, 1)).resolves.toMatchObject({ doubled: 42, tripled: 63, quadrupled: 84 });
  await orm.close(true);
});
