import { Collection, MikroORM, type Rel } from '@mikro-orm/sqlite';
import {
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

@Entity({ inheritance: 'tpt' })
class Node {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @ManyToOne(() => Node, { nullable: true })
  parent?: Node;

  @OneToMany(() => Node, node => node.parent)
  children = new Collection<Node>(this);

  @ManyToOne(() => Node, { nullable: true })
  next?: Node;

  @ManyToOne(() => NodeA, { nullable: true })
  group?: Rel<NodeA>;
}

@Entity()
class NodeA extends Node {
  @Property({ nullable: true })
  label?: string;
}

@Entity()
class NodeA1 extends NodeA {
  @Property()
  depth!: number;
}

@Entity()
class NodeB extends Node {
  @Property()
  flag!: boolean;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Node, NodeA, NodeA1, NodeB],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
});

beforeEach(() => orm.schema.refresh());
afterAll(() => orm.close(true));

const describeNode = (node?: Node) => {
  if (!node) {
    return undefined;
  }

  const { label, depth, flag } = node as Partial<NodeA1 & NodeB>;
  return { type: node.constructor.name, id: node.id, label, depth, flag };
};

async function seedParents() {
  const em = orm.em.fork();
  const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
  em.create(NodeA, { id: 2, name: 'n2', label: 'a2', parent: n1 });
  const n3 = em.create(NodeB, { id: 3, name: 'n3', flag: true });
  em.create(NodeB, { id: 4, name: 'n4', flag: false, parent: n3 });
  em.create(NodeA, { id: 5, name: 'n5', label: 'a5', parent: n3 });
  const n6 = em.create(NodeA1, { id: 6, name: 'n6', label: 'a6', depth: 6, parent: n1 });
  em.create(NodeA1, { id: 7, name: 'n7', label: 'a7', depth: 7, parent: n6 });
  em.create(Node, { id: 8, name: 'n8', parent: n6 });
  await em.flush();
}

