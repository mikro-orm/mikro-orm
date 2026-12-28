import { MikroORM } from '@mikro-orm/sqlite';
import { Migration, Migrator } from '@mikro-orm/migrations';

class Migration20260101000000 extends Migration {
  override up() {
    this.addSql('create table users (id integer primary key)');
  }

  override down() {
    this.addSql('drop table users');
  }
}

class Migration20260102000000_add_posts extends Migration {
  override up() {
    this.addSql('create table posts (id integer primary key)');
  }

  override down() {
    this.addSql('drop table posts');
  }
}

class Migration20260103000000_add_comments extends Migration {
  override up() {
    this.addSql('create table comments (id integer primary key)');
  }

  override down() {
    this.addSql('drop table comments');
  }
}

const first = 'Migration20260101000000';
const second = 'Migration20260102000000_add_posts';
const third = 'Migration20260103000000_add_comments';

let orm: MikroORM;

beforeEach(async () => {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [],
    discovery: { warnWhenNoEntities: false },
    extensions: [Migrator],
    migrations: {
      migrationsList: [
        Migration20260101000000,
        Migration20260102000000_add_posts,
        Migration20260103000000_add_comments,
      ],
      snapshot: false,
      silent: true,
    },
  });
});

afterEach(() => orm.close(true));

const executed = async () => (await orm.migrator.getExecuted()).map(row => row.name);

test.each([
  [{ to: '20260102000000' }, 'Migration20260102000000'],
  [{ to: 'typo' }, 'typo'],
  [{ migrations: [third, 'typo'] }, 'typo'],
  ['typo', 'typo'],
])('down with unknown name throws and reverts nothing: %j', async (options, name) => {
  await orm.migrator.up();
  await expect(orm.migrator.down(options)).rejects.toThrow(`Migrations not found: ${name}`);
  await expect(executed()).resolves.toEqual([first, second, third]);
});

test('down to a migration that was not executed throws and reverts nothing', async () => {
  await orm.migrator.up({ to: second });
  await expect(orm.migrator.down({ to: third })).rejects.toThrow(`Migrations not found: ${third}`);
  await expect(orm.migrator.down(third)).rejects.toThrow(`Migrations not found: ${third}`);
  await expect(executed()).resolves.toEqual([first, second]);
});

test.each([
  [{ to: '20260102000000' }, 'Migration20260102000000'],
  [{ from: 'typo' }, 'typo'],
  [{ from: 'typo1', to: 'typo2' }, 'typo1, typo2'],
  [{ migrations: [first, 'typo'] }, 'typo'],
  ['typo', 'typo'],
])('up with unknown name throws and runs nothing: %j', async (options, name) => {
  await expect(orm.migrator.up(options)).rejects.toThrow(`Migrations not found: ${name}`);
  await expect(executed()).resolves.toEqual([]);
});

test('known names and `to: 0` keep working', async () => {
  await orm.migrator.up({ from: first, to: second });
  await expect(executed()).resolves.toEqual([second]);
  await orm.migrator.up();
  await expect(orm.migrator.up(first)).resolves.toEqual([]);
  await orm.migrator.down({ to: 0 });
  await expect(executed()).resolves.toEqual([]);
});
