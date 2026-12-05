import type { EntityManager } from '../EntityManager.js';
import { ValidationError } from '../errors.js';
import { inspect } from '../logging/inspect.js';
import type { Dictionary, EntityMetadata, EntityName, FilterDef, FilterQuery } from '../typings.js';
import {
  clonePopulate,
  CompiledQueryCache,
  CompiledQueryRecording,
  type CompiledQueryKind,
  type CompiledQueryLookup,
  type QueryCompilation,
  type ReplayedFilterCond,
} from './CompiledQueryCache.js';
import { Utils } from './Utils.js';

type FilterType = 'read' | 'update' | 'delete';

/** Compilations of the dry runs, keyed by the throwaway fork that performs them. */
const compilations = new WeakMap<EntityManager, QueryCompilation>();

function getFilterArgs(em: EntityManager, options: unknown, name: string): Dictionary | undefined {
  const args = (options as Dictionary | undefined)?.[name];

  return Utils.isPlainObject(args) ? args : em.getFilterParams(name);
}

/** Binds the values to the compiled query and resolves the SQL for the sizes of its lists. */
function bindCompiledQuery(lookup: CompiledQueryLookup, leaves: unknown[], em: EntityManager): void {
  const params = lookup.query!.bind(leaves, em.getPlatform());

  if (params) {
    lookup.sql = lookup.query!.resolve(lookup.lists, params);
    lookup.params = params;
  }
}

/**
 * Looks up the compiled query for this call. The result carries `params` on a cache hit.
 * @internal
 */
export function lookupCompiledQuery(
  em: EntityManager,
  caller: EntityManager,
  kind: CompiledQueryKind,
  meta: EntityMetadata<any>,
  where: unknown,
  options: Dictionary,
): CompiledQueryLookup | undefined {
  const cache = em.config.getCompiledQueryCache();

  // a dry run only compiles the query on a throwaway fork, and the global result cache needs the regular path
  if (
    !cache ||
    options._compile ||
    options.compiledQueryCache === false ||
    meta.virtual ||
    em.config.get('resultCache').global
  ) {
    return undefined;
  }

  // the joined filters are resolved on the caller, a compiled query only knows the filters of the context
  const own = em.getFiltersKey(caller);

  if (own === undefined) {
    return undefined;
  }

  const filters = own + cache.getConfigFiltersKey(em.config.get('filters'));

  const leaves: unknown[] = [];
  const entry = cache.lookup(kind, meta, where, options, filters, leaves);

  if (!entry) {
    return undefined;
  }

  const lists = cache.lists;
  const query = entry.query;
  const base = leaves.length;

  if (!query) {
    return { entry, leaves, base, where, lists, prepared: { ...options } };
  }

  // formulas and custom types can produce other SQL than when the query was recorded
  if (!query.isCurrent()) {
    // once they keep doing so, the query is recorded again
    if ((entry.stale = (entry.stale ?? 0) + 1) >= 16) {
      entry.query = undefined;
      entry.seen = entry.stale = 0;
    }

    return undefined;
  }

  entry.stale &&= 0;

  if (query.stock?.(em) === false || (caller !== em && query.stock?.(caller) === false)) {
    return undefined;
  }

  const lookup: CompiledQueryLookup = {
    entry,
    leaves,
    base,
    where,
    lists,
    prepared: options,
    query,
    verify: cache.verify,
  };

  if (!query.filterCalls) {
    bindCompiledQuery(lookup, leaves, em);
  }

  return lookup;
}

/**
 * Returns the condition a replayed filter callback already produced for this filter, if any.
 * @internal
 */
export function takeReplayedFilterCond(
  findOptions: Dictionary | undefined,
  filter: FilterDef,
  type: FilterType,
  entity: string,
): Dictionary | undefined {
  const replayed = findOptions?._filterConds as ReplayedFilterCond[] | undefined;
  const idx = replayed?.findIndex(
    ({ call }) => call.name === filter.name && call.type === type && call.entity === entity,
  );

  return idx != null && idx >= 0 ? replayed!.splice(idx, 1)[0].cond : undefined;
}

/**
 * Callbacks reading the EntityManager or the options cannot be repeated, so a dry run never invokes them on its throwaway fork.
 * @internal
 */
