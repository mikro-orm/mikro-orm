import { EntityMetadata, MikroORM, Opt, Type } from '@mikro-orm/sqlite';
import {
  Entity,
  Formula,
  ManyToOne,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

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

@Entity()
class Owner {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

@Entity({ inheritance: 'tpt' })
abstract class TptParent {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Owner)
  owner!: Owner;
}

@Entity()
class TptChild extends TptParent {
  @Property({ type: 'json', nullable: true })
  meta?: Record<string, unknown>;

  @Property({ nullable: true })
  notes?: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [WithJson, WithSqlConversionOnly, WithMultipleFormulas, Owner, TptParent, TptChild],
  });
  await orm.schema.refresh();

  const alice = orm.em.create(Owner, { name: 'Alice' });
  orm.em.create(WithJson, { meta: { a: 1 } });
  orm.em.create(WithSqlConversionOnly, { code: 'abc', notes: 'secret' });
  orm.em.create(WithMultipleFormulas, { firstName: 'Ada', lastName: 'Lovelace' });
  orm.em.create(TptChild, { owner: alice, meta: { tag: 'v1' }, notes: 'hidden' });
  await orm.em.flush();
  orm.em.clear();
});

afterAll(async () => {
  await orm.close(true);
});

test('skips createColumnMappingObject in buildFields when no formulas are evaluated', async () => {
  const spy = vi.spyOn(EntityMetadata.prototype, 'createColumnMappingObject');

  try {
    // JsonType defines convertToJSValueSQL on its prototype, but hasConvertToJSValueSQL is false.
    const jsonRows = await orm.em.fork().find(WithJson, {});
    expect(jsonRows).toHaveLength(1);
    expect(jsonRows[0].meta).toEqual({ a: 1 });

    // Populating lazy `notes` with no `exclude` exercises `requiresSQLConversion` as the sole trigger.
    const convertedAll = await orm.em.fork().find(WithSqlConversionOnly, {}, { populate: ['notes'] });
    expect(convertedAll).toHaveLength(1);
    expect(convertedAll[0].code).toBe('ABC');
    expect(convertedAll[0].notes).toBe('secret');

    // Unpopulated lazy prop and explicit `exclude` still convert without building a column mapping.
    const convertedLazy = await orm.em.fork().find(WithSqlConversionOnly, {});
    expect(convertedLazy[0].code).toBe('ABC');

    const excludedRows = await orm.em.fork().find(WithSqlConversionOnly, {}, { exclude: ['notes'] });
    expect(excludedRows[0].code).toBe('ABC');

    // Lazy formulas that are not populated do not trigger column mapping either.
    const unpopulated = await orm.em.fork().find(WithMultipleFormulas, {});
    expect(unpopulated).toHaveLength(1);
    expect(unpopulated[0].fullName).toBeUndefined();

    // Formula-free TPT child filtering on an inherited relation works with and without `exclude`.
    const tptPlain = await orm.em.fork().find(TptChild, { owner: { name: 'Alice' } });
    expect(tptPlain).toHaveLength(1);
    expect(tptPlain[0].meta).toEqual({ tag: 'v1' });

    const tptExcluded = await orm.em.fork().find(TptChild, { owner: { name: 'Alice' } }, { exclude: ['notes'] });
    expect(tptExcluded).toHaveLength(1);
    expect((tptExcluded[0] as TptChild).notes).toBeUndefined();

    expect(spy).not.toHaveBeenCalled();

    // Populating multiple formulas evaluates both while constructing the column mapping once.
    const populated = await orm.em.fork().find(WithMultipleFormulas, {}, { populate: ['fullName', 'upperLast'] });
    expect(populated[0].fullName).toBe('Ada Lovelace');
    expect(populated[0].upperLast).toBe('LOVELACE');
    expect(spy).toHaveBeenCalledTimes(1);
  } finally {
    spy.mockRestore();
  }
});
