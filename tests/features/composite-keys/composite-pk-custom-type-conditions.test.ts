import { MikroORM as MsSqlMikroORM } from '@mikro-orm/mssql';
import { Collection, MikroORM, PrimaryKeyProp, Type } from '@mikro-orm/sqlite';
import {
  Entity,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

class IdType extends Type<string, number> {
  override convertToDatabaseValue(value: string): number {
    // converting twice would yield `NaN` and match nothing, so fail loudly instead
    if (typeof value !== 'string') {
      throw new Error(`Unexpected value ${JSON.stringify(value)}`);
    }

    return +value.substring(3);
  }

  override convertToJSValue(value: number): string {
    return `id-${value}`;
  }

  override getColumnType() {
    return 'integer';
  }
}

@Entity()
class Shelf {
  @PrimaryKey({ type: IdType })
  id!: string;

  @ManyToMany({ entity: () => Slot })
  featured = new Collection<Slot>(this);
}

@Entity()
class Slot {
  [PrimaryKeyProp]?: ['shelf', 'position'];

  @ManyToOne({ entity: () => Shelf, primary: true })
  shelf!: Shelf;

  @PrimaryKey({ type: 'integer' })
  position!: number;

  @Property({ type: 'string', unique: true })
  label!: string;

  @Property({ type: IdType, unique: true })
  code!: string;

  @OneToMany({ entity: () => Item, mappedBy: 'slot' })
  items = new Collection<Item>(this);
}

@Entity()
class Tag {
  [PrimaryKeyProp]?: ['slot', 'name'];

  @ManyToOne({ entity: () => Slot, primary: true })
  slot!: Slot;

  @PrimaryKey({ type: 'string' })
  name!: string;
}

@Entity()
class Item {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @ManyToOne({ entity: () => Slot, nullable: true })
  slot?: Slot;

  @ManyToOne({ entity: () => Tag, nullable: true })
  tag?: Tag;
}

@Entity()
class Note {
  @PrimaryKey({ type: 'integer' })
  id!: number;

  @ManyToOne({ entity: () => Slot, targetKey: 'label' })
  slot!: Slot;
}

@Entity()
class Badge {
  [PrimaryKeyProp]?: ['slot', 'kind'];

  @ManyToOne({ entity: () => Slot, targetKey: 'code', primary: true })
  slot!: Slot;

  @PrimaryKey({ type: 'string' })
  kind!: string;
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    metadataProvider: ReflectMetadataProvider,
    entities: [Shelf, Slot, Tag, Item, Note, Badge],
    dbName: ':memory:',
  });
  await orm.schema.create();

  const em = orm.em.fork();
  const shelf = em.create(Shelf, { id: 'id-1' });
  const slot1 = em.create(Slot, { shelf, position: 1, label: 'first', code: 'id-11' });
  const slot2 = em.create(Slot, { shelf, position: 2, label: 'second', code: 'id-12' });
  em.create(Item, { id: 1, slot: slot1, tag: em.create(Tag, { slot: slot1, name: 'a' }) });
  em.create(Item, { id: 2, slot: slot2, tag: em.create(Tag, { slot: slot2, name: 'a' }) });
  em.create(Item, { id: 3 });
  em.create(Note, { id: 1, slot: slot1 });
  em.create(Note, { id: 2, slot: slot2 });
  em.create(Badge, { slot: slot1, kind: 'x' });
  em.create(Badge, { slot: slot2, kind: 'x' });
  shelf.featured.add(slot2);
  await em.flush();
});

afterAll(() => orm.close(true));

const loadSlot = async (position: number) => {
  const em = orm.em.fork();
  return { em, slot: await em.findOneOrFail(Slot, { position }) };
};

const itemIds = async (where: (slot: Slot) => any) => {
  const { em, slot } = await loadSlot(2);
  const items = await em.find(Item, where(slot), { orderBy: { id: 'asc' } });
  return items.map(i => i.id);
};

