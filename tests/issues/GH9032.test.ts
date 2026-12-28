import type { MigrationsOptions } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/sqlite';
import { Migration, Migrator } from '@mikro-orm/migrations';

class TestMigration extends Migration {
  override up() {
    this.addSql('select 1');
  }

  override down() {
    this.addSql('select 1');
  }
}

const first = 'Migration20191019110000';
const second = 'Migration20191019230000_add_posts';
const third = 'Migration20191021170000_add_comments';

let orm: MikroORM;

async function init(names: string[], options?: MigrationsOptions) {
  orm = await MikroORM.init({
    dbName: ':memory:',
    entities: [],
    discovery: { warnWhenNoEntities: false },
    extensions: [Migrator],
    migrations: {
      migrationsList: names.map(name => ({ name, class: TestMigration })),
      snapshot: false,
      silent: true,
      ...options,
    },
  });
}

beforeEach(() => init([first, second, third]));
afterEach(() => orm.close(true));

const executed = async () => (await orm.migrator.getExecuted()).map(row => row.name);

test.each([
  [{ to: '20260102000000' }, 'Migration20260102000000'],
  [{ to: '2026' }, 'Migration2026'],
  [{ to: 'Migration20191019230000' }, 'Migration20191019230000'],
  [{ to: 'typo' }, 'typo'],
  [{ migrations: [third, 'typo1', 'typo2'] }, 'typo1, typo2'],
  ['typo', 'typo'],
])('down with unknown name throws and reverts nothing: %j', async (options, name) => {
  await orm.migrator.up();
  await expect(orm.migrator.down(options)).rejects.toThrow(`Migrations not found: ${name}`);
  await expect(executed()).resolves.toEqual([first, second, third]);
});

test('down with a migration that was not executed throws and reverts nothing', async () => {
  await orm.migrator.up({ to: second });
  await expect(orm.migrator.down({ to: third })).rejects.toThrow(`Migrations not found: ${third}`);
  await expect(orm.migrator.down(third)).rejects.toThrow(`Migrations not found: ${third}`);
  await expect(executed()).resolves.toEqual([first, second]);
});

test('down with an executed migration that no longer exists throws and reverts nothing', async () => {
  await orm.migrator.up(first);
  await orm.migrator.logMigration('gone');
  await expect(orm.migrator.down([first, 'gone'])).rejects.toThrow('Migrations not found: gone');
  await expect(executed()).resolves.toEqual([first, 'gone']);
});

test.each([
  [{ to: '20260102000000' }, 'Migration20260102000000'],
  [{ from: 'typo' }, 'typo'],
  [{ from: first, to: 'typo' }, 'typo'],
  [{ migrations: [first, 'typo'] }, 'typo'],
  ['typo', 'typo'],
])('up with unknown name throws and runs nothing: %j', async (options, name) => {
  await expect(orm.migrator.up(options)).rejects.toThrow(`Migrations not found: ${name}`);
  await expect(executed()).resolves.toEqual([]);
});

test('timestamps can be shortened', async () => {
  await orm.migrator.up({ from: '2019101911', to: '2019102117' });
  await expect(executed()).resolves.toEqual([second, third]);
  await orm.migrator.down({ to: 20191019230000 });
  await expect(executed()).resolves.toEqual([second]);
  await orm.migrator.down({ migrations: ['2019101923'] });
  await expect(executed()).resolves.toEqual([]);
  await orm.migrator.up('2019101923');
  await expect(executed()).resolves.toEqual([second]);
  await orm.migrator.down({ to: 0 });
  await orm.migrator.up();
  await orm.migrator.down({ to: '2019101923' });
  await expect(executed()).resolves.toEqual([first, second]);
  await orm.migrator.down({ to: 0 });
  await expect(executed()).resolves.toEqual([]);
});

describe('ambiguous timestamp throws and changes nothing', () => {
  const error = `Migration name '20191019' is ambiguous, it matches: ${first}, ${second}`;

  test.each([{ to: '20191019' }, { from: '20191019' }, { migrations: ['20191019'] }, '20191019'])(
    'up: %j',
    async options => {
      await expect(orm.migrator.up(options)).rejects.toThrow(error);
      await expect(executed()).resolves.toEqual([]);
    },
  );

  test.each([{ to: '20191019' }, { migrations: ['20191019'] }, '20191019'])('down: %j', async options => {
    await orm.migrator.up();
    await expect(orm.migrator.down(options)).rejects.toThrow(error);
    await expect(executed()).resolves.toEqual([first, second, third]);
  });

  test('down with a match that no longer exists', async () => {
    const gone = 'Migration20191021180000_gone';
    await orm.migrator.up();
    await orm.migrator.logMigration(gone);
    await expect(orm.migrator.down('20191021')).rejects.toThrow(
      `Migration name '20191021' is ambiguous, it matches: ${third}, ${gone}`,
    );
    await expect(executed()).resolves.toEqual([first, second, third, gone]);
  });

  test('rollup', async () => {
    await orm.migrator.up();
    await expect(orm.migrator.rollup(['20191019'])).rejects.toThrow(error);
  });
});

test('exact name wins over a prefix match', async () => {
  await orm.close(true);
  await init(['1', first, `${first}_add_posts`, 'Migration10']);
  await orm.migrator.up('20191019110000');
  await expect(executed()).resolves.toEqual([first]);
  await orm.migrator.up('1');
  await expect(executed()).resolves.toEqual([first, '1']);
});

test('custom file name', async () => {
  await orm.close(true);
  await init(['migration-20191019110000', 'migration-20191019230000-posts'], {
    fileName: (timestamp, name) => `migration-${timestamp}${name ? `-${name}` : ''}`,
  });
  await orm.migrator.up('2019101923');
  await expect(executed()).resolves.toEqual(['migration-20191019230000-posts']);
  await expect(orm.migrator.up('2026')).rejects.toThrow('Migrations not found: migration-2026');
});

test.each([
  ['default name', (timestamp: string, name?: string) => `${timestamp}_${name || 'migration'}`],
  [
    'required name',
    (timestamp: string, name?: string) => {
      if (!name) {
        throw new Error('Specify migration name');
      }

      return `${timestamp}_${name}`;
    },
  ],
])('custom file name with %s', async (_, fileName) => {
  await orm.close(true);
  await init(['20191019110000_init', '20191019230000_add_posts'], { fileName });
  await orm.migrator.up({ to: '20191019230000' });
  await orm.migrator.down({ to: '2019101911' });
  await expect(executed()).resolves.toEqual(['20191019110000_init']);
  await expect(orm.migrator.down({ to: '2026' })).rejects.toThrow('Migrations not found: 2026');
});

test('custom file name with formatted timestamp', async () => {
  await orm.close(true);
  await init(['2019-1019110000', '2019-1019230000'], {
    fileName: timestamp => `${timestamp.slice(0, 4)}-${timestamp.slice(4)}`,
  });
  await orm.migrator.up('20191019230000');
  await expect(executed()).resolves.toEqual(['2019-1019230000']);
});
