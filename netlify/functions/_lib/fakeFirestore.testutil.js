import { FieldValue } from 'firebase-admin/firestore';

/**
 * Minimal in-memory Firestore for function tests. Transactions run one at a
 * time, which matches Firestore's serializable outcome for these handlers.
 */
export function createFakeFirestore(seed = {}) {
  const docs = new Map(Object.entries(seed).map(([path, data]) => [path, structuredClone(data)]));
  const stats = { transactions: 0, reads: 0, writes: 0 };
  let queue = Promise.resolve();

  const materialize = (data) => {
    const out = {};
    for (const [key, value] of Object.entries(data)) {
      out[key] = value instanceof FieldValue ? new Date() : value;
    }
    return out;
  };

  const snapshot = (path) => {
    stats.reads += 1;
    const data = docs.get(path);
    return {
      id: path.split('/').pop(),
      exists: data !== undefined,
      data: () => (data === undefined ? undefined : structuredClone(data)),
      ref: docRef(path),
    };
  };

  const applyUpdate = (path, patch) => {
    if (!docs.has(path)) throw new Error(`NOT_FOUND ${path}`);
    docs.set(path, { ...docs.get(path), ...materialize(patch) });
    stats.writes += 1;
  };

  function docRef(path) {
    return {
      id: path.split('/').pop(),
      path,
      get: async () => snapshot(path),
      update: async (patch) => applyUpdate(path, patch),
      set: async (data, options = {}) => {
        docs.set(path, options.merge ? { ...(docs.get(path) || {}), ...materialize(data) } : materialize(data));
        stats.writes += 1;
      },
      collection: (name) => collectionRef(`${path}/${name}`),
    };
  }

  function collectionRef(path, filters = []) {
    return {
      doc: (id) => docRef(`${path}/${id}`),
      where: (field, op, value) => collectionRef(path, [...filters, { field, op, value }]),
      limit: () => collectionRef(path, filters),
      get: async () => {
        const prefix = `${path}/`;
        const rows = [...docs.keys()]
          .filter((key) => key.startsWith(prefix) && !key.slice(prefix.length).includes('/'))
          .filter((key) => filters.every((filter) => {
            const value = docs.get(key)?.[filter.field];
            if (filter.op === '==') return value === filter.value;
            if (filter.op === 'in') return filter.value.includes(value);
            return false;
          }))
          .map((key) => snapshot(key));
        return { docs: rows, empty: rows.length === 0, size: rows.length };
      },
    };
  }

  const db = {
    stats,
    data: (path) => (docs.has(path) ? structuredClone(docs.get(path)) : undefined),
    paths: (prefix) => [...docs.keys()].filter((key) => key.startsWith(prefix)),
    collection: (name) => collectionRef(name),
    runTransaction(fn) {
      const run = queue.then(async () => {
        stats.transactions += 1;
        const writes = [];
        const tx = {
          get: async (ref) => snapshot(ref.path),
          set: (ref, data) => writes.push(() => {
            docs.set(ref.path, materialize(data));
            stats.writes += 1;
          }),
          update: (ref, patch) => writes.push(() => applyUpdate(ref.path, patch)),
        };
        const result = await fn(tx);
        writes.forEach((write) => write());
        return result;
      });
      queue = run.catch(() => {});
      return run;
    },
  };
  return db;
}

export function postEvent(body, ip = '10.1.1.1') {
  return {
    httpMethod: 'POST',
    headers: { 'x-nf-client-connection-ip': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  };
}
