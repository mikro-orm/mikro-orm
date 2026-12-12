import { MikroORM, Opt, Type } from '@mikro-orm/sqlite';
import { Entity, Formula, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

class UpperType extends Type<string, string> {
  override convertToJSValueSQL(key: string): string {
    return `upper(${key})`;
  }
}

@Entity()
class WithJson {
  @PrimaryKey()
  id!: number;

  @Property({ type: 'json', nullable: true })
  meta?: Record<string, unknown>;
}

@Entity()
class WithSqlConversionOnly {
  @PrimaryKey()
  id!: number;

  @Property({ type: UpperType })
  code!: string;

  @Property({ lazy: true, nullable: true })
  notes?: string;
}

@Entity()
class WithMultipleFormulas {
  @PrimaryKey()
  id!: number;

  @Property()
  firstName!: string;

  @Property()
  lastName!: string;

  @Formula(cols => `${cols.firstName} || ' ' || ${cols.lastName}`, { lazy: true })
  fullName?: Opt<string>;

  @Formula(cols => `upper(${cols.lastName})`, { lazy: true })
  upperLast?: Opt<string>;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [WithJson, WithSqlConversionOnly, WithMultipleFormulas],
  });
  await orm.schema.refresh();

  orm.em.create(WithJson, { meta: { a: 1 } });
  orm.em.create(WithSqlConversionOnly, { code: 'abc', notes: 'secret' });
  orm.em.create(WithMultipleFormulas, { firstName: 'Ada', lastName: 'Lovelace' });
  await orm.em.flush();
  orm.em.clear();
});

afterAll(async () => {
  await orm.close(true);
});

test('json column without SQL conversion is hydrated', async () => {
  const rows = await orm.em.fork().find(WithJson, {});
  expect(rows).toHaveLength(1);
  expect(rows[0].meta).toEqual({ a: 1 });
});

test('SQL conversion applies with populated, unpopulated and excluded lazy property', async () => {
  const populated = await orm.em.fork().find(WithSqlConversionOnly, {}, { populate: ['notes'] });
  expect(populated[0].code).toBe('ABC');
  expect(populated[0].notes).toBe('secret');

  const unpopulated = await orm.em.fork().find(WithSqlConversionOnly, {});
  expect(unpopulated[0].code).toBe('ABC');
  expect(unpopulated[0].notes).toBeUndefined();

  const excluded = await orm.em.fork().find(WithSqlConversionOnly, {}, { exclude: ['notes'] });
  expect(excluded[0].code).toBe('ABC');
});

test('lazy formulas are evaluated only when populated', async () => {
  const unpopulated = await orm.em.fork().find(WithMultipleFormulas, {});
  expect(unpopulated[0].fullName).toBeUndefined();
  expect(unpopulated[0].upperLast).toBeUndefined();

  const populated = await orm.em.fork().find(WithMultipleFormulas, {}, { populate: ['fullName', 'upperLast'] });
  expect(populated[0].fullName).toBe('Ada Lovelace');
  expect(populated[0].upperLast).toBe('LOVELACE');
});