const expectedParents = [
  [
    { type: 'NodeA', id: 2, label: 'a2' },
    { type: 'NodeA', id: 1, label: 'a1' },
  ],
  [
    { type: 'NodeB', id: 4, flag: false },
    { type: 'NodeB', id: 3, flag: true },
  ],
  [
    { type: 'NodeA', id: 5, label: 'a5' },
    { type: 'NodeB', id: 3, flag: true },
  ],
  [
    { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
    { type: 'NodeA', id: 1, label: 'a1' },
  ],
  [
    { type: 'NodeA1', id: 7, label: 'a7', depth: 7 },
    { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
  ],
  [
    { type: 'Node', id: 8 },
    { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
  ],
];

describe.each(['joined', 'balanced', 'select-in'] as const)('GH #8952 (%s)', strategy => {
  test('find() with a populated self-referencing relation', async () => {
    await seedParents();
    const nodes = await orm.em
      .fork()
      .find(Node, { parent: { $ne: null } }, { populate: ['parent'], strategy, orderBy: { id: 'asc' } });

    expect(nodes.map(node => [describeNode(node), describeNode(node.parent)])).toEqual(expectedParents);
  });

  test('findOne() with a populated self-referencing relation', async () => {
    await seedParents();

    for (const [node, parent] of expectedParents) {
      const found = await orm.em.fork().findOneOrFail(Node, node.id, { populate: ['parent'], strategy });
      expect([describeNode(found), describeNode(found.parent)]).toEqual([node, parent]);
    }
  });

  test('nested populate of a self-referencing relation', async () => {
    await seedParents();
    const n7 = await orm.em.fork().findOneOrFail(Node, 7, { populate: ['parent.parent'], strategy });

    expect([n7, n7.parent, n7.parent?.parent].map(describeNode)).toEqual([
      { type: 'NodeA1', id: 7, label: 'a7', depth: 7 },
      { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
      { type: 'NodeA', id: 1, label: 'a1' },
    ]);
  });

  test('two relations into the same hierarchy', async () => {
    const em = orm.em.fork();
    const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
    const n2 = em.create(NodeB, { id: 2, name: 'n2', flag: true });
    const n3 = em.create(NodeA1, { id: 3, name: 'n3', label: 'a3', depth: 3 });
    em.create(NodeA1, { id: 4, name: 'n4', label: 'a4', depth: 4, parent: n1, next: n3 });
    em.create(NodeB, { id: 5, name: 'n5', flag: false, parent: n3, next: n2 });
    em.create(NodeA, { id: 6, name: 'n6', label: 'a6', parent: n2, next: n1 });
    await em.flush();

    const nodes = await orm.em
      .fork()
      .find(Node, { id: { $gte: 4 } }, { populate: ['parent', 'next'], strategy, orderBy: { id: 'asc' } });

    expect(nodes.map(node => [node, node.parent, node.next].map(describeNode))).toEqual([
      [
        { type: 'NodeA1', id: 4, label: 'a4', depth: 4 },
        { type: 'NodeA', id: 1, label: 'a1' },
        { type: 'NodeA1', id: 3, label: 'a3', depth: 3 },
      ],
      [
        { type: 'NodeB', id: 5, flag: false },
        { type: 'NodeA1', id: 3, label: 'a3', depth: 3 },
        { type: 'NodeB', id: 2, flag: true },
      ],
      [
        { type: 'NodeA', id: 6, label: 'a6' },
        { type: 'NodeB', id: 2, flag: true },
        { type: 'NodeA', id: 1, label: 'a1' },
      ],
    ]);
  });

  test('relation targeting a mid-level class of the hierarchy', async () => {
    const em = orm.em.fork();
    const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
    const n2 = em.create(NodeA1, { id: 2, name: 'n2', label: 'a2', depth: 2 });
    em.create(NodeA1, { id: 3, name: 'n3', label: 'a3', depth: 3, group: n1 });
    em.create(NodeA, { id: 4, name: 'n4', label: 'a4', group: n2 });
    em.create(NodeB, { id: 5, name: 'n5', flag: true, group: n2, parent: n1 });
    await em.flush();

    const nodes = await orm.em
      .fork()
      .find(Node, { id: { $gte: 3 } }, { populate: ['group', 'parent'], strategy, orderBy: { id: 'asc' } });

    expect(nodes.map(node => [node, node.group, node.parent].map(describeNode))).toEqual([
      [{ type: 'NodeA1', id: 3, label: 'a3', depth: 3 }, { type: 'NodeA', id: 1, label: 'a1' }, undefined],
      [{ type: 'NodeA', id: 4, label: 'a4' }, { type: 'NodeA1', id: 2, label: 'a2', depth: 2 }, undefined],
      [
        { type: 'NodeB', id: 5, flag: true },
        { type: 'NodeA1', id: 2, label: 'a2', depth: 2 },
        { type: 'NodeA', id: 1, label: 'a1' },
      ],
    ]);
  });

  test('leaf entity with relations into its own hierarchy', async () => {
    const em = orm.em.fork();
    const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
    const n2 = em.create(NodeA1, { id: 2, name: 'n2', label: 'a2', depth: 2 });
    const n3 = em.create(NodeB, { id: 3, name: 'n3', flag: true });
    em.create(NodeA1, { id: 4, name: 'n4', label: 'a4', depth: 4, parent: n1, group: n2, next: n3 });
    await em.flush();

    const n4 = await orm.em.fork().findOneOrFail(NodeA1, 4, { populate: ['parent', 'group', 'next'], strategy });

    expect([n4, n4.parent, n4.group, n4.next].map(describeNode)).toEqual([
      { type: 'NodeA1', id: 4, label: 'a4', depth: 4 },
      { type: 'NodeA', id: 1, label: 'a1' },
      { type: 'NodeA1', id: 2, label: 'a2', depth: 2 },
      { type: 'NodeB', id: 3, flag: true },
    ]);
  });

  test('collection side of a self-referencing relation', async () => {
    await seedParents();
    const nodes = await orm.em
      .fork()
      .find(
        Node,
        { id: [1, 3, 6] },
        { populate: ['children'], strategy, orderBy: { id: 'asc', children: { id: 'asc' } } },
      );

    expect(nodes.map(node => [describeNode(node), node.children.getItems().map(describeNode)])).toEqual([
      [
        { type: 'NodeA', id: 1, label: 'a1' },
        [
          { type: 'NodeA', id: 2, label: 'a2' },
          { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
        ],
      ],
      [
        { type: 'NodeB', id: 3, flag: true },
        [
          { type: 'NodeB', id: 4, flag: false },
          { type: 'NodeA', id: 5, label: 'a5' },
        ],
      ],
      [
        { type: 'NodeA1', id: 6, label: 'a6', depth: 6 },
        [
          { type: 'NodeA1', id: 7, label: 'a7', depth: 7 },
          { type: 'Node', id: 8 },
        ],
      ],
    ]);
  });

  test('deep chain where table aliases share a prefix', async () => {
    const em = orm.em.fork();
    let next: Node | undefined;

    for (let id = 1; id <= 5; id++) {
      next =
        id % 2
          ? em.create(NodeA1, { id, name: `n${id}`, label: `a${id}`, depth: id, next })
          : em.create(NodeB, { id, name: `n${id}`, flag: true, next });
      await em.flush();
    }

    const n5 = await orm.em.fork().findOneOrFail(Node, 5, { populate: ['next.next.next.next'], strategy });
    const chain: Node[] = [];

    for (let node: Node | undefined = n5; node; node = node.next) {
      chain.push(node);
    }

    expect(chain.map(describeNode)).toEqual([
      { type: 'NodeA1', id: 5, label: 'a5', depth: 5 },
      { type: 'NodeB', id: 4, flag: true },
      { type: 'NodeA1', id: 3, label: 'a3', depth: 3 },
      { type: 'NodeB', id: 2, flag: true },
      { type: 'NodeA1', id: 1, label: 'a1', depth: 1 },
    ]);
  });
});
