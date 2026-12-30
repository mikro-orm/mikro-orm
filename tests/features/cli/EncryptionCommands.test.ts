import { defineEntity, EncryptionManager, MikroORM, p } from '@mikro-orm/sqlite';
import { CLIHelper } from '@mikro-orm/cli';
import { GenerateEncryptionKeyCommand } from '../../../packages/cli/src/commands/GenerateEncryptionKeyCommand.js';
import { ReencryptCommand } from '../../../packages/cli/src/commands/ReencryptCommand.js';

const Secret = defineEntity({
  name: 'Secret',
  properties: {
    id: p.integer().primary(),
    value: p.string().encrypted(),
  },
});

const dumpMock = vi.spyOn(CLIHelper, 'dump').mockImplementation(() => void 0);
const closeSpy = vi.spyOn(MikroORM.prototype, 'close');
let orm: MikroORM;

beforeAll(async () => {
  orm = await MikroORM.init({
    entities: [Secret],
    dbName: ':memory:',
    encryption: {
      keys: { 1: Buffer.alloc(32, 1).toString('base64'), 2: Buffer.alloc(32, 2).toString('base64') },
      currentKey: 1,
    },
  });
  await orm.schema.create();
  vi.spyOn(CLIHelper, 'getORM').mockResolvedValue(orm);
});

afterAll(() => {
  closeSpy.mockRestore();
  return orm.close(true);
});

beforeEach(() => dumpMock.mockClear());

test('encryption:generate-key', async () => {
  await new GenerateEncryptionKeyCommand().handler();
  expect(dumpMock).toHaveBeenCalledTimes(1);
  expect(Buffer.from(dumpMock.mock.calls[0][0], 'base64')).toHaveLength(32);
});

test('encryption:reencrypt', async () => {
  const cmd = new ReencryptCommand();
  const mockOption = vi.fn();
  cmd.builder({ option: mockOption } as any);
  expect(mockOption).toHaveBeenCalledWith('f', expect.objectContaining({ alias: 'force', type: 'boolean' }));
  expect(mockOption).toHaveBeenCalledWith('b', expect.objectContaining({ alias: 'batch-size', type: 'number' }));

  orm.em.create(Secret, { value: 'foo' });
  await orm.em.flush();
  orm.config.set('encryption', { ...orm.config.get('encryption'), currentKey: 2 });
  orm.config.resetServiceCache();
  const reencrypt = vi.spyOn(EncryptionManager.prototype, 'reencrypt');
  closeSpy.mockImplementation(async () => void 0);

  await cmd.handler({ batchSize: 10 } as any);
  expect(reencrypt).toHaveBeenCalledWith({ force: undefined, batchSize: 10 });
  expect(dumpMock.mock.calls.map(call => call[0])).toEqual(['Secret: 1 rows updated']);
  expect(closeSpy).toHaveBeenCalledTimes(1);
  const [row] = await orm.em.execute('select value from secret');
  expect(row.value).toMatch(/^enc:v1:2:/);

  dumpMock.mockClear();
  await cmd.handler({ force: true } as any);
  expect(dumpMock.mock.calls[0][0]).toBe('Secret: 1 rows updated');
});
