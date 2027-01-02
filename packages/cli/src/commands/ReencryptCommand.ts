import type { ArgumentsCamelCase, Argv } from 'yargs';
import { colors } from '@mikro-orm/core';
import type { BaseArgs, BaseCommand } from '../CLIConfigurator.js';
import { CLIHelper } from '../CLIHelper.js';

type ReencryptArgs = BaseArgs & { force?: boolean; batchSize?: number };

export class ReencryptCommand implements BaseCommand<ReencryptArgs> {
  command = 'encryption:reencrypt';
  describe = 'Encrypt the values of encrypted properties that are not using the current key';
  builder = (args: Argv<BaseArgs>) => {
    args.option('f', {
      alias: 'force',
      type: 'boolean',
      desc: 'Re-encrypt also the values that already use the current key',
    });
    args.option('b', {
      alias: 'batch-size',
      type: 'number',
      desc: 'Number of rows processed in one transaction',
    });
    return args as Argv<ReencryptArgs>;
  };

  /**
   * @inheritDoc
   */
  async handler(args: ArgumentsCamelCase<ReencryptArgs>) {
    CLIHelper.quiet = args.quiet;
    const orm = await CLIHelper.getORM(args.contextName, args.config);
    const result = await orm.encryption.reencrypt({ force: args.force, batchSize: args.batchSize });

    for (const [entity, count] of Object.entries(result)) {
      CLIHelper.dump(`${entity}: ${count} rows updated`);
    }

    CLIHelper.info(colors.green('Encrypted properties are using the current key now'));
    await orm.close(true);
  }
}
