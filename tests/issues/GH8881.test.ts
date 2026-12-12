import { defineEntity, MikroORM, p } from '@mikro-orm/sqlite';
import { Migration, Migrator } from '@mikro-orm/migrations';

const Foo = defineEntity({
  name: 'Foo',
  properties: {
    id: p.integer().primary(),
    name: p.string(),
  },
});

class CreateFoo extends Migration {
  override async up(): Promise<void> {
    this.addSql('create table `foo` (`id` integer not null primary key autoincrement, `name` text not null)');
  }
}

let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Foo],
    dbName: ':memory:',
    extensions: [Migrator],
    migrations: {
      migrationsList: [{ class: CreateFoo, name: 'CreateFoo' }],
      snapshot: false,
      silent: true,
    },
  });

  // Cloudflare D1 rejects `pragma database_list` with SQLITE_AUTH
  const connection = orm.em.getConnection();
  const execute = connection.execute.bind(connection);
  vi.spyOn(connection, 'execute').mockImplementation((query: any, ...rest: any[]) => {
    if (typeof query === 'string' && query.includes('database_list')) {
      throw new Error('D1_ERROR: not authorized: SQLITE_AUTH');
    }

    return (execute as any)(query, ...rest);
  });
});

afterAll(async () => {
  await orm.close(true);
});

test('migrations and schema diffing do not need `pragma database_list` without attached databases', async () => {
  await orm.migrator.up();
  expect(await orm.migrator.getExecuted()).toHaveLength(1);
  expect(await orm.schema.getUpdateSchemaSQL()).toBe('');
});
