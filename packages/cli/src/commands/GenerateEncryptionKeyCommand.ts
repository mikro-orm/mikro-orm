import { Encryptor } from '@mikro-orm/core';
import type { BaseCommand } from '../CLIConfigurator.js';
import { CLIHelper } from '../CLIHelper.js';

export class GenerateEncryptionKeyCommand implements BaseCommand {
  command = 'encryption:generate-key';
  describe = 'Generate a new key for the encrypted properties';

  /**
   * @inheritDoc
   */
  async handler() {
    CLIHelper.dump(Encryptor.generateKey());
  }
}
