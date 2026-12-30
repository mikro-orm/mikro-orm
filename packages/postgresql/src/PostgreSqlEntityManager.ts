import { BasePostgreSqlEntityManager } from '@mikro-orm/sql';
import type { PostgreSqlDriver } from './PostgreSqlDriver.js';

/**
 * @inheritDoc
 */
export class PostgreSqlEntityManager<
  Driver extends PostgreSqlDriver = PostgreSqlDriver,
> extends BasePostgreSqlEntityManager<Driver> {
  /** @internal entity managers shipped with MikroORM mark themselves, queries of other subclasses are never compiled */
  static override readonly compilesQueries = true;
}