test.each([
  ['entity', (slot: Slot) => ({ slot })],
  ['$eq with entity', (slot: Slot) => ({ slot: { $eq: slot } })],
  ['$in with entity', (slot: Slot) => ({ slot: { $in: [slot] } })],
  ['list of entities', (slot: Slot) => ({ slot: [slot] })],
  ['tuple', () => ({ slot: ['id-1', 2] })],
  ['$in with tuple', () => ({ slot: { $in: [['id-1', 2]] } })],
  ['PK object', () => ({ slot: { shelf: 'id-1', position: 2 } })],
  ['nested PK object', () => ({ slot: { shelf: { id: 'id-1' }, position: 2 } })],
  ['$in with PK object', () => ({ slot: { $in: [{ shelf: 'id-1', position: 2 }] } })],
  ['$or', (slot: Slot) => ({ $or: [{ slot }, { id: -1 }] })],
  ['$or inside relation', (slot: Slot) => ({ slot: { $or: [{ $eq: slot }, { position: 7 }] } })],
  ['relation property', () => ({ slot: { shelf: 'id-1', label: 'second' } })],
])('composite FK condition: %s', async (_, where) => {
  await expect(itemIds(where)).resolves.toEqual([2]);
});

test.each([
  ['$nin with entity', (slot: Slot) => ({ slot: { $nin: [slot] } }), [1]],
  ['$ne with entity', (slot: Slot) => ({ slot: { $ne: slot } }), [1]],
  ['$not', (slot: Slot) => ({ $not: { slot } }), [1]],
  ['null', () => ({ slot: null }), [3]],
  ['$nin with a single tuple', () => ({ slot: { $nin: ['id-1', 2] } }), [1]],
  ['$ne null', () => ({ slot: { $ne: null } }), [1, 2]],
])('composite FK exclusion: %s', async (_, where, expected) => {
  await expect(itemIds(where)).resolves.toEqual(expected);
});

test.each([
  ['tuple list', [['id-1', 2]]],
  ['$in', { $in: [['id-1', 2]] }],
  ['$nin', { $nin: [['id-1', 1]] }],
  ['$in with PK object', { $in: [{ shelf: 'id-1', position: 2 }] }],
  ['$eq', { $eq: ['id-1', 2] }],
  ['PK object', { shelf: 'id-1', position: 2 }],
])('composite PK condition: %s', async (_, where) => {
  const slots = await orm.em.fork().find(Slot, where as any);
  expect(slots.map(s => s.position)).toEqual([2]);
});

test.each([
  ['entity', (tag: Tag) => ({ tag })],
  ['$in with entity', (tag: Tag) => ({ tag: { $in: [tag] } })],
  ['flat tuple', () => ({ tag: ['id-1', 2, 'a'] })],
  ['nested tuple', () => ({ tag: [['id-1', 2], 'a'] })],
  ['PK object', () => ({ tag: { slot: { shelf: 'id-1', position: 2 }, name: 'a' } })],
  ['PK object with a tuple', () => ({ tag: { slot: ['id-1', 2], name: 'a' } })],
  ['list with nested tuple', () => ({ tag: [[['id-1', 2], 'a']] })],
])('nested composite FK condition: %s', async (_, where) => {
  const em = orm.em.fork();
  const tag = await em.findOneOrFail(Tag, { slot: { position: 2 } });
  const items = await em.find(Item, where(tag) as any);
  expect(items.map(i => i.id)).toEqual([2]);
});

test('nested composite PK condition', async () => {
  const em = orm.em.fork();
  await expect(em.find(Tag, [[['id-1', 2], 'a']] as any)).resolves.toHaveLength(1);
  await expect(em.find(Tag, { $in: [['id-1', 2, 'a']] } as any)).resolves.toHaveLength(1);
});

test('relation with `targetKey` to an entity with composite PK', async () => {
  const em = orm.em.fork();
  await expect(em.count(Note, { slot: ['first', 'second'] } as any)).resolves.toBe(2);
  await expect(em.count(Note, { slot: { $in: ['first', 'second'] } } as any)).resolves.toBe(2);
});

test('composite PK including a relation with `targetKey`', async () => {
  const em = orm.em.fork();
  await expect(em.count(Badge, [['id-12', 'x']] as any)).resolves.toBe(1);
  await expect(em.count(Badge, { $in: [['id-12', 'x']] } as any)).resolves.toBe(1);
});

test('root operator on a simple PK with custom type', async () => {
  const em = orm.em.fork();
  await expect(em.find(Shelf, { $in: ['id-1'] } as any)).resolves.toHaveLength(1);
});

test('nested composite PK without tuple comparison support', async () => {
  const mssql = new MsSqlMikroORM({
    metadataProvider: ReflectMetadataProvider,
    entities: [Shelf, Slot, Tag, Item],
    dbName: 'not-used',
  });
  const query = (where: any) => mssql.em.createQueryBuilder(Tag, 't').where(where).getFormattedQuery();
  const expected = "[t].[slot_shelf_id] = 1 and [t].[slot_position] = 2 and [t].[name] = N'a'";

  for (const key of [
    ['id-1', 2, 'a'],
    [['id-1', 2], 'a'],
  ]) {
    expect(query({ $in: [key] })).toContain(expected);
    expect(query([key])).toContain(expected);
    expect(query(key)).toContain(expected);
  }

  await mssql.close(true);
});

