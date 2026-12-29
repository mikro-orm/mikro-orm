import type { EntityManager } from '../EntityManager.js';
import { createAsyncContext } from './AsyncContext.js';

/** Uses `AsyncLocalStorage` to maintain a transaction-scoped EntityManager context across async operations. */
export class TransactionContext {
  private static storage = createAsyncContext<TransactionContext>();
  readonly #parent = TransactionContext.currentTransactionContext();
  readonly id: number;

  constructor(readonly em: EntityManager) {
    this.id = this.em._id;
  }

  /**
   * Creates new TransactionContext instance and runs the code inside its domain.
   */
  static create<T>(em: EntityManager, next: (...args: any[]) => T): T {
    const context = new TransactionContext(em);
    return this.storage.run(context, next);
  }

  /**
   * Returns current TransactionContext (if available).
   */
  static currentTransactionContext(): TransactionContext | undefined {
    return this.storage.getStore();
  }

  /**
   * Returns current EntityManager (if available).
   */
  static getEntityManager(name = 'default'): EntityManager | undefined {
    let context = TransactionContext.currentTransactionContext();

    while (context && context.em.name !== name) {
      context = context.#parent;
    }

    return context?.em;
  }

  /**
   * Checks whether the current code runs inside a transaction callback of the given EntityManager.
   */
  static isInside(em: EntityManager): boolean {
    let context = TransactionContext.currentTransactionContext();

    while (context && context.em !== em) {
      context = context.#parent;
    }

    return !!context;
  }
}
