import { MikroORM, type TriggerDef } from '@mikro-orm/sqlite';
import {
  Check,
  Embeddable,
  Embedded,
  Entity,
  Filter,
  Index,
  PrimaryKey,
  Property,
  Trigger,
  Unique,
} from '@mikro-orm/decorators/es';

// Class decorators run bottom-up, so those placed above `@Entity()` run after it has copied the decorator metadata.

const trigger = (name: string): TriggerDef<any> => ({ name, timing: 'after', events: ['insert'], body: 'select 1' });

async function discover(...entities: (new () => object)[]) {
  const orm = await MikroORM.init({ dbName: ':memory:', entities });
  const sql = await orm.schema.getCreateSchemaSQL({ wrap: false });
  await orm.close();

  return { sql, meta: (entity: new () => object) => orm.getMetadata().get(entity) };
}

const triggers = (meta: { triggers: TriggerDef[] }) => meta.triggers.map(t => t.name);

test('class decorators work on both sides of @Entity()', async () => {
  const createBelow = () => {
    @Entity()
    @Trigger(trigger('trg'))
    @Index({ name: 'idx', properties: ['a', 'b'] })
    @Unique({ name: 'unq', properties: ['a', 'b'] })
    @Check({ name: 'chk', expression: 'a > 0' })
    @Filter({ name: 'flt', cond: { a: 1 } })
    class Item {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Property({ type: 'integer' })
      a!: number;

      @Property({ type: 'integer' })
      b!: number;
    }

    return Item;
  };
  const createAbove = () => {
    @Trigger(trigger('trg'))
    @Index({ name: 'idx', properties: ['a', 'b'] })
    @Unique({ name: 'unq', properties: ['a', 'b'] })
    @Check({ name: 'chk', expression: 'a > 0' })
    @Filter({ name: 'flt', cond: { a: 1 } })
    @Entity()
    class Item {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Property({ type: 'integer' })
      a!: number;

      @Property({ type: 'integer' })
      b!: number;
    }

    return Item;
  };
  const Below = createBelow();
  const Above = createAbove();
  const below = await discover(Below);
  const above = await discover(Above);

  expect(above.sql).toBe(below.sql);
  expect(above.sql).toContain('create trigger `trg`');
  expect(above.sql).toContain('create index `idx`');
  expect(above.sql).toContain('create unique index `unq`');
  expect(above.sql).toContain('constraint `chk` check (a > 0)');
  expect(Object.keys(above.meta(Above).filters)).toEqual(['flt']);

  for (const key of ['triggers', 'indexes', 'uniques', 'checks'] as const) {
    expect(above.meta(Above)[key]).toHaveLength(1);
    expect(above.meta(Above)[key]).toEqual(below.meta(Below)[key]);
  }
});

test('multiple triggers are applied bottom-up, without duplicates', async () => {
  @Trigger(trigger('t3'))
  @Trigger(trigger('t2'))
  @Entity()
  class AllAbove {
    @PrimaryKey({ type: 'integer' })
    id!: number;
  }

  @Trigger(trigger('m3'))
  @Entity()
  @Trigger(trigger('m2'))
  @Trigger(trigger('m1'))
  class Mixed {
    @PrimaryKey({ type: 'integer' })
    id!: number;
  }

  const { meta } = await discover(AllAbove, Mixed);
  expect(triggers(meta(AllAbove))).toEqual(['t2', 't3']);
  expect(triggers(meta(Mixed))).toEqual(['m1', 'm2', 'm3']);
});

test('triggers are added to those from the @Entity() options without mutating them', async () => {
  const shared = [trigger('shared')];

  @Trigger(trigger('own2'))
  @Trigger(trigger('own1'))
  @Entity({ triggers: shared })
  class WithOptions {
    @PrimaryKey({ type: 'integer' })
    id!: number;
  }

  const { meta } = await discover(WithOptions);
  expect(triggers(meta(WithOptions))).toEqual(['shared', 'own1', 'own2']);
  expect(shared).toHaveLength(1);
});

test('items added above @Entity() are inherited, but do not leak to the base class or siblings', async () => {
  @Trigger(trigger('base'))
  @Entity()
  class Base {
    @PrimaryKey({ type: 'integer' })
    id!: number;
  }

  @Trigger(trigger('first'))
  @Entity()
  class First extends Base {
    @Property({ type: 'integer' })
    a!: number;
  }

  @Trigger(trigger('second'))
  @Entity()
  class Second extends Base {
    @Property({ type: 'integer' })
    b!: number;
  }

  @Entity()
  class Third extends Base {
    @Property({ type: 'integer' })
    c!: number;
  }

  const { meta } = await discover(Base, First, Second, Third);
  expect(triggers(meta(Base))).toEqual(['base']);
  expect(triggers(meta(First))).toEqual(['base', 'first']);
  expect(triggers(meta(Second))).toEqual(['base', 'second']);
  expect(triggers(meta(Third))).toEqual(['base']);
});

test('items from a base class without @Entity() are kept', async () => {
  @Trigger(trigger('plain'))
  class Plain {
    @PrimaryKey({ type: 'integer' })
    id!: number;
  }

  @Trigger(trigger('own'))
  @Entity()
  class Child extends Plain {
    @Property({ type: 'integer' })
    a!: number;
  }

  const { meta } = await discover(Child);
  expect(triggers(meta(Child))).toEqual(['plain', 'own']);
});

test('class decorators work above @Embeddable()', async () => {
  @Index({ name: 'idx_street', properties: ['street'] })
  @Unique({ name: 'unq_zip', properties: ['zip'] })
  @Check({ name: 'chk_zip', expression: 'address_zip > 0' })
  @Embeddable()
  class Address {
    @Property({ type: 'string' })
    street!: string;

    @Property({ type: 'integer' })
    zip!: number;
  }

  @Entity()
  class Customer {
    @PrimaryKey({ type: 'integer' })
    id!: number;

    @Embedded(() => Address)
    address!: Address;
  }

  const { sql } = await discover(Customer, Address);
  expect(sql).toMatch(/create index `\w+` on `customer` \(`address_street`\)/);
  expect(sql).toMatch(/create unique index `\w+` on `customer` \(`address_zip`\)/);
  expect(sql).toContain('check (address_zip > 0)');
});
