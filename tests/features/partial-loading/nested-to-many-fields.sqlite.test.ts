import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { mockLogger } from '../../helpers.js';

const Root = defineEntity({
  name: 'Root',
  properties: {
    id: p.integer().primary(),
    as: () => p.oneToMany(A).mappedBy('root'),
  },
});

const A = defineEntity({
  name: 'A',
  properties: {
    id: p.integer().primary(),
    root: () => p.manyToOne(Root),
    b: () => p.manyToOne(B),
  },
});

const B = defineEntity({
  name: 'B',
  properties: {
    id: p.integer().primary(),
    c: () => p.manyToOne(C),
  },
});

const C = defineEntity({
  name: 'C',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    items: () => p.oneToMany(Item).mappedBy('c'),
    tags: () => p.manyToMany(Tag),
    detail: () => p.oneToOne(Detail).mappedBy('c').nullable(),
  },
});

const Meta = defineEntity({
  name: 'Meta',
  embeddable: true,
  properties: {
    author: p.string(),
    body: p.text().lazy(),
  },
});

const Item = defineEntity({
  name: 'Item',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    note: p.string(),
    meta: () => p.embedded(Meta),
    c: () => p.manyToOne(C),
  },
});

const Tag = defineEntity({
  name: 'Tag',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    note: p.string(),
    cs: () => p.manyToMany(C).mappedBy('tags'),
  },
});

const Detail = defineEntity({
  name: 'Detail',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
    note: p.string(),
    c: () => p.oneToOne(C).owner(),
  },
});

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [Root, A, B, C, Item, Tag, Detail, Meta],
  });
  await orm.schema.create();

  const em = orm.em.fork();
  em.create(Root, {
    id: 1,
    as: [
      {
        id: 1,
        b: {
          id: 1,
          c: {
            id: 1,
            name: 'c1',
            items: [{ id: 1, name: 'i1', note: 'in1', meta: { author: 'a1', body: 'b1' } }],
            tags: [{ id: 1, name: 't1', note: 'tn1' }],
            detail: { id: 1, name: 'd1', note: 'dn1' },
          },
        },
      },
    ],
  });
  em.create(Root, { id: 2, as: [{ id: 2, b: { id: 2, c: { id: 2, name: 'c2' } } }] });
  await em.flush();
});

afterAll(() => orm.close(true));

describe.each(['items', 'tags', 'detail'] as const)('nested `%s` relation in `fields`', rel => {
  // the inverse 1:1 is joined to the query for its owner
  const queries = rel === 'detail' ? 3 : 4;

  test.each([
    ['populated', '', 1],
    ['populated', '.*', 1],
    ['populated', '.name', 1],
    ['empty', '', 2],
    ['empty', '.*', 2],
    ['empty', '.name', 2],
  ] as const)('%s relation selected via `%s` triggers no duplicate queries', async (_, suffix, id) => {
    const mock = mockLogger(orm);
    await orm.em.fork().findOneOrFail(A, id, {
      strategy: 'select-in',
      fields: ['b.c.name', `b.c.${rel}${suffix}`],
    });
    expect(mock).toHaveBeenCalledTimes(queries);

    mock.mockReset();
    await orm.em.fork().findOneOrFail(Root, id, {
      strategy: 'select-in',
      fields: ['as.b.c.name', `as.b.c.${rel}${suffix}`],
    });
    expect(mock).toHaveBeenCalledTimes(queries + 1);
  });
});

describe.each(['items', 'tags'] as const)('partially loaded nested `%s` items', rel => {
  test.each(['', '.*', '.note'] as const)('partially loaded items are completed via `%s`', async suffix => {
    const em = orm.em.fork();
    const a = await em.findOneOrFail(A, 1, {
      strategy: 'select-in',
      fields: ['b.c.name', `b.c.${rel}.name`],
    });
    expect(JSON.stringify(a)).not.toContain('"note"');

    await em.populate(a, [`b.c.${rel}`], {
      strategy: 'joined',
      fields: ['b.c.name', `b.c.${rel}${suffix}`],
    });
    expect(em.getReference(C, 1)[rel][0].note).toBe(rel === 'items' ? 'in1' : 'tn1');
  });
});
