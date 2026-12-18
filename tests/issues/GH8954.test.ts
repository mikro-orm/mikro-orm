import { MikroORM } from '@mikro-orm/sqlite';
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

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Node, NodeA],
    dbName: ':memory:',
    metadataProvider: ReflectMetadataProvider,
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const n1 = em.create(NodeA, { id: 1, name: 'n1', label: 'a1' });
  em.create(NodeA, { id: 2, name: 'n2', label: 'a2', parent: n1 });
  await em.flush();
});

afterAll(() => orm.close(true));

test('refresh with populate hydrates an already referenced TPT relation as its sub-type', async () => {
  const em = orm.em.fork();
  const n2 = await em.findOneOrFail(Node, 2);
  expect(n2.parent).toBeInstanceOf(Node);

  await em.refresh(n2, { populate: ['parent'] });

  expect(n2.parent).toBeInstanceOf(NodeA);
  expect((n2.parent as NodeA).label).toBe('a1');
  expect(em.getReference(NodeA, 1)).toBe(n2.parent);
});