test('comparison operators without tuple comparison support', async () => {
  const mssql = new MsSqlMikroORM({
    metadataProvider: ReflectMetadataProvider,
    entities: [Shelf, Slot, Tag, Item],
    dbName: 'not-used',
  });
  const slot = {
    $ne: 'not (slot_shelf_id = 1 and slot_position = 2)',
    $gt: '((slot_shelf_id > 1) or (slot_shelf_id = 1 and slot_position > 2))',
  };
  const tag = {
    $ne: "not (tag_slot_shelf_id = 1 and tag_slot_position = 2 and tag_name = N'a')",
    $gt: "((tag_slot_shelf_id > 1) or (tag_slot_shelf_id = 1 and tag_slot_position > 2) or (tag_slot_shelf_id = 1 and tag_slot_position = 2 and tag_name > N'a'))",
  };

  for (const op of ['$ne', '$gt'] as const) {
    for (const [where, expected] of [
      [{ slot: { [op]: ['id-1', 2] } }, slot[op]],
      [{ tag: { [op]: ['id-1', 2, 'a'] } }, tag[op]],
      [{ tag: { [op]: [['id-1', 2], 'a'] } }, tag[op]],
      [{ tag: { [op]: { slot: { shelf: 'id-1', position: 2 }, name: 'a' } } }, tag[op]],
    ] as [any, string][]) {
      const aliased = expected.replace(/(slot|tag)_\w+/g, '[i].[$&]');
      const plain = expected.replace(/(slot|tag)_\w+/g, '[$&]');
      const sql = (qb: { getFormattedQuery(): string }) => qb.getFormattedQuery();
      expect(sql(mssql.em.createQueryBuilder(Item, 'i').where(where))).toBe(
        `select [i].* from [item] as [i] where ${aliased}`,
      );
      expect(sql(mssql.em.createQueryBuilder(Item).delete(where))).toContain(`delete from [item] where ${plain};`);
      expect(sql(mssql.em.createQueryBuilder(Item).update({ slot: null }).where(where))).toContain(` where ${plain};`);
    }
  }

  await mssql.close(true);
});

test('M:N to an entity with composite PK', async () => {
  const { em, slot } = await loadSlot(2);
  await expect(em.find(Shelf, { featured: slot })).resolves.toHaveLength(1);
  await expect(em.find(Shelf, { featured: { $in: [slot] } })).resolves.toHaveLength(1);
  await expect(em.find(Shelf, { featured: { $some: slot } } as any)).resolves.toHaveLength(1);
  await expect(em.find(Shelf, { featured: { $some: { shelf: 'id-1', label: 'second' } } })).resolves.toHaveLength(1);

  const other = await loadSlot(1);
  await expect(other.em.find(Shelf, { featured: other.slot })).resolves.toHaveLength(0);
});

test('query builder', async () => {
  const { em, slot } = await loadSlot(2);
  await expect(em.createQueryBuilder(Item).where({ slot }).getResult()).resolves.toHaveLength(1);
  await expect(
    em
      .createQueryBuilder(Item)
      .where({ slot: { $in: [slot] } })
      .getResult(),
  ).resolves.toHaveLength(1);
  await expect(
    em
      .createQueryBuilder(Slot)
      .where({ $in: [['id-1', 2]] } as any)
      .getResult(),
  ).resolves.toHaveLength(1);
});

test('count, native update and populate', async () => {
  const { em, slot } = await loadSlot(2);
  await expect(em.count(Item, { slot })).resolves.toBe(1);
  await expect(em.nativeUpdate(Item, { slot }, { id: 2 })).resolves.toBe(1);

  const fork = orm.em.fork();
  const items = await fork.find(Item, { slot: { $ne: null } }, { populate: ['slot'], strategy: 'select-in' });
  expect(items.map(i => i.slot!.label).sort()).toEqual(['first', 'second']);
  const slots = await orm.em
    .fork()
    .find(Slot, {}, { populate: ['items'], strategy: 'select-in', orderBy: { position: 1 } });
  expect(slots.map(s => s.items.getIdentifiers())).toEqual([[1], [2]]);
  const [shelf] = await fork.find(Shelf, {}, { populate: ['featured'], strategy: 'select-in' });
  expect(shelf.featured.getItems().map(s => s.position)).toEqual([2]);
});
