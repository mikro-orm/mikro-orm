import { LoadStrategy, wrap } from '@mikro-orm/core';
import { Entity, ManyToOne, PrimaryKey, Property, ReflectMetadataProvider } from '@mikro-orm/decorators/legacy';
import { MikroORM } from '@mikro-orm/sqlite';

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

@Entity({ discriminatorColumn: 'type', discriminatorValue: 'item' })
class Item {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @ManyToOne(() => Item, { nullable: true })
  parent?: Item;
}

@Entity({ discriminatorValue: 'a' })
class ItemA extends Item {
  @Property({ nullable: true })
  label?: string;
}

@Entity({ discriminatorValue: 'b' })
class ItemB extends Item {
  @Property({ nullable: true })
  flag?: boolean;
}

@Entity()
class Plain {
  @PrimaryKey()
  id!: number;

  @Property()
  name!: string;

  @ManyToOne(() => Plain, { nullable: true })
  parent?: Plain;
}

@Entity()
class Bookmark {
  @PrimaryKey()
  id!: number;

  @ManyToOne(() => Node)
  node!: Node;

  @ManyToOne(() => Item)
  item!: Item;
}

describe.each([LoadStrategy.JOINED, LoadStrategy.SELECT_IN])('GH #8954 (%s)', strategy => {
  let orm: MikroORM;

  beforeAll(async () => {
    orm = await MikroORM.init({
      metadataProvider: ReflectMetadataProvider,
      dbName: ':memory:',
      entities: [Node, NodeA, NodeB, Item, ItemA, ItemB, Plain, Bookmark],
      loadStrategy: strategy,
    });
    await orm.schema.create();
  });

  afterAll(() => orm.close(true));

  async function seed() {
    const em = orm.em.fork();
    const nodeA = em.create(NodeA, { name: 'n1', label: 'a1' });
    const nodeB = em.create(NodeB, { name: 'n2', flag: true });
    const childOfA = em.create(NodeA, { name: 'n3', label: 'a3', parent: nodeA });
    const childOfB = em.create(NodeA, { name: 'n4', label: 'a4', parent: nodeB });
    const itemA = em.create(ItemA, { name: 'i1', label: 'a1' });
    const itemB = em.create(ItemB, { name: 'i2', flag: true });
    const itemOfA = em.create(ItemA, { name: 'i3', label: 'a3', parent: itemA });
    const itemOfB = em.create(ItemA, { name: 'i4', label: 'a4', parent: itemB });
    const plain = em.create(Plain, { name: 'p1' });
    const plainChild = em.create(Plain, { name: 'p2', parent: plain });
    const bookmark = em.create(Bookmark, { node: nodeA, item: itemA });
    await em.flush();

    return {
      nodeA: nodeA.id,
      childOfA: childOfA.id,
      childOfB: childOfB.id,
      itemA: itemA.id,
      itemOfA: itemOfA.id,
      itemOfB: itemOfB.id,
      plainChild: plainChild.id,
      bookmark: bookmark.id,
    };
  }

  test('TPT parent known only as an uninitialized root reference', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.refresh(child, { populate: ['parent'] });

    expect(child.parent).toBe(parent);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
    expect(wrap(parent).isInitialized()).toBe(true);
    expect(em.getReference(Node, ids.nodeA)).toBe(parent);
    expect(em.getReference(NodeA, ids.nodeA)).toBe(parent);

    em.getUnitOfWork().computeChangeSets();
    expect(em.getUnitOfWork().getChangeSets()).toHaveLength(0);

    (parent as NodeA).label = 'changed';
    await em.flush();
    expect(await orm.em.fork().findOneOrFail(NodeA, ids.nodeA)).toMatchObject({ label: 'changed' });
  });

  test('TPT parent of another sub-type than the refreshed entity', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfB);

    await em.refresh(child, { populate: ['parent'] });

    expect(child).toBeInstanceOf(NodeA);
    expect(child.parent).toBeInstanceOf(NodeB);
    expect(child.parent).toMatchObject({ name: 'n2', flag: true });
  });

  test('TPT parent already initialized as its sub-type', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const parent = await em.findOneOrFail(Node, ids.nodeA);
    const child = await em.findOneOrFail(Node, ids.childOfA);
    await em.nativeUpdate(NodeA, ids.nodeA, { label: 'changed' });

    await em.refresh(child, { populate: ['parent'] });

    expect(child.parent).toBe(parent);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'changed' });
  });

  test('TPT refresh without populate keeps the parent a reference', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;
    await em.nativeUpdate(NodeA, ids.childOfA, { label: 'changed' });

    await em.refresh(child);

    expect(child).toBeInstanceOf(NodeA);
    expect(child).toMatchObject({ label: 'changed' });
    expect(child.parent).toBe(parent);
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.populate(child, ['parent']);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
  });

  test('TPT refreshed entity itself known only as an uninitialized root reference', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;

    await em.refresh(parent);

    expect(child.parent).toBe(parent);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
    expect(wrap(parent).isInitialized()).toBe(true);
  });

  test('TPT and STI root references from an entity outside of the hierarchy', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const bookmark = await em.findOneOrFail(Bookmark, ids.bookmark);
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const { node, item } = bookmark;
    expect(wrap(node).isInitialized()).toBe(false);
    expect(wrap(item).isInitialized()).toBe(false);

    await em.refresh(bookmark, { populate: ['node', 'item'] });

    expect(bookmark.node).toBe(node);
    expect(child.parent).toBe(node);
    expect(node).toBeInstanceOf(NodeA);
    expect(node).toMatchObject({ name: 'n1', label: 'a1' });
    expect(bookmark.item).toBe(item);
    expect(item).toBeInstanceOf(ItemA);
    expect(item).toMatchObject({ name: 'i1', label: 'a1' });
  });

  test('STI parent known only as an uninitialized root reference', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const itemOfA = await em.findOneOrFail(Item, ids.itemOfA);
    const itemOfB = await em.findOneOrFail(Item, ids.itemOfB);
    const parent = itemOfA.parent!;
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.refresh(itemOfA, { populate: ['parent'] });
    await em.refresh(itemOfB, { populate: ['parent'] });

    expect(itemOfA.parent).toBe(parent);
    expect(parent).toBeInstanceOf(ItemA);
    expect(parent).toMatchObject({ name: 'i1', label: 'a1' });
    expect(wrap(parent).isInitialized()).toBe(true);
    expect(itemOfB.parent).toBeInstanceOf(ItemB);
    expect(itemOfB.parent).toMatchObject({ name: 'i2', flag: true });

    em.getUnitOfWork().computeChangeSets();
    expect(em.getUnitOfWork().getChangeSets()).toHaveLength(0);
  });

  test('STI refreshed entity itself known only as an uninitialized root reference', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Item, ids.itemOfA);
    const parent = child.parent!;

    await em.refresh(parent);

    expect(child.parent).toBe(parent);
    expect(parent).toBeInstanceOf(ItemA);
    expect(parent).toMatchObject({ name: 'i1', label: 'a1' });
  });

  test('populated relation is marked as initialized without inheritance', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Plain, ids.plainChild);
    const parent = child.parent!;
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.refresh(child, { populate: ['parent'] });

    expect(child.parent).toBe(parent);
    expect(parent.name).toBe('p1');
    expect(wrap(parent).isInitialized()).toBe(true);
  });

  test('partial refresh with `fields` leaves the TPT parent reference uninitialized', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;

    await em.refresh(child, { populate: ['parent'], fields: ['name', 'parent.name'] });

    expect(child.parent).toBe(parent);
    expect(parent.name).toBe('n1');
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.populate(child, ['parent']);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
    expect(wrap(parent).isInitialized()).toBe(true);
  });

  test('TPT parent gets its sub-type when loaded after a partial refresh', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;

    await em.refresh(child, { populate: ['parent'], fields: ['name', 'parent.name'] });
    const loaded = await em.findOneOrFail(Node, ids.nodeA);

    expect(loaded).toBe(parent);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
  });

  test('partial refresh with `fields` leaves the STI parent reference uninitialized', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Item, ids.itemOfA);
    const parent = child.parent!;

    await em.refresh(child, { populate: ['parent'], fields: ['name', 'parent.name'] });

    expect(parent.name).toBe('i1');
    expect(wrap(parent).isInitialized()).toBe(false);

    await em.populate(child, ['parent']);
    expect(parent).toBeInstanceOf(ItemA);
    expect(parent).toMatchObject({ name: 'i1', label: 'a1' });
  });

  test('partial refresh with `exclude` leaves the parent reference uninitialized', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const child = await em.findOneOrFail(Node, ids.childOfA);
    const parent = child.parent!;

    await em.refresh(child, { populate: ['parent'], exclude: ['parent.name'] });

    expect(wrap(parent).isInitialized()).toBe(false);

    await em.populate(child, ['parent']);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'n1', label: 'a1' });
  });

  test('partial refresh keeps an initialized parent initialized', async () => {
    const ids = await seed();
    const em = orm.em.fork();
    const parent = await em.findOneOrFail(Node, ids.nodeA);
    const child = await em.findOneOrFail(Node, ids.childOfA);
    await em.nativeUpdate(Node, ids.nodeA, { name: 'changed' });

    await em.refresh(child, { populate: ['parent'], fields: ['name', 'parent.name'] });

    expect(child.parent).toBe(parent);
    expect(wrap(parent).isInitialized()).toBe(true);
    expect(parent).toBeInstanceOf(NodeA);
    expect(parent).toMatchObject({ name: 'changed', label: 'a1' });
  });
});
