import { Collection, type Dictionary, type IDatabaseDriver, MikroORM, Utils } from '@mikro-orm/core';
import {
  Embeddable,
  Embedded,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';
import { PLATFORMS } from '../../bootstrap.js';

@Embeddable()
class Address {
  @Property({ type: 'string', nullable: true })
  city?: string | null;

  @Property({ type: 'integer', nullable: true })
  floor?: number | null;

  @Property({ type: 'boolean', nullable: true })
  main?: boolean | null;
}

@Entity()
class User {
  @PrimaryKey()
  id!: number;

  @Embedded(() => Address, { object: true, nullable: true })
  address?: Address | null;

  @Embedded(() => Address, { array: true })
  addresses: Address[] = [];

  @Property({ type: 'json', nullable: true })
  meta?: Dictionary | null;

  @Property({ type: 'json' })
  tags: Dictionary[] = [];

  @ManyToOne(() => User, { nullable: true })
  boss?: User | null;

  @OneToMany(() => User, user => user.boss)
  team = new Collection<User>(this);
}

const options = {
  sqlite: { dbName: ':memory:' },
  mysql: { dbName: 'mikro_orm_test_json_operators', port: 3308 },
  mariadb: { dbName: 'mikro_orm_test_json_operators', port: 3309 },
  postgresql: { dbName: 'mikro_orm_test_json_operators' },
};

const addresses = [
  { city: null, floor: null, main: null },
  { city: 'Prague', floor: 1, main: true },
  { city: 'Brno', floor: 5, main: false },
  { city: null, floor: null, main: null },
];

describe.each(Utils.keys(options))('operators on JSON properties [%s]', type => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init<IDatabaseDriver>({
      metadataProvider: ReflectMetadataProvider,
      entities: [User, Address],
      driver: PLATFORMS[type],
      ...options[type],
    });
    await orm.schema.refresh();

    const em = orm.em.fork();
    addresses.forEach((data, idx) => {
      em.create(User, {
        id: idx + 1,
        address: { ...data },
        addresses: [{ ...data }],
        meta: { ...data },
        tags: [{ ...data }],
      });
    });
    // no address at all, and a JSON object without the keys
    em.create(User, { id: 5, address: null, addresses: [], meta: null, tags: [] });
    em.create(User, { id: 6, address: null, addresses: [], meta: {}, tags: [{}] });
    await em.flush();
  });

  afterAll(() => orm.close(true));

  const find = async (where: Dictionary, orderBy: Dictionary = {}, options: Dictionary = {}) => {
    const users = await orm.em.fork().find(User, where, { orderBy: [orderBy, { id: 1 }], ...options });
    return users.map(user => user.id);
  };

  test.each<[where: Dictionary, ids: number[]]>([
    [{ city: null }, [1, 4, 5, 6]],
    [{ city: { $eq: null } }, [1, 4, 5, 6]],
    [{ city: { $ne: null } }, [2, 3]],
    [{ city: { $exists: true } }, [2, 3]],
    [{ city: { $exists: false } }, [1, 4, 5, 6]],
    [{ city: { $in: ['Brno', null] } }, [1, 3, 4, 5, 6]],
    [{ city: { $nin: ['Brno', null] } }, [2]],
    [{ city: { $nin: ['Brno'] } }, [2]],
    [{ city: { $ne: 'Brno' } }, [2]],
    [{ city: { $lt: 'C' } }, [3]],
    [{ city: { $gt: 'C' } }, [2]],
    [{ city: { $gte: 'Brno' } }, [2, 3]],
    [{ city: { $like: 'Pra%' } }, [2]],
    [{ city: { $like: 'n%' } }, []],
    [{ city: /gue$/ }, [2]],
    [{ city: /ull/ }, []],
    [{ floor: null }, [1, 4, 5, 6]],
    [{ floor: { $exists: true } }, [2, 3]],
    [{ floor: { $lt: 5 } }, [2]],
    [{ floor: { $lte: 5 } }, [2, 3]],
    [{ floor: { $ne: null, $gt: 1 } }, [3]],
    [{ main: { $exists: false } }, [1, 4, 5, 6]],
    [{ main: { $ne: true } }, [3]],
  ])('%o', async (where, ids) => {
    await expect(find({ address: where })).resolves.toEqual(ids);
    await expect(find({ meta: where })).resolves.toEqual(ids);
  });

  test('negated condition does not match null', async () => {
    await expect(find({ $not: { address: { floor: { $ne: 1 } } } })).resolves.toEqual([2]);
    await expect(find({ $not: { meta: { floor: { $lt: 5 } } } })).resolves.toEqual([3]);
  });

  test('ordering by a nullable property', async () => {
    for (const prop of ['address', 'meta']) {
      await expect(find({}, { [prop]: { city: 'asc nulls last' } })).resolves.toEqual([3, 2, 1, 4, 5, 6]);
      await expect(find({}, { [prop]: { city: 'desc nulls first' } })).resolves.toEqual([1, 4, 5, 6, 2, 3]);
    }
  });

  test.each(['asc', 'desc', 'asc nulls last', 'desc nulls first'] as const)(
    'cursor over a nullable property: %s',
    async direction => {
      const orderBy = [{ address: { city: direction } }, { id: 'asc' as const }];
      const expected = await find({}, orderBy[0]);
      const ids: number[] = [];
      let after: string | undefined;

      do {
        const page = await orm.em.fork().findByCursor(User, { first: 1, after, orderBy });
        ids.push(...page.items.map(user => user.id));
        after = page.hasNextPage ? page.endCursor! : undefined;
      } while (after && ids.length < 10);

      expect(ids).toEqual(expected);
    },
  );

  test.each(['asc', 'desc', 'asc nulls last'])(
    'pagination with a joined relation ordered by a nullable property: %s',
    async dir => {
      const orderBy = { address: { city: dir } };
      const expected = await find({}, orderBy);
      const options = { populate: ['team'], strategy: 'joined', limit: 4 };
      await expect(find({}, orderBy, options)).resolves.toEqual(expected.slice(0, 4));
      await expect(find({}, orderBy, { ...options, offset: 4 })).resolves.toEqual(expected.slice(4));
    },
  );

  test.each<[where: Dictionary, ids: number[]]>([
    [{ main: true }, [2]],
    [{ main: { $ne: true } }, [3]],
    [{ main: { $in: [true, false] } }, [2, 3]],
    [{ main: { $exists: true } }, [2, 3]],
    [{ city: { $exists: true } }, [2, 3]],
    [{ floor: { $exists: true, $lt: 5 } }, [2]],
  ])('array elements: %j', async (where, ids) => {
    await expect(find({ addresses: where })).resolves.toEqual(ids);
    await expect(find({ tags: { $elemMatch: where } })).resolves.toEqual(ids);
  });
});
