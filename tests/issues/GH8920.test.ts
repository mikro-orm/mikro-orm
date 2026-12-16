import { MikroORM, Type, Utils } from '@mikro-orm/sqlite';
import {
  Embeddable,
  Embedded,
  Entity,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

// mimics `Temporal`, which is not available in all supported node versions
class Money {
  readonly #cents: number;

  constructor(cents: number) {
    this.#cents = cents;
  }

  get [Symbol.toStringTag]() {
    return 'Money';
  }

  toCents() {
    return this.#cents;
  }
}

class MoneyType extends Type<Money, number> {
  override convertToDatabaseValue(value: Money | number): number {
    return value instanceof Money ? value.toCents() : value;
  }

  override convertToJSValue(value: number): Money {
    return new Money(value);
  }

  override compareAsType(): string {
    return 'number';
  }

  override getColumnType(): string {
    return 'integer';
  }
}

// no field initializers, so a fresh instance has no own keys
class Preferences {
  declare theme?: string;
}

const sharedDefault = new Money(123);

@Embeddable()
class Price {
  @Property({ type: MoneyType })
  amount = sharedDefault;
}

@Entity()
class Product {
  @PrimaryKey({ type: 'number' })
  id!: number;

  @Property({ type: MoneyType, nullable: true })
  discount?: Money;

  @Embedded(() => Price)
  price = new Price();
}

describe('GH #8920', () => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      metadataProvider: ReflectMetadataProvider,
      entities: [Product],
      dbName: ':memory:',
    });
    await orm.schema.create();
  });

  afterAll(() => orm.close(true));

  test('discovery keeps embeddable default with internal state', () => {
    const prop = orm.getMetadata(Product).properties.price.embeddedProps.amount;
    expect(prop.default).toBe(sharedDefault);
    expect(prop.defaultRaw).toBe('123');
  });

  test('upsert and upsertMany keep values with internal state', async () => {
    await orm.em.fork().upsert(Product, { id: 1, discount: new Money(5), price: { amount: new Money(10) } });
    await orm.em.fork().upsertMany(Product, [
      { id: 2, discount: new Money(6), price: { amount: new Money(20) } },
      { id: 3, discount: new Money(7), price: { amount: new Money(30) } },
    ]);
    const products = await orm.em.fork().find(Product, {}, { orderBy: { id: 1 } });
    expect(products.map(p => p.discount!.toCents())).toEqual([5, 6, 7]);
    expect(products.map(p => p.price.amount.toCents())).toEqual([10, 20, 30]);
  });

  test('copy keeps tagged instances without own keys by reference', () => {
    const values: object[] = [new Money(1), new WeakMap(), new Intl.NumberFormat('en')];

    if (typeof Temporal !== 'undefined') {
      values.push(Temporal.PlainDate.from('2026-12-27'), Temporal.Duration.from({ hours: 1 }));
    }

    const copy = Utils.copy({ values });
    expect(copy.values).not.toBe(values);
    copy.values.forEach((value, idx) => expect(value).toBe(values[idx]));
  });

  test('copy still clones plain objects and instances with own properties', () => {
    const source = { empty: {}, nullProto: Object.create(null), price: new Price() };
    const copy = Utils.copy(source);
    expect(copy.empty).not.toBe(source.empty);
    expect(copy.nullProto).not.toBe(source.nullProto);
    expect(copy.price).not.toBe(source.price);
    expect(copy.price).toBeInstanceOf(Price);
    expect(copy.price.amount).toBe(sharedDefault);
  });

  test('copy does not share an empty class instance that can be mutated later', () => {
    const source = new Preferences();
    const copy = Utils.copy(source);
    source.theme = 'dark';
    expect(copy).toBeInstanceOf(Preferences);
    expect(copy.theme).toBeUndefined();
  });
});
