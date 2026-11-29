import type { EntityManager } from '../EntityManager.js';
import { ReferenceKind, type TransactionOptions, TransactionPropagation } from '../enums.js';
import { type FlushEventArgs } from '../events/EventSubscriber.js';
import { TransactionEventBroadcaster } from '../events/TransactionEventBroadcaster.js';
import { TransactionContext } from '../utils/TransactionContext.js';
import { ChangeSetType } from '../unit-of-work/ChangeSet.js';
import { TransactionStateError } from '../errors.js';
import type { Transaction } from '../connections/Connection.js';
import { helper } from '../entity/wrap.js';
import type { Dictionary, EntityProperty } from '../typings.js';

/** The nested transaction currently running on each parent transaction. */
const running = new WeakMap<Transaction, { em: EntityManager; trx?: Transaction; promise?: Promise<unknown> }>();

/**
 * Manages transaction lifecycle and propagation for EntityManager.
 */
export class TransactionManager {
  constructor(private readonly em: EntityManager) {}

  /**
   * Main entry point for handling transactional operations with propagation support.
   */
  async handle<T>(cb: (em: EntityManager) => T | Promise<T>, options: TransactionOptions = {}): Promise<T> {
    const em = this.em.getContext(false);
    options.propagation ??= TransactionPropagation.NESTED;
    options.ctx ??= em.getTransactionContext();
    const hasExistingTransaction = !!em.getTransactionContext();

    return this.executeWithPropagation(options.propagation, em, cb, options, hasExistingTransaction);
  }

  /**
   * Executes the callback with the specified propagation type.
   */
  private async executeWithPropagation<T>(
    propagation: TransactionPropagation | `${TransactionPropagation}`,
    em: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
    hasExistingTransaction: boolean,
  ): Promise<T> {
    switch (propagation) {
      case TransactionPropagation.NOT_SUPPORTED:
        return this.executeWithoutTransaction(em, cb, options);

      case TransactionPropagation.REQUIRES_NEW:
        return this.executeWithNewTransaction(em, cb, options, hasExistingTransaction);

      case TransactionPropagation.REQUIRED:
        if (hasExistingTransaction) {
          return cb(em);
        }
        return this.createNewTransaction(em, cb, options);

      case TransactionPropagation.NESTED:
        if (hasExistingTransaction) {
          return this.executeNestedTransaction(em, cb, options);
        }
        return this.createNewTransaction(em, cb, options);

      case TransactionPropagation.SUPPORTS:
        if (hasExistingTransaction) {
          return cb(em);
        }
        return this.executeWithoutTransaction(em, cb, options);

      case TransactionPropagation.MANDATORY:
        if (!hasExistingTransaction) {
          throw TransactionStateError.requiredTransactionNotFound(propagation);
        }
        return cb(em);

      case TransactionPropagation.NEVER:
        if (hasExistingTransaction) {
          throw TransactionStateError.transactionNotAllowed(propagation);
        }
        return this.executeWithoutTransaction(em, cb, options);

      default:
        throw TransactionStateError.invalidPropagation(propagation);
    }
  }

  /**
   * Suspends the current transaction and returns the suspended resources.
   */
  private suspendTransaction(em: EntityManager): unknown {
    const suspended = em.getTransactionContext();
    em.resetTransactionContext();
    return suspended;
  }

  /**
   * Resumes a previously suspended transaction.
   */
  private resumeTransaction(em: EntityManager, suspended: unknown): void {
    if (suspended != null) {
      em.setTransactionContext(suspended);
    }
  }

  /**
   * Executes operation without transaction context.
   */
  private async executeWithoutTransaction<T>(
    em: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
  ): Promise<T> {
    const suspended = this.suspendTransaction(em);
    const fork = this.createFork(em, options);
    const propagateToUpperContext = this.shouldPropagateToUpperContext(em);

    try {
      return await TransactionContext.create(fork, () =>
        this.executeTransactionFlow(fork, cb, propagateToUpperContext, em),
      );
    } finally {
      this.resumeTransaction(em, suspended);
    }
  }

  /**
   * Creates new independent transaction, suspending any existing one.
   */
  private async executeWithNewTransaction<T>(
    em: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
    hasExistingTransaction: boolean,
  ): Promise<T> {
    const fork = this.createFork(em, options);
    let suspended: unknown = null;

    // Suspend existing transaction if present
    if (hasExistingTransaction) {
      suspended = this.suspendTransaction(em);
    }

    const newOptions = { ...options, ctx: undefined };

    try {
      return await this.processTransaction(em, fork, cb, newOptions);
    } finally {
      if (suspended != null) {
        this.resumeTransaction(em, suspended);
      }
    }
  }

