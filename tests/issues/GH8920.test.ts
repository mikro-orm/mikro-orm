import { Type } from '@mikro-orm/core';
import {
  Embeddable,
  Embedded,
  Entity,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/postgresql';

class SlottedPlainDate {
  #iso: string;

  constructor(iso: string) {
    this.#iso = iso;
  }

  get [Symbol.toStringTag](): string {
    return 'Temporal.PlainDate';
  }

  toString(): string {
    return this.#iso;
  }
}

class SlottedPlainDateType extends Type<SlottedPlainDate | null, string | null> {
  override convertToDatabaseValue(value: SlottedPlainDate | null): string | null {
    return value ? value.toString() : null;
  }

  override convertToJSValue(value: string | null): SlottedPlainDate | null {
    return value ? new SlottedPlainDate(value) : null;
  }

  override compareAsType(): string {
    return 'string';
  }

  override getColumnType(): string {
    return 'date';
  }
}

describe('GH #8920', () => {
  test('discovery preserves Temporal-tagged embeddable default with internal slots', async () => {
    const sharedDefault = new SlottedPlainDate('2026-12-27');

    @Embeddable()
    class SlottedPeriod {
      @Property({ type: SlottedPlainDateType })
      dueOn: SlottedPlainDate;

      constructor() {
        this.dueOn = sharedDefault;
      }
    }

    @Entity()
    class SlottedBooking {
      @PrimaryKey({ type: 'number' })
      id!: number;

      @Embedded(() => SlottedPeriod)
      period = new SlottedPeriod();
    }

    const orm = await MikroORM.init({
      entities: [SlottedBooking, SlottedPeriod],
      dbName: 'repro',
      metadataProvider: ReflectMetadataProvider,
      discovery: { warnWhenNoEntities: false },
    });

    try {
      const prop = orm.getMetadata(SlottedBooking).properties.period.embeddedProps.dueOn;
      expect(prop.default).toBe(sharedDefault);
      expect(prop.defaultRaw).toBe("'2026-12-27'");
    } finally {
      await orm.close(true);
    }
  });

  test.runIf(typeof Temporal !== 'undefined')(
    'discovery preserves native Temporal.PlainDate embeddable default',
    async () => {
      class PlainDateType extends Type<Temporal.PlainDate | null, string | null> {
        override convertToDatabaseValue(value: Temporal.PlainDate | null): string | null {
          return value ? value.toString() : null;
        }

        override convertToJSValue(value: string | null): Temporal.PlainDate | null {
          return value ? Temporal.PlainDate.from(value) : null;
        }

        override compareAsType(): string {
          return 'string';
        }

        override getColumnType(): string {
          return 'date';
        }
      }

      const sharedDefault = Temporal.PlainDate.from('2026-12-27');

      @Embeddable()
      class Period {
        @Property({ type: PlainDateType })
        dueOn: Temporal.PlainDate;

        constructor() {
          this.dueOn = sharedDefault;
        }
      }

      @Entity()
      class Booking {
        @PrimaryKey({ type: 'number' })
        id!: number;

        @Embedded(() => Period)
        period = new Period();
      }

      const orm = await MikroORM.init({
        entities: [Booking, Period],
        dbName: 'repro',
        metadataProvider: ReflectMetadataProvider,
        discovery: { warnWhenNoEntities: false },
      });

      try {
        const prop = orm.getMetadata(Booking).properties.period.embeddedProps.dueOn;
        expect(prop.default).toBe(sharedDefault);
        expect(prop.defaultRaw).toBe("'2026-12-27'");
      } finally {
        await orm.close(true);
      }
    },
  );
});
