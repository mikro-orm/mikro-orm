import { Collection, MikroORM, type Rel, serialize } from '@mikro-orm/sqlite';
import {
  Entity,
  ManyToOne,
  OneToMany,
  OneToOne,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';
import { mockLogger } from '../helpers.js';

@Entity()
class A {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => B, { nullable: true })
  b?: Rel<B>;

  @OneToMany(() => B, b => b.owner)
  items = new Collection<B>(this);
}

@Entity()
class B {
  @PrimaryKey()
  id!: number;

  @Property()
  title!: string;

  @OneToOne(() => C, c => c.b, { nullable: true })
  c?: Rel<C>;

  @ManyToOne(() => A, { nullable: true })
  owner?: Rel<A>;

  @ManyToOne(() => B, { nullable: true })
  next?: Rel<B>;
}

@Entity()
class C {
  @PrimaryKey()
  id!: number;

  @OneToOne(() => B, { owner: true, nullable: true })
  b?: Rel<B>;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [A, B, C],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
});

beforeEach(async () => {
  await orm.schema.refresh();
  const em = orm.em.fork();
  const b1 = em.create(B, { id: 1, title: 'without c' });
  const b2 = em.create(B, { id: 2, title: 'with c', next: b1 });
  em.create(C, { id: 1, b: b2 });
  const a1 = em.create(A, { id: 1, b: b1 });
  em.create(A, { id: 2, b: b2 });
  b1.owner = a1;
  b2.owner = a1;
  await em.flush();
});

afterAll(() => orm.close(true));

describe.each(['joined', 'balanced', 'select-in'] as const)('GH #8963 (%s)', strategy => {
  test('inverse 1:1 of a to-one relation is hydrated', async () => {
    const as = await orm.em.fork().find(A, {}, { populate: ['b'], strategy, orderBy: { id: 'asc' } });

    expect(as.map(a => a.b!.c)).toEqual([null, expect.any(C)]);
    expect(as[1].b!.c!.id).toBe(1);
    expect(as.map(a => serialize(a, { populate: ['b'] }).b)).toEqual([
      { id: 1, title: 'without c', c: null, owner: 1, next: null },
      { id: 2, title: 'with c', c: 1, owner: 1, next: 1 },
    ]);
  });

  test('inverse 1:1 of a nested to-one relation is hydrated', async () => {
    const a = await orm.em.fork().findOneOrFail(A, 2, { populate: ['b.next'], strategy });

    expect(a.b!.c!.id).toBe(1);
    expect(a.b!.next!.c).toBeNull();
  });

  test('inverse 1:1 of collection items is hydrated', async () => {
    const a = await orm.em
      .fork()
      .findOneOrFail(A, 1, { populate: ['items'], strategy, orderBy: { items: { id: 'asc' } } });

    expect(a.items.getItems().map(b => b.c?.id ?? b.c)).toEqual([null, 1]);
  });

  test.each([
    ['dot notation', ['id', 'b.title']],
    ['wildcard', ['id', 'b.*']],
  ])('partial loading without the inverse 1:1 does not join its owner (%s)', async (_, fields) => {
    const em = orm.em.fork();
    const mock = mockLogger(orm);
    const a = await em.findOneOrFail(A, 2, { fields: fields as never, populate: ['b'], strategy });

    expect(a.b!.title).toBe('with c');
    expect(mock.mock.calls.every(([sql]) => !/`c`/.test(sql))).toBe(true);
  });

  test('partial loading with the inverse 1:1 joins its owner', async () => {
    const em = orm.em.fork();
    const a = await em.findOneOrFail(A, 2, { fields: ['id', 'b.title', 'b.c'] as never, populate: ['b'], strategy });

    expect(a.b!.c!.id).toBe(1);
  });

  test('autoJoinOneToOneOwner: false disables the join on nested relations too', async () => {
    const em = orm.em.fork();
    const mock = mockLogger(orm);
    orm.config.set('autoJoinOneToOneOwner', false);

    try {
      const a = await em.findOneOrFail(A, 2, { populate: ['b'], strategy });
      expect(a.b!.c).toBeUndefined();
      expect(mock.mock.calls.every(([sql]) => !/`c`/.test(sql))).toBe(true);
    } finally {
      orm.config.set('autoJoinOneToOneOwner', true);
    }
  });
});
