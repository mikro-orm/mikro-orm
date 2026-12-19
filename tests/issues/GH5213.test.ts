import { Collection, MikroORM, Ref } from '@mikro-orm/libsql';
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

  @OneToMany(() => B, b => b.a, { eager: true, orphanRemoval: true })
  b = new Collection<B>(this);
}

@Entity()
class B {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ entity: () => A, deleteRule: 'cascade', updateRule: 'cascade' })
  a!: Ref<A>;

  @OneToOne(() => C, c => c.b1, { owner: true, nullable: true, default: null, orphanRemoval: true })
  c1!: Ref<C> | null;

  @OneToOne(() => C, c => c.b2, { owner: true, nullable: true, default: null, orphanRemoval: true })
  c2!: Ref<C> | null;
}

@Entity()
class C {
  @PrimaryKey()
  id!: number;

  @ManyToOne({ entity: () => D, deleteRule: 'cascade', updateRule: 'cascade', eager: true })
  d!: Ref<D>;

  @OneToOne(() => B, b => b.c1, { nullable: true })
  b1!: B | null;

  @OneToOne(() => B, b => b.c2, { nullable: true })
  b2!: B | null;
}

@Entity()
class D {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = new MikroORM({
    metadataProvider: ReflectMetadataProvider,
    dbName: ':memory:',
    entities: [A, B, C, D],
  });
  await orm.schema.create();
});

beforeEach(async () => {
  await orm.schema.refresh();
});

afterAll(async () => {
  await orm.close(true);
});

test('GH #5213 1/2', async () => {
  orm.em.create(A, {
    b: [
      {
        c1: {
          d: { name: 'test' },
        },
      },
    ],
  });
  await orm.em.flush();
  orm.em.clear();

  const mock = mockLogger(orm);
  const [a] = await orm.em.findAll(A, { populate: ['b'] });

  a.b.getItems().forEach(b =>
    orm.em.assign(b, {
      c1: null,
      c2: null,
    }),
  );

  await orm.em.flush();
  orm.em.clear();

  const count = await orm.em.count(C);

  // expecting that count is 0, because the only existing C is not referenced in any B anymore
  expect(count).toBe(0);

  expect(mock.mock.calls[0][0]).toMatch('select `a0`.* from `a` as `a0`');
  expect(mock.mock.calls[1][0]).toMatch('select `b0`.* from `b` as `b0` where `b0`.`a_id` in (1)');
  expect(mock.mock.calls[2][0]).toMatch('begin');
  expect(mock.mock.calls[3][0]).toMatch('update `b` set `c1_id` = null where `id` = 1');
  expect(mock.mock.calls[4][0]).toMatch('delete from `c` where `id` in (1)');
  expect(mock.mock.calls[5][0]).toMatch('commit');
  expect(mock.mock.calls[6][0]).toMatch('select count(*) as `count` from `c` as `c0`');
});

test('GH #5213 2/2', async () => {
  orm.em.create(A, {
    b: [
      {
        c1: {
          d: { name: 'test' },
        },
      },
    ],
  });
  await orm.em.flush();
  orm.em.clear();

  const mock = mockLogger(orm);
  const [a] = await orm.em.findAll(A, { populate: ['b.*'] });

  a.b.getItems().forEach(b =>
    orm.em.assign(b, {
      c1: null,
      c2: null,
    }),
  );

  await orm.em.flush();
  orm.em.clear();

  const count = await orm.em.count(C);

  // expecting that count is 0, because the only existing C is not referenced in any B anymore
  expect(count).toBe(0);

  expect(mock.mock.calls[0][0]).toMatch('select `a0`.*');
  expect(mock.mock.calls[1][0]).toMatch(
    'select `b0`.*, `a1`.`id` as `a1__id`, `c2`.`id` as `c2__id`, `c2`.`d_id` as `c2__d_id`, `d3`.`id` as `d3__id`, `d3`.`name` as `d3__name`, `b4`.`id` as `b4__id`, `b5`.`id` as `b5__id`, `c6`.`id` as `c6__id`, `c6`.`d_id` as `c6__d_id`, `d7`.`id` as `d7__id`, `d7`.`name` as `d7__name`, `b8`.`id` as `b8__id`, `b9`.`id` as `b9__id` from `b` as `b0` inner join `a` as `a1` on `b0`.`a_id` = `a1`.`id` left join (`c` as `c2` inner join `d` as `d3` on `c2`.`d_id` = `d3`.`id`) on `b0`.`c1_id` = `c2`.`id` left join `b` as `b4` on `c2`.`id` = `b4`.`c1_id` left join `b` as `b5` on `c2`.`id` = `b5`.`c2_id` left join (`c` as `c6` inner join `d` as `d7` on `c6`.`d_id` = `d7`.`id`) on `b0`.`c2_id` = `c6`.`id` left join `b` as `b8` on `c6`.`id` = `b8`.`c1_id` left join `b` as `b9` on `c6`.`id` = `b9`.`c2_id` where `b0`.`a_id` in (1)',
  );
  expect(mock.mock.calls[2][0]).toMatch('begin');
  expect(mock.mock.calls[3][0]).toMatch('update `b` set `c1_id` = null where `id` = 1');
  expect(mock.mock.calls[4][0]).toMatch('delete from `c` where `id` in (1)');
  expect(mock.mock.calls[5][0]).toMatch('commit');
  expect(mock.mock.calls[6][0]).toMatch('select count(*) as `count` from `c` as `c0`');
});
