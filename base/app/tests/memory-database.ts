import type { Database, StoreName } from '../src/storage/database';

/** A database kept in memory, for tests. `failWith` makes every write fail with that error. */
export type MemoryDatabase = Database & {
  stores: Map<StoreName, Map<string, unknown>>;
  failWith?: Error;
};

export function makeMemoryDatabase(): MemoryDatabase {
  const stores = new Map<StoreName, Map<string, unknown>>();
  function storeOf(name: StoreName): Map<string, unknown> {
    const store = stores.get(name) ?? new Map<string, unknown>();
    stores.set(name, store);
    return store;
  }
  const database: MemoryDatabase = {
    stores,
    read: (store, key) => Promise.resolve(structuredClone(storeOf(store).get(key))),
    readAll: (store) => Promise.resolve(structuredClone([...storeOf(store).entries()])),
    readKeys: (store) => Promise.resolve([...storeOf(store).keys()]),
    write: (writes) => {
      if (database.failWith !== undefined) return Promise.reject(database.failWith);
      for (const entry of writes) {
        if ('remove' in entry) storeOf(entry.store).delete(entry.key);
        else storeOf(entry.store).set(entry.key, structuredClone(entry.value));
      }
      return Promise.resolve();
    },
  };
  return database;
}