export function skipsFilterCall(em: EntityManager, filter: FilterDef): boolean {
  const compilation = compilations.get(em);

  if (!compilation || (filter.cond as Function).length <= 2) {
    return false;
  }

  compilation.dynamic = true;

  return true;
}

/**
 * The signature of a callback does not tell whether it reads the EntityManager or the options, so a dry run watches them.
 * @internal
 */
export function watchFilterArg<T extends object | undefined>(em: EntityManager, arg: T): T {
  const compilation = compilations.get(em);

  if (!compilation || !arg) {
    return arg;
  }

  const mark = () => (compilation.dynamic = true);

  return new Proxy(arg, {
    get(target, key) {
      mark();
      const value = Reflect.get(target, key, target);

      // methods of the EntityManager use private fields, which are not reachable through a proxy
      return typeof value === 'function' ? value.bind(target) : value;
    },
    has: (target, key) => mark() && Reflect.has(target, key),
    ownKeys: target => (mark(), Reflect.ownKeys(target)),
  });
}

/**
 * Records a filter callback invoked by a dry run, so it can be invoked again when the compiled query is used.
 * @internal
 */
export function recordFilterCall(
  em: EntityManager,
  filter: FilterDef,
  cond: Dictionary,
  args: Dictionary | undefined,
  type: FilterType,
  entity: string,
  local: boolean,
): Dictionary {
  const compilation = compilations.get(em);

  if (!compilation) {
    return cond;
  }

  const leaves: unknown[] = [];
  const shape = CompiledQueryCache.filterKey(cond, leaves);

  // arguments overridden on a relation cannot be repeated
  if (shape === undefined || args !== getFilterArgs(em, compilation.filters, filter.name)) {
    compilation.dynamic = true;
    return cond;
  }

  const call = {
    name: filter.name,
    cond: local ? undefined : (filter.cond as Function),
    filter: local ? undefined : filter,
    args: filter.args,
  };
  (compilation.filterCalls ??= []).push({ ...call, entity, type, shape });
  (compilation.filterLeaves ??= []).push(...leaves);

  return compilation.recording ? (compilation.recording.substituteFilter(cond, leaves) as Dictionary) : cond;
}

/**
 * Invokes the filter callbacks of a compiled query and binds its parameters when they return the same shapes.
 * @internal
 */
export async function replayFilterCalls(
  em: EntityManager,
  lookup: CompiledQueryLookup,
  options: Dictionary,
  filters: Dictionary<FilterDef>,
): Promise<void> {
  const { leaves, query } = lookup;
  const conds: ReplayedFilterCond[] = [];

  for (const call of query!.filterCalls!) {
    const filter = call.filter ?? filters[call.name];
    const cond = call.cond ?? filter?.cond;
    const args = getFilterArgs(em, options.filters, call.name);

    // the regular path reports the missing arguments
    if (typeof cond !== 'function' || (!args && cond.length > 0 && call.args !== false)) {
      return;
    }

    const ret = await cond.call(filter, args, call.type, em, options, call.entity);

    if (CompiledQueryCache.filterKey(ret, leaves) !== call.shape) {
      // the regular path takes over, with the conditions the callbacks already returned
      Object.defineProperty(options, '_filterConds', { value: [...conds, { call, cond: ret }] });
      return;
    }

    conds.push({ call, cond: ret });
  }

  bindCompiledQuery(lookup, leaves, em);
  lookup.filterConds = conds;
}

async function compileDry(
  em: EntityManager,
  kind: CompiledQueryKind,
  entityName: EntityName,
  where: unknown,
  options: Dictionary,
  recording?: CompiledQueryRecording,
): Promise<QueryCompilation> {
  const compilation: QueryCompilation = { dry: true, filters: options.filters, recording };
  // callbacks querying through the fork need the connection of the transaction
  const fork = em.fork({ keepTransactionContext: true });
  compilations.set(fork, compilation);
  const opts = { ...options, ctx: undefined, _compile: compilation };

  if (kind === 'find') {
    await fork.find(entityName, where as FilterQuery<object>, opts);
  } else if (kind === 'findOne') {
    await fork.findOne(entityName, where as FilterQuery<object>, opts);
  } else {
    await fork.count(entityName, where as FilterQuery<object>, opts);
  }

  return compilation;
}

