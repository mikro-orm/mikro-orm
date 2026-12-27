import { defineEntity, MikroORM, p, Type, type FindByCursorOptions, type InferEntity } from '@mikro-orm/sqlite';

const Priority = { Low: 'low', Medium: 'medium', High: 'high' } as const;
const Difficulty = { Easy: 2, Medium: 0, Hard: 1 } as const;

class PrefixedType extends Type<string, string> {
  override convertToDatabaseValue(value: string) {
    return value?.replace(/^size:/, '');
  }

  override convertToJSValue(value: string) {
    return value && `size:${value.replace(/^size:/, '')}`;
  }

  override getColumnType() {
    return 'text';
  }
}

const Meta = defineEntity({
  name: 'Meta',
  embeddable: true,
  properties: {
    priority: p
      .enum(() => Priority)
      .customOrder('low', 'medium', 'high')
      .nullable(),
  },
});

const Owner = defineEntity({
  name: 'Owner',
  properties: {
    id: p.integer().primary(),
    priority: p.enum(() => Priority).customOrder('low', 'medium', 'high'),
  },
});

const Task = defineEntity({
  name: 'Task',
  properties: {
    id: p.integer().primary(),
    priority: p.enum(() => Priority).customOrder('low', 'medium', 'high'),
    nullable: p
      .enum(() => Priority)
      .customOrder('low', 'medium', 'high')
      .nullable(),
    difficulty: p.enum(() => Difficulty).customOrder(2, 0, 1),
    // `unknown` is not part of the custom order, so it sorts together with nulls
    rating: p.string().customOrder('bad', 'ok', 'good'),
    size: p.type(PrefixedType).customOrder('s', 'm', 'l'),
    meta: () => p.embedded(Meta),
    owner: () => p.manyToOne(Owner).nullable(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Task, Owner, Meta],
    dbName: ':memory:',
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const priorities = ['high', 'low', 'medium', 'low', 'high', 'medium', 'high'] as const;
  const owners = priorities.slice(0, 3).map((priority, idx) => em.create(Owner, { id: idx + 1, priority }));

  priorities.forEach((priority, idx) => {
    em.create(Task, {
      id: idx + 1,
      priority,
      nullable: idx % 3 === 0 ? null : priority,
      difficulty: ([1, 2, 0] as const)[idx % 3],
      rating: ['good', 'unknown', 'bad', 'ok'][idx % 4],
      size: ['size:m', 'size:l', 'size:s'][idx % 3],
      meta: { priority: idx % 4 === 0 ? null : priority },
      owner: idx % 4 === 1 ? null : owners[idx % 3],
    });
  });
  await em.flush();
});

afterAll(() => orm.close(true));

const directions = ['asc', 'desc', 'asc nulls last', 'desc nulls first'] as const;

describe.each(directions)('findByCursor with custom order (%s)', direction => {
  test.each([
    ['enum', { priority: direction }],
    ['nullable enum', { nullable: direction }],
    ['numeric enum', { difficulty: direction }],
    ['values outside of the custom order', { rating: direction }],
    ['custom type', { size: direction }],
    ['embedded property', { meta: { priority: direction } }],
    ['relation property', { owner: { priority: direction } }],
    ['multiple properties', { difficulty: direction, nullable: 'desc' }],
  ])('%s', async (_, order) => {
    const orderBy = { ...order, id: 'asc' } as NonNullable<
      FindByCursorOptions<InferEntity<typeof Task>, 'owner'>['orderBy']
    >;
    const populate = ['owner'] as const;
    const all = await orm.em.fork().find(Task, {}, { orderBy, populate });
    const expected = all.map(task => task.id);

    const forward: number[] = [];
    let after: string | undefined;

    do {
      const cursor = await orm.em.fork().findByCursor(Task, { orderBy, populate, first: 2, after });
      forward.push(...cursor.items.map(task => task.id));
      after = cursor.hasNextPage ? cursor.endCursor! : undefined;
    } while (after && forward.length < 20);

    expect(forward).toEqual(expected);

    const backward: number[] = [];
    let before: string | undefined;

    do {
      const cursor = await orm.em.fork().findByCursor(Task, { orderBy, populate, last: 2, before });
      backward.unshift(...cursor.items.map(task => task.id));
      before = cursor.hasPrevPage ? cursor.startCursor! : undefined;
    } while (before && backward.length < 20);

    expect(backward).toEqual(expected);
  });
});
