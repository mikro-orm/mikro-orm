import {
  EntityManager,
  Utils,
  ValidationError,
  type CountByOptions,
  type Dictionary,
  type EntityKey,
  type EntityName,
  type EntityRepository,
  type FilterQuery,
  type GetRepository,
  type Loaded,
  type StreamOptions,
  type TransactionOptions,
  type WithUsingOptions,
} from '@mikro-orm/core';
import type { Collection, Document, TransactionOptions as MongoTransactionOptions } from 'mongodb';
import type { MongoDriver } from './MongoDriver.js';
import type { MongoEntityRepository } from './MongoEntityRepository.js';

/**
 * @inheritDoc
 */
export class MongoEntityManager<Driver extends MongoDriver = MongoDriver> extends EntityManager<Driver> {
  /**
   * Shortcut to driver's aggregate method. Available in MongoDriver only.
   */
  async aggregate(entityName: EntityName, pipeline: any[]): Promise<any[]> {
    return this.getDriver().aggregate(entityName, pipeline, this.getTransactionContext(), this.signal);
  }

  /**
   * Shortcut to driver's aggregate method. Returns a stream. Available in MongoDriver only.
   */
  async *streamAggregate<T extends object>(entityName: EntityName, pipeline: any[]): AsyncIterableIterator<T> {
    yield* this.getDriver().streamAggregate<T>(entityName, pipeline, this.getTransactionContext(), this.signal);
  }

  /**
   * @inheritDoc
   */
  override async *stream<
    Entity extends object,
    Hint extends string = never,
    Fields extends string = never,
    Excludes extends string = never,
    Using extends string = never,
  >(
    entityName: EntityName<Entity>,
    options: WithUsingOptions<StreamOptions<Entity, Hint, Fields, Excludes>, NoInfer<Entity>, Using> = {} as any,
  ): AsyncIterableIterator<Loaded<Entity, Hint, Fields, Excludes>> {
    if (!Utils.isEmpty(options.populate)) {
      throw new Error('Populate option is not supported when streaming results in MongoDB');
    }

    yield* super.stream(entityName, options as any);
  }

  getCollection<T extends Document>(entityOrCollectionName: EntityName<T> | string): Collection<T> {
    return this.getConnection().getCollection(entityOrCollectionName);
  }

  /**
   * @inheritDoc
   */
  override async countBy<Entity extends object>(
    entityName: EntityName<Entity>,
    groupBy: EntityKey<Entity> | readonly EntityKey<Entity>[],
    options: CountByOptions<Entity> = {},
  ): Promise<Dictionary<number>> {
    const em = this.getContext(false) as MongoEntityManager;
    options = em.prepareOptions(options);
    const meta = em.getMetadata().find(entityName)!;
    const fields = Utils.asArray(groupBy);

    if (options.having) {
      throw new ValidationError('The `having` option is not supported for MongoDB in `countBy`.');
    }

    await em.tryFlush(entityName, options);
    const rawWhere = options.where;
    const where = await em.processWhere(entityName, rawWhere ?? ({} as FilterQuery<Entity>), options as any, 'read');
    const renamedWhere = em.getDriver().renameFields(meta.class, where as Entity, true);

    const fieldNames = fields.flatMap(f => {
      const prop = meta.properties[f as EntityKey<Entity>];
      return prop?.fieldNames?.length ? Utils.expandEmbedded(prop).map(p => p.fieldNames[0]) : [f];
    });
    const groupId =
      fieldNames.length === 1 ? `$${fieldNames[0]}` : Object.fromEntries(fieldNames.map(f => [f, `$${f}`]));

    const pipeline: Dictionary[] = [];

    if (renamedWhere && Object.keys(renamedWhere).length > 0) {
      pipeline.push({ $match: renamedWhere });
    }

    pipeline.push({ $group: { _id: groupId, count: { $sum: 1 } } });

    const rows = await em.getDriver().aggregate(meta.class, pipeline, em.getTransactionContext(), em.signal);
    const results: Dictionary<number> = {};

    for (const row of rows) {
      const key =
        fieldNames.length === 1 ? String(row._id) : fieldNames.map(f => String(row._id[f])).join(Utils.PK_SEPARATOR);
      results[key] = +row.count;
    }

    return results;
  }

  /**
   * @inheritDoc
   */
  override getRepository<T extends object, U extends EntityRepository<T> = MongoEntityRepository<T>>(
    entityName: EntityName<T>,
  ): GetRepository<T, U> {
    return super.getRepository<T, U>(entityName);
  }

  /**
   * @inheritDoc
   */
  override async begin(
    options: Omit<TransactionOptions, 'ignoreNestedTransactions'> & MongoTransactionOptions = {},
  ): Promise<void> {
    return super.begin(options);
  }

  /**
   * @inheritDoc
   */
  override async transactional<T>(
    cb: (em: this) => Promise<T>,
    options: TransactionOptions & MongoTransactionOptions = {},
  ): Promise<T> {
    return super.transactional(cb, options);
  }
}
