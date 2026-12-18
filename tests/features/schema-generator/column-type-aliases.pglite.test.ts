import { readFile, rm, writeFile } from 'node:fs/promises';
import { DatabaseSchema, EntitySchema, MikroORM } from '@mikro-orm/pglite';
import { Migrator } from '@mikro-orm/migrations';
import { TEMP_DIR } from '../../helpers.js';

const createEntity = (columnType: string) =>
  new EntitySchema({
    name: 'Test',
    tableName: 'test',
    properties: {
      id: { type: 'number', primary: true },
      val: { type: 'string', columnType, nullable: true },
    },
  });

async function diff(from: string, to: string) {
  const entity = createEntity(from);
  const orm = await MikroORM.init({ entities: [entity], dbName: 'memory://' });
  const createSQL = await orm.schema.getCreateSchemaSQL({ wrap: false });
  await orm.schema.execute(createSQL);
  orm.discoverEntity(createEntity(to), entity);
  const updateSQL = await orm.schema.getUpdateSchemaSQL({ wrap: false });
  await orm.close();

  return { createSQL, updateSQL };
}

describe('postgres column type aliases', () => {
  test.each([
    'bit varying(8)',
    'bit varying',
    'varbit(8)',
    'bit',
    'bit(8)',
    'character',
    'character(5)',
    'char',
    'bpchar',
    'national character',
    'national character(5)',
    'nchar',
    'nchar(5)',
    'national character varying(5)',
    'national character varying',
    'dec',
    'dec(10,2)',
    'float',
    'float(24)',
    'float(25)',
    'float(53)',
    'time(3) with time zone',
    'character varying(10)[]',
    'character varying[]',
    'varchar(10)[]',
    'character(5)[]',
    'character[]',
    'bpchar[]',
    'decimal(10,2)[]',
    'dec(10,2)[]',
    'numeric(10,2)[]',
    'bit varying(8)[]',
    'bit[]',
    'float[]',
    'float(10)[]',
    'int[]',
    'int[][]',
    'timestamp without time zone[]',
    'timestamp(3) with time zone[]',
    'time(3) with time zone[]',
    'text[]',
    'uuid[]',
  ])('`%s` is not altered after creating the schema', async columnType => {
    const { createSQL, updateSQL } = await diff(columnType, columnType);
    expect(createSQL).toContain(`"val" ${columnType} null`);
    expect(updateSQL).toBe('');
  });

  test.each([
    ['bit varying(8)', 'varbit(8)'],
    ['bit', 'bit(1)'],
    ['character', 'char(1)'],
    ['bpchar', 'bpchar'],
    ['bpchar[]', 'bpchar[]'],
    ['national character varying', 'varchar'],
    ['dec(10,2)', 'numeric(10,2)'],
    ['float', 'double precision'],
    ['float(24)', 'real'],
    ['time(3) with time zone', 'timetz(3)'],
    ['character varying(10)[]', 'varchar(10)[]'],
    ['decimal(10,2)[]', 'numeric(10,2)[]'],
    ['float[]', 'double precision[]'],
  ])('`%s` is stored as `%s` in snapshots of both the metadata and the database', async (columnType, expected) => {
    const orm = await MikroORM.init({ entities: [createEntity(columnType)], dbName: 'memory://' });
    await orm.schema.create();
    const actual = await DatabaseSchema.create(orm.em.getConnection(), orm.em.getPlatform(), orm.config);
    const snapshots = [orm.schema.getTargetSchema(), actual].map(schema => JSON.parse(JSON.stringify(schema)));
    await orm.close();

    expect(snapshots.map(snapshot => snapshot.tables[0].columns.val.type)).toEqual([expected, expected]);
  });

  test.each([
    'bit varying(8)',
    'bit',
    'character',
    'bpchar',
    'bpchar[]',
    'national character varying',
    'dec(10,2)',
    'float',
    'character varying(10)[]',
    'decimal(10,2)[]',
  ])('`%s` is not altered when diffing against the migration snapshot', async columnType => {
    const path = `${TEMP_DIR}/column-type-aliases-${columnType.replace(/\W+/g, '-')}`;
    const orm = await MikroORM.init({
      entities: [createEntity(columnType)],
      dbName: 'memory://',
      extensions: [Migrator],
      migrations: { path, snapshot: true, silent: true },
    });
    await orm.migrator.create(undefined, false, true);
    const fromMetadata = await orm.migrator.create();
    await orm.migrator.up();
    const fromDatabase = await orm.migrator.create();
    await orm.close();
    await rm(path, { recursive: true, force: true });

    expect(fromMetadata.diff.up).toEqual([]);
    expect(fromDatabase.diff.up).toEqual([]);
  });

  test.each([
    ['varchar(10)[]', { type: 'varchar(10)', length: null, mappedType: 'array' }],
    ['character varying(10)[]', { type: 'varchar(10)', length: 10, mappedType: 'string' }],
    ['numeric(10,2)[]', { type: 'numeric(10,2)', precision: 10, scale: 2, mappedType: 'decimal' }],
    ['decimal(10,2)[]', { type: 'numeric(10,0)', precision: null, scale: null, mappedType: 'array' }],
    ['timestamptz(3)[]', { type: 'timestamptz(3)', length: 3, mappedType: 'datetime' }],
    ['double precision[]', { type: 'double precision', mappedType: 'array' }],
    ['char(5)[]', { type: 'char(5)', length: null, mappedType: 'array' }],
    ['char', { type: 'char', length: -1, mappedType: 'character' }],
    ['character', { type: 'character', length: -1, mappedType: 'character' }],
    ['bpchar', { type: 'char', length: -1, mappedType: 'character' }],
  ])('`%s` is not altered when diffing against a migration snapshot from an older version', async (columnType, old) => {
    const path = `${TEMP_DIR}/column-type-aliases-old-${columnType.replace(/\W+/g, '-')}`;
    const orm = await MikroORM.init({
      entities: [createEntity(columnType)],
      dbName: 'memory://',
      extensions: [Migrator],
      migrations: { path, snapshot: true, snapshotName: 'snapshot', silent: true },
    });
    await orm.migrator.create(undefined, false, true);
    const snapshot = JSON.parse(await readFile(`${path}/snapshot.json`, 'utf8'));
    Object.assign(snapshot.tables[0].columns.val, old);
    await writeFile(`${path}/snapshot.json`, JSON.stringify(snapshot));
    const { diff } = await orm.migrator.create();
    await orm.close();
    await rm(path, { recursive: true, force: true });

    expect(diff.up).toEqual([]);
  });

  test.each([
    ['bit varying(8)', 'bit varying(16)'],
    ['bit varying(8)', 'bit varying'],
    ['bit', 'bit(8)'],
    ['bit', 'bit varying'],
    ['character', 'character(5)'],
    ['character', 'bpchar'],
    ['character', 'text'],
    ['nchar(5)', 'nchar(6)'],
    ['national character varying(5)', 'national character varying'],
    ['dec(10,2)', 'dec(12,2)'],
    ['dec(10,2)', 'dec(10,4)'],
    ['float', 'real'],
    ['float', 'float(24)'],
    ['float(24)', 'float(25)'],
    ['time(3) with time zone', 'time(3)'],
    ['character varying(10)[]', 'character varying(20)[]'],
    ['character varying(10)[]', 'character varying(10)'],
    ['character varying(10)[]', 'text[]'],
    ['decimal(10,2)[]', 'decimal(12,2)[]'],
    ['decimal(10,2)[]', 'decimal(10,2)'],
    ['bit varying(8)[]', 'bit varying(16)[]'],
    ['float[]', 'real[]'],
    ['int[]', 'int'],
    ['int[]', 'bigint[]'],
    ['text[]', 'uuid[]'],
    ['timestamp(3) with time zone[]', 'timestamp(6) with time zone[]'],
  ])('changing `%s` to `%s` alters the column', async (from, to) => {
    const { updateSQL } = await diff(from, to);
    expect(updateSQL).toContain(`alter table "test" alter column "val" type ${to} using ("val"::${to});`);
  });
});
