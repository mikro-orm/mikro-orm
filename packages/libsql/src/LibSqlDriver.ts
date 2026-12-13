import type { Configuration, Constructor } from '@mikro-orm/core';
import { AbstractSqlDriver, SqlitePlatform } from '@mikro-orm/sql';
import { LibSqlConnection } from './LibSqlConnection.js';
import { LibSqlMikroORM } from './LibSqlMikroORM.js';

/** Database driver for libSQL (Turso). */
export class LibSqlDriver extends AbstractSqlDriver<LibSqlConnection> {
  /** @internal drivers shipped with MikroORM mark themselves, queries of other subclasses are never compiled */
  static readonly compilesQueries = true;

  constructor(config: Configuration) {
    super(config, new SqlitePlatform(), LibSqlConnection, ['kysely', 'libsql']);
  }

  /** @inheritDoc */
  override getORMClass(): Constructor<LibSqlMikroORM> {
    return LibSqlMikroORM;
  }
}