  /**
   * Creates new transaction context.
   */
  private async createNewTransaction<T>(
    em: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
  ): Promise<T> {
    const fork = this.createFork(em, options);
    return this.processTransaction(em, fork, cb, options);
  }

  /**
   * Executes nested transaction with savepoint.
   */
  private async executeNestedTransaction<T>(
    em: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
  ): Promise<T> {
    // a hook of the outer flush can start a transaction too, the outer flush is already writing the changes then
    if (
      (options.flushBeforeNestedTransaction ?? em.config.get('flushBeforeNestedTransaction')) &&
      !em.getUnitOfWork(false).isInsideFlush()
    ) {
      await em.flush();
    }

    const fork = this.createFork(em, options);

    // Pass existing context to create savepoint
    const nestedOptions = { ...options, ctx: em.getTransactionContext() };
    return this.processTransaction(em, fork, cb, nestedOptions);
  }

  /**
   * Creates a fork of the EntityManager with the given options.
   */
  private createFork(em: EntityManager, options: TransactionOptions): EntityManager {
    return em.fork({
      clear: options.clear ?? false,
      flushMode: options.flushMode,
      cloneEventManager: true,
      disableTransactions: options.ignoreNestedTransactions,
      loggerContext: options.loggerContext,
      signal: options.signal,
      inflightQueryAbortStrategy: options.inflightQueryAbortStrategy,
    });
  }

  /**
   * Determines if changes should be propagated to the upper context.
   */
  private shouldPropagateToUpperContext(em: EntityManager): boolean {
    return !em.global || this.em.config.get('allowGlobalContext');
  }

  /**
   * Merges entities from fork to parent EntityManager.
   */
  private mergeEntitiesToParent(fork: EntityManager, parent: EntityManager): void {
    const parentUoW = parent.getUnitOfWork(false);

    // perf: if parent is empty, we can just move all entities from the fork to skip the `em.merge` overhead
    if (parentUoW.getIdentityMap().keys().length === 0) {
      for (const entity of fork.getUnitOfWork(false).getIdentityMap()) {
        parentUoW.getIdentityMap().store(entity);
        helper(entity).__em = parent;
      }

      return;
    }

    for (const entity of fork.getUnitOfWork(false).getIdentityMap()) {
      const wrapped = helper(entity);
      const meta = wrapped.__meta;
      const parentEntity = parentUoW.getIdentityMap().getByEntity(entity);

      if (parentEntity && parentEntity !== entity) {
        const parentWrapped = helper(parentEntity);

        // Don't overwrite a fully-loaded entity with an uninitialized reference
        if (!wrapped.__initialized && parentWrapped.__initialized) {
          continue;
        }
        const parentData = parentWrapped.__data;
        const parentSnapshot = parentWrapped.__originalEntityData;
        parentWrapped.__data = { ...wrapped.__data };
        const originalEntityData = { ...wrapped.__originalEntityData } as Dictionary;

        for (const prop of meta.hydrateProps) {
          const tracked = this.getTrackedValues(prop, entity[prop.name]);

          // the fork entity can be partially loaded, and propagating a property it does not know about
          // would clobber the parent state, so we restore both its value and its snapshot entries
          if (!tracked.every(([key, value]) => value !== undefined || wrapped.__loadedProperties.has(key))) {
            this.restore(parentWrapped.__data, parentData, prop.name);
            tracked.forEach(([key]) => this.restore(originalEntityData, parentSnapshot, key));

            continue;
          }

          // only to-one relations with an inverse side are backed by `__data`, other values live on the entity itself
          if (
            ![ReferenceKind.ONE_TO_MANY, ReferenceKind.MANY_TO_MANY].includes(prop.kind) &&
            (!(prop.inversedBy || prop.mappedBy) || prop.mapToPk)
          ) {
            (parentEntity as Dictionary)[prop.name] = entity[prop.name];
          }
        }

        if (wrapped.__originalEntityData) {
          parentWrapped.__originalEntityData = originalEntityData;
        }

        // index a merged `targetKey` value, `getByKey` ignores the old one as stale
        if (meta.root.targetKeys) {
          parentUoW.getIdentityMap().store(parentEntity);
        }
      } else {
        parentUoW.merge(entity, new Set([entity]));
      }
    }
  }

