import { LoadStrategy, MikroORM } from '@mikro-orm/sqlite';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';

@Entity({ inheritance: 'tpt' })
class Node {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @ManyToOne(() => Node, { nullable: true })
  parent?: Node;
}

@Entity()
class NodeA extends Node {
  @Property({ nullable: true })
  label?: string;
}

@Entity()
class NodeB extends Node {
  @Property()
  flag!: boolean;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Node, NodeA, NodeB],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
  em.create(NodeA, { id: 2, name: 'n2', label: 'a2', parent: n1 });
  const n3 = em.create(NodeB, { id: 3, name: 'n3', flag: true });
  em.create(NodeB, { id: 4, name: 'n4', flag: false, parent: n3 });
  em.create(NodeA, { id: 5, name: 'n5', label: 'a5', parent: n3 });
  await em.flush();
});

afterAll(() => orm.close(true));

const describeNode = (node?: Node) => [
  node?.constructor.name,
  node instanceof NodeA ? node.label : undefined,
  node instanceof NodeB ? node.flag : undefined,
];

test.each([LoadStrategy.JOINED, LoadStrategy.BALANCED, LoadStrategy.SELECT_IN])(
  'populating a self-referencing TPT relation keeps sub-type columns on the right entity (%s)',
  async strategy => {
    const em = orm.em.fork();
    const nodes = await em.find(Node, { id: [2, 4, 5] }, { populate: ['parent'], strategy, orderBy: { id: 'asc' } });

    expect(nodes.map(n => [describeNode(n), describeNode(n.parent)])).toEqual([
      [
        ['NodeA', 'a2', undefined],
        ['NodeA', 'a1', undefined],
      ],
      [
        ['NodeB', undefined, false],
        ['NodeB', undefined, true],
      ],
      [
        ['NodeA', 'a5', undefined],
        ['NodeB', undefined, true],
      ],
    ]);
  },
);

test('findOne with joined populate of a self-referencing TPT relation', async () => {
  const n2 = await orm.em.fork().findOneOrFail(Node, 2, { populate: ['parent'], strategy: 'joined' });
  expect(describeNode(n2)).toEqual(['NodeA', 'a2', undefined]);
  expect(describeNode(n2.parent)).toEqual(['NodeA', 'a1', undefined]);
});
