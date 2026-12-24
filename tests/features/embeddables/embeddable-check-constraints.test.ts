import { defineEntity, type EntitySchema, MikroORM, p } from '@mikro-orm/sqlite';
import {
  Check,
  Embeddable,
  Embedded,
  Entity,
  PrimaryKey,
  Property,
  ReflectMetadataProvider,
} from '@mikro-orm/decorators/legacy';

const Dimensions = defineEntity({
  name: 'Dimensions',
  embeddable: true,
  properties: {
    width: p.integer(),
    height: p.integer().check(columns => `${columns.height} > 0`),
  },
  checks: [{ expression: columns => `${columns.width} > ${columns.height}` }],
});

async function initORM(...entities: any[]) {
  return MikroORM.init({ dbName: ':memory:', entities: [Dimensions, ...entities] });
}

async function getChecks(...entities: any[]) {
  const orm = await initORM(...entities);
  const tables = orm.schema.getTargetSchema().getTables();
  await orm.close();

  return tables.flatMap(table => table.getChecks().map(check => `${check.name}: ${check.expression as string}`));
}

describe('check constraints on embeddables', () => {
  test('are copied to the owning entity', async () => {
    const Box = defineEntity({
      name: 'Box',
      properties: { id: p.integer().primary(), size: p.embedded(Dimensions) },
    });
    const orm = await initORM(Box);
    await orm.schema.create();

    expect(orm.getMetadata(Box).checks).toEqual([
      { name: 'box_size_check', property: undefined, expression: 'size_width > size_height' },
      { name: 'box_size_height_check', property: 'size_height', expression: 'size_height > 0' },
    ]);
    await expect(orm.schema.getUpdateSchemaSQL({ wrap: false })).resolves.toBe('');

    await orm.em.fork().insert(Box, { id: 1, size: { width: 2, height: 1 } });
    await expect(orm.em.fork().insert(Box, { id: 2, size: { width: 2, height: -1 } })).rejects.toThrow(
      'CHECK constraint failed: size_height > 0',
    );
    await expect(orm.em.fork().insert(Box, { id: 3, size: { width: 1, height: 2 } })).rejects.toThrow(
      'CHECK constraint failed: box_size_check',
    );
    await orm.close();
  });

  test('use the column names of each embedded property', async () => {
    const Wrapper = defineEntity({
      name: 'Wrapper',
      embeddable: true,
      properties: { inner: p.embedded(Dimensions) },
    });
    const Box = defineEntity({
      name: 'Box',
      properties: {
        id: p.integer().primary(),
        plain: p.embedded(Dimensions).prefix(false),
        outer: p.embedded(Dimensions).prefix('o_'),
        wrapper: p.embedded(Wrapper),
      },
    });

    await expect(getChecks(Wrapper, Box)).resolves.toEqual([
      'box_plain_check: width > height',
      'box_height_check: height > 0',
      'box_outer_check: o_width > o_height',
      'box_o_height_check: o_height > 0',
      'box_wrapper_inner_check: wrapper_inner_width > wrapper_inner_height',
      'box_wrapper_inner_height_check: wrapper_inner_height > 0',
    ]);
  });

  test('keep the explicit name and string expression', async () => {
    const Range = defineEntity({
      name: 'Range',
      embeddable: true,
      properties: { from: p.integer(), to: p.integer() },
      checks: [{ name: 'valid_range', expression: 'range_from < range_to' }],
    });
    const Event = defineEntity({
      name: 'Event',
      properties: { id: p.integer().primary(), range: p.embedded(Range) },
    });

    await expect(getChecks(Range, Event)).resolves.toEqual(['valid_range: range_from < range_to']);
  });

  test('can be defined via decorators', async () => {
    @Embeddable()
    @Check({ expression: columns => `${columns.width} < 100` })
    class Size {
      @Property({ type: 'integer', check: 'size_width > 0' })
      width!: number;
    }

    @Entity()
    class Box {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Embedded(() => Size)
      size!: Size;
    }

    const orm = await MikroORM.init({
      metadataProvider: ReflectMetadataProvider,
      dbName: ':memory:',
      entities: [Size, Box],
    });
    expect(orm.getMetadata(Box).checks).toEqual([
      { name: 'box_size_width_check', property: 'size_width', expression: 'size_width > 0' },
      { name: 'box_size_check', property: undefined, expression: 'size_width < 100' },
    ]);
    await orm.close();
  });

  test('are ignored when the embeddable has no columns', async () => {
    const Box = defineEntity({
      name: 'Box',
      properties: {
        id: p.integer().primary(),
        object: p.embedded(Dimensions).object(),
        array: p.embedded(Dimensions).array(),
        virtual: p.embedded(Dimensions).persist(false),
      },
    });

    await expect(getChecks(Box)).resolves.toEqual([]);
  });

  test('are ignored for polymorphic embeddables, but not when a single variant is embedded', async () => {
    @Embeddable({ abstract: true, discriminatorColumn: 'type' })
    abstract class Animal {
      @Property({ type: 'string' })
      type!: string;

      @Property({ type: 'integer', check: columns => `${columns.weight} > 0` })
      weight!: number;
    }

    @Embeddable({ discriminatorValue: 'cat' })
    @Check({ expression: columns => `${columns.weight} < 10` })
    class Cat extends Animal {
      override type = 'cat';
    }

    @Embeddable({ discriminatorValue: 'dog' })
    @Check({ expression: columns => `${columns.weight} < 100` })
    class Dog extends Animal {
      override type = 'dog';
    }

    @Entity()
    class UnionOwner {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Embedded(() => [Cat, Dog])
      pet!: Cat | Dog;
    }

    @Entity()
    class BaseOwner {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Embedded(() => Animal)
      pet!: Animal;
    }

    @Entity()
    class CatOwner {
      @PrimaryKey({ type: 'integer' })
      id!: number;

      @Embedded(() => Cat)
      pet!: Cat;
    }

    const catChecks = ['cat_owner_pet_check: pet_weight < 10', 'cat_owner_pet_weight_check: pet_weight > 0'];

    for (const owners of [[UnionOwner], [BaseOwner], [CatOwner], [UnionOwner, BaseOwner, CatOwner]]) {
      const orm = await MikroORM.init({
        metadataProvider: ReflectMetadataProvider,
        dbName: ':memory:',
        entities: [Animal, Cat, Dog, ...owners],
      });
      const checks = orm.schema
        .getTargetSchema()
        .getTables()
        .flatMap(table => table.getChecks().map(check => `${check.name}: ${check.expression as string}`));
      expect(checks.sort()).toEqual((owners as unknown[]).includes(CatOwner) ? catChecks : []);
      await orm.schema.create();

      for (const owner of owners.filter(owner => owner !== CatOwner)) {
        const cat = Object.assign(new Cat(), { weight: 5 });
        const dog = Object.assign(new Dog(), { weight: 50 });
        const em = orm.em.fork();
        em.create(owner as typeof UnionOwner, { id: 1, pet: cat });
        em.create(owner as typeof UnionOwner, { id: 2, pet: dog });
        await em.flush();
        await expect(orm.em.fork().count(owner as typeof UnionOwner)).resolves.toBe(2);
      }

      await orm.close();
    }
  });

  test('do not leak between ORM instances', async () => {
    const createBox = (prefix: string) =>
      defineEntity({
        name: 'Box',
        properties: { id: p.integer().primary(), size: p.embedded(Dimensions).prefix(prefix) },
      });
    const Box = createBox('a_');
    const expected = ['box_size_check: a_width > a_height', 'box_a_height_check: a_height > 0'];

    await expect(getChecks(Box)).resolves.toEqual(expected);
    await expect(getChecks(Box)).resolves.toEqual(expected);
    await expect(getChecks(createBox('b_'))).resolves.toEqual([
      'box_size_check: b_width > b_height',
      'box_b_height_check: b_height > 0',
    ]);
  });

  test('of a nested embeddable do not leak to entities discovered later', async () => {
    const Wrapper = defineEntity({
      name: 'Wrapper',
      embeddable: true,
      properties: { inner: p.embedded(Dimensions) },
    });
    const createOwner = (name: string) =>
      defineEntity({ name, properties: { id: p.integer().primary(), size: p.embedded(Wrapper) } });
    const orm = await initORM(Wrapper, createOwner('Box'));
    orm.discoverEntity(createOwner('Crate'));
    const tables = orm.schema.getTargetSchema().getTables();
    await orm.close();

    for (const table of tables) {
      expect(table.getChecks().map(check => `${check.name}: ${check.expression as string}`)).toEqual([
        `${table.name}_size_inner_check: size_inner_width > size_inner_height`,
        `${table.name}_size_inner_height_check: size_inner_height > 0`,
      ]);
    }
  });

  test.each(['sti', 'tpt'] as const)('are created once with %s', async inheritance => {
    const Shape = defineEntity({
      name: 'Shape',
      ...(inheritance === 'tpt' ? { inheritance } : { discriminatorColumn: 'type', discriminatorValue: 'shape' }),
      properties: { id: p.integer().primary(), size: p.embedded(Dimensions) },
    });
    const Crate: EntitySchema<any, any> = defineEntity({
      name: 'Crate',
      extends: Shape,
      discriminatorValue: inheritance === 'sti' ? 'crate' : undefined,
      properties: { hole: p.embedded(Dimensions) },
    });
    const table = inheritance === 'sti' ? 'shape' : 'crate';

    const checks = await getChecks(Shape, Crate);
    expect(checks.filter(check => !check.includes('type')).sort()).toEqual(
      [
        'shape_size_height_check: size_height > 0',
        'shape_size_check: size_width > size_height',
        `${table}_hole_height_check: hole_height > 0`,
        `${table}_hole_check: hole_width > hole_height`,
      ].sort(),
    );
  });
});
