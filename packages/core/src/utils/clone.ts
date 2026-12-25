/**
 * Inspired by https://github.com/pvorb/clone but simplified and never tries to
 * clone `EventEmitter`s to get around https://github.com/mikro-orm/mikro-orm/issues/2748
 * @internal
 */

/**
 * Get the property descriptor of a property on an object or its prototype chain.
 *
 * @param obj - The object to get the property descriptor from.
 * @param prop - The property to get the descriptor for.
 */
function getPropertyDescriptor<T>(obj: T, prop: keyof T): PropertyDescriptor | null {
  const descriptor = Object.getOwnPropertyDescriptor(obj, prop);

  if (descriptor) {
    return descriptor;
  }

  const proto = Object.getPrototypeOf(obj);
  if (proto) {
    return getPropertyDescriptor(proto, prop);
  }

  return null;
}

const TypedArray = Object.getPrototypeOf(Uint8Array);

export function clone<T>(parent: T, respectCustomCloneMethod = true): T {
  // perf: snapshots clone every scalar, skip the cycle map for primitives
  if (parent === null || typeof parent !== 'object') {
    return parent;
  }

  // already cloned objects, so shared references and cycles map to a single clone
  const clones = new Map<unknown, unknown>();

  function _clone(parent: any) {
    // cloning null always returns null
    if (parent === null) {
      return null;
    }

    if (typeof parent !== 'object') {
      return parent;
    }

    if (respectCustomCloneMethod && 'clone' in parent && typeof parent.clone === 'function') {
      // an async `clone()` signals a live stateful resource (e.g. a PGlite instance
      // in `driverOptions`, whose `clone()` boots a second WASM database) — this sync
      // function cannot await it, so keep the instance by reference instead
      if (parent.clone.constructor.name === 'AsyncFunction') {
        return parent;
      }

      if (!clones.has(parent)) {
        clones.set(parent, parent.clone());
      }

      return clones.get(parent);
    }

    let child: unknown;
    let proto;

    if (parent instanceof Map) {
      child = new Map();
    } else if (parent instanceof Set) {
      child = new Set();
    } else if (parent instanceof Promise) {
      child = new Promise((resolve, reject) => {
        parent.then(resolve.bind(null, _clone), reject.bind(null, _clone));
      });
    } else if (Array.isArray(parent)) {
      child = [];
    } else if (parent instanceof RegExp) {
      let flags = '';

      if (parent.global) {
        flags += 'g';
      }

      if (parent.ignoreCase) {
        flags += 'i';
      }

      if (parent.multiline) {
        flags += 'm';
      }

      child = new RegExp(parent.source, flags);

      if (parent.lastIndex) {
        (child as RegExp).lastIndex = parent.lastIndex;
      }
    } else if (parent instanceof Date) {
      child = new Date(parent.getTime());
    } else if (Buffer.isBuffer(parent)) {
      child = Buffer.allocUnsafe(parent.length);
      parent.copy(child as Buffer);
      return child;
    } else if (parent instanceof TypedArray) {
      child = parent.slice();
      return child;
    } else if (parent instanceof Error) {
      child = new (parent as any).constructor(parent.message);
    } else {
      proto = Object.getPrototypeOf(parent);

      // a tagged object without own keys (e.g. `Temporal`) holds its state in internal slots, which cannot be copied
      if (Symbol.toStringTag in parent && Reflect.ownKeys(parent).length === 0) {
        return parent;
      }

      child = Object.create(proto);
    }

    if (clones.has(parent)) {
      return clones.get(parent);
    }

    clones.set(parent, child);

    if (parent instanceof Map) {
      parent.forEach((value: unknown, key: string) => {
        const keyChild = _clone(key);
        const valueChild = _clone(value);
        (child as any).set(keyChild, valueChild);
      });
    }

    if (parent instanceof Set) {
      parent.forEach((value: unknown) => {
        const entryChild = _clone(value);
        (child as any).add(entryChild);
      });
    }

    for (const i in parent) {
      // an own `__proto__` key (as produced by `JSON.parse`) has no own counterpart on
      // `child` to shadow the inherited accessor, so assigning it would replace the
      // clone's prototype instead of copying the value
      if (i === '__proto__') {
        continue;
      }

      let attrs;

      if (proto) {
        attrs = getPropertyDescriptor(proto, i);
      }

      if (attrs && typeof attrs.get === 'function' && attrs.set == null) {
        continue;
      }

      // `Reflect.get` avoids V8's for-in enum cache load, which can fall into an endless deopt/reoptimize loop here
      (child as any)[i] = _clone(Reflect.get(parent, i));
    }

    const symbols = Object.getOwnPropertySymbols(parent);

    for (let i = 0; i < symbols.length; i++) {
      const symbol = symbols[i];
      const descriptor = Object.getOwnPropertyDescriptor(parent, symbol);

      if (descriptor && !descriptor.enumerable) {
        Object.defineProperty(child, symbol, { ...descriptor, value: _clone(descriptor.value) });
        continue;
      }

      (child as any)[symbol] = _clone(parent[symbol]);
    }

    return child;
  }

  return _clone(parent);
}

/**
 * Faster `clone()` for parsed JSON and similar data. Anything but plain objects and arrays is left to `clone()`.
 * @internal
 */
export function cloneData<T>(data: T, clones = new Map<unknown, unknown>()): T {
  if (data === null || typeof data !== 'object') {
    return data;
  }

  if (clones.has(data)) {
    return clones.get(data) as T;
  }

  const isArray = Array.isArray(data);

  if (!isArray && Object.getPrototypeOf(data) !== Object.prototype) {
    const instance = clone(data);
    clones.set(data, instance);

    return instance;
  }

  const copy: any = isArray ? [] : {};
  clones.set(data, copy);

  for (const key of Object.keys(data)) {
    // assigning an own `__proto__` key would replace the prototype, `clone()` skips it too
    if (key !== '__proto__') {
      copy[key] = cloneData((data as any)[key], clones);
    }
  }

  return copy;
}