/** Compiles the query the regular way and compares it with the one served from the cache. */
async function verifyCompiledQuery(
  em: EntityManager,
  kind: CompiledQueryKind,
  entityName: EntityName,
  lookup: CompiledQueryLookup,
): Promise<void> {
  const dry = await compileDry(em, kind, entityName, lookup.where, lookup.prepared);
  const query = lookup.query!;
  // the callbacks can return other values every time, so the parameters are compared for the ones of the dry run
  const leaves = [...lookup.leaves.slice(0, lookup.base), ...(dry.filterLeaves ?? [])];
  const params = query.bind(leaves, em.getPlatform());
  const sql = params && query.resolve(lookup.lists, params);

  if (dry.sql !== sql || !Utils.equals(dry.params, params)) {
    throw new ValidationError(
      `Compiled query cache mismatch in ${kind}(${Utils.className(entityName)}): expected '${dry.sql}' with ${inspect(dry.params)}, got '${sql}' with ${inspect(params)}`,
    );
  }
}

/**
 * Replaces the option processing with the outcome stored in the compiled query.
 * Joined filters holding values of filter callbacks are computed for every call, as the loader passes them to the child queries.
 * @internal
 */
export async function useCompiledQuery<Options extends Dictionary>(
  em: EntityManager,
  kind: CompiledQueryKind,
  entityName: EntityName,
  lookup: CompiledQueryLookup,
  options: Options,
  getJoinedFilters?: (options: Options) => Promise<unknown>,
): Promise<Options> {
  const query = lookup.query!;
  const ret: Dictionary = { ...options, ...query.overrides };

  if (query.populate) {
    ret.populate = clonePopulate(query.populate);
  }

  if (query.joinedFilters && getJoinedFilters) {
    // the replayed callbacks already returned the conditions, do not invoke them again
    ret.populateFilter = await getJoinedFilters({ ...ret, _filterConds: lookup.filterConds } as Dictionary as Options);
  }

  if (lookup.verify) {
    await verifyCompiledQuery(em, kind, entityName, lookup);
  }

  lookup.internal = { _compiled: lookup };

  return ret as Options;
}

/**
 * Starts recording the query when the lookup picked this call for it, and captures the processed options.
 * @internal
 */
export function startCompilation(lookup: CompiledQueryLookup | undefined, options: Dictionary): void {
  if (!lookup || lookup.query) {
    return;
  }

  lookup.recording = new CompiledQueryRecording(lookup.leaves, lookup.where, lookup.prepared, lookup.lists);
  lookup.recording.capture(options);

  lookup.internal = { _compile: lookup.recording.compilation };
}

/**
 * Compiles the recorded query again with placeholder values to learn where its parameters come from.
 * @internal
 */
export async function finishCompilation(
  em: EntityManager,
  kind: CompiledQueryKind,
  entityName: EntityName,
  lookup: CompiledQueryLookup,
): Promise<void> {
  const entry = lookup.entry;
  const recording = lookup.recording!;
  entry.pending = undefined;

  // nothing to compile when the call was not a single query of a stock driver and EntityManager, or cannot be repeated
  if (recording.compilation.dynamic || recording.compilation.count !== 1) {
    entry.bypass = true;
    return;
  }

  // only one recording at a time can observe the custom type conversions, retry on the next call
  if (CompiledQueryCache.recording) {
    return;
  }

  CompiledQueryCache.recording = recording;

  try {
    const dry = await compileDry(em, kind, entityName, recording.where, recording.options, recording).finally(
      () => (CompiledQueryCache.recording = undefined),
    );
    // the values the callbacks returned for the real query are not known, so compile it once more to learn them
    const reference =
      dry.filterCalls && !dry.dynamic
        ? await compileDry(em, kind, entityName, lookup.where, lookup.prepared)
        : undefined;
    entry.query = recording.build(dry, em.getPlatform(), reference);
  } catch {
    // the query cannot be built with placeholder values
  }

  entry.bypass = !entry.query;
}