  /**
   * Returns the property names a given property is tracked and snapshotted under, paired with their values.
   * Inlined embeddables are hydrated as a single object, so only their leaves tell whether it is complete.
   */
  private getTrackedValues(prop: EntityProperty, value: unknown): [string, unknown][] {
    if (prop.kind === ReferenceKind.EMBEDDED && !prop.object) {
      return Object.values(prop.embeddedProps).flatMap(child => {
        return this.getTrackedValues(child, (value as Dictionary)?.[child.embedded![1]]);
      });
    }

    return [[prop.name, value]];
  }

  private restore(target: Dictionary, source: Dictionary | undefined, key: string): void {
    if (source && key in source) {
      target[key] = source[key];
    } else {
      delete target[key];
    }
  }

  /**
   * Registers a deletion handler to sync orphan removals before flush and unset entity identities after it.
   */
  private registerDeletionHandler(fork: EntityManager, parent: EntityManager): void {
    const orphans = parent.getUnitOfWork(false).getOrphanRemoveStack();
    let synced = new Set(orphans);

    fork.getEventManager().registerSubscriber({
      // entities loaded before the transaction schedule (and cancel) their orphan removals in the parent
      beforeFlush: () => {
        const forkOrphans = fork.getUnitOfWork(false).getOrphanRemoveStack();
        [...synced].filter(e => !orphans.has(e)).forEach(e => forkOrphans.delete(e));
        [...orphans].filter(e => !synced.has(e)).forEach(e => forkOrphans.add(e));
        synced = new Set(orphans);
      },
      afterFlush: (args: FlushEventArgs) => {
        const deletionChangeSets = args.uow
          .getChangeSets()
          .filter(cs => cs.type === ChangeSetType.DELETE || cs.type === ChangeSetType.DELETE_EARLY);

        for (const cs of deletionChangeSets) {
          parent.getUnitOfWork(false).unsetIdentity(cs.entity);
        }
      },
    });
  }

  /**
   * Processes transaction execution.
   */
  private async processTransaction<T>(
    em: EntityManager,
    fork: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    options: TransactionOptions,
  ): Promise<T> {
    const propagateToUpperContext = this.shouldPropagateToUpperContext(em);
    const eventBroadcaster = new TransactionEventBroadcaster(fork, undefined);

    const current: NonNullable<ReturnType<typeof running.get>> = { em: fork };
    let ctx = options.ctx;
    let sibling = running.get(ctx!);

    // savepoints are a stack, rolling back one discards the newer ones too, so siblings have to run one after another
    while (sibling) {
      if (!TransactionContext.isInside(sibling.em)) {
        await sibling.promise!.catch(() => undefined);
      } else if (sibling.trx) {
        ctx = sibling.trx; // started from the callback of the running one, which can be waiting for it, so nest it there
      } else {
        break;
      }

      sibling = running.get(ctx!);
    }

    const promise = TransactionContext.create(fork, () =>
      fork.getConnection().transactional(
        async (trx: Transaction) => {
          fork.setTransactionContext(trx);
          current.trx = trx;

          try {
            return await this.executeTransactionFlow(fork, cb, propagateToUpperContext, em);
          } finally {
            // a failed `Promise.all()` leaves nested transactions behind, they must not outlive this savepoint
            while (ctx && running.has(trx)) {
              await running.get(trx)!.promise!.catch(() => undefined);
            }
          }
        },
        { sessionContext: fork.getTransactionSessionContext(), ...options, ctx, eventBroadcaster },
      ),
    );

    if (!ctx || sibling) {
      return promise;
    }

    const ret = promise.finally(() => running.delete(ctx));
    current.promise = ret;
    running.set(ctx, current);

    return ret;
  }

  /**
   * Executes transaction workflow with entity synchronization.
   */
  private async executeTransactionFlow<T>(
    fork: EntityManager,
    cb: (em: EntityManager) => T | Promise<T>,
    propagateToUpperContext: boolean,
    parentEm: EntityManager,
  ): Promise<T> {
    if (!propagateToUpperContext) {
      const ret = await cb(fork);
      await fork.flush();
      return ret;
    }

    // Setup: Register deletion handler before execution
    this.registerDeletionHandler(fork, parentEm);

    // Execute callback and flush
    const ret = await cb(fork);
    await fork.flush();

    // Synchronization: Merge entities back to the parent
    this.mergeEntitiesToParent(fork, parentEm);

    return ret;
  }
}
