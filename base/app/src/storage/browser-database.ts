import { STORE_NAMES } from './database';
import type { Database, StoreName, Write } from './database';

// 2 added the appState store; 3 the backups store; 4 the fileHandles store; 5 the deletedProjects store. Old stores are kept as they are.
const DATABASE_VERSION = 5;

function finished(request: IDBRequest): Promise<unknown> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('A browser storage request failed'));
    };
  });
}

function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    // A full disk shows up here as a QuotaExceededError.
    transaction.onerror = () => {
      reject(transaction.error ?? new Error('A browser storage write failed'));
    };
    transaction.onabort = () => {
      reject(transaction.error ?? new Error('A browser storage write was stopped'));
    };
  });
}

function makeStores(database: IDBDatabase): void {
  for (const store of STORE_NAMES) {
    if (!database.objectStoreNames.contains(store)) database.createObjectStore(store);
  }
}

async function readAll(database: IDBDatabase, store: StoreName): Promise<[string, unknown][]> {
  const objects = database.transaction(store).objectStore(store);
  const [keys, values] = await Promise.all([
    finished(objects.getAllKeys()),
    finished(objects.getAll()),
  ]);
  if (!Array.isArray(keys) || !Array.isArray(values)) throw new Error('Storage gave back no list');
  return keys.map((key, index) => [String(key), values[index]]);
}

async function readKeys(database: IDBDatabase, store: StoreName): Promise<string[]> {
  const keys = await finished(database.transaction(store).objectStore(store).getAllKeys());
  if (!Array.isArray(keys)) throw new Error('Storage gave back no list');
  return keys.map(String);
}

// IndexedDB refuses a transaction on no stores, so writing nothing does nothing.
function write(database: IDBDatabase, writes: readonly Write[]): Promise<void> {
  if (writes.length === 0) return Promise.resolve();
  const stores = [...new Set(writes.map((entry) => entry.store))];
  const transaction = database.transaction(stores, 'readwrite');
  for (const entry of writes) {
    const objects = transaction.objectStore(entry.store);
    if ('remove' in entry) objects.delete(entry.key);
    else objects.put(entry.value, entry.key);
  }
  const committing = committed(transaction);
  // At once: a page that is going away never gets to commit by itself, and its last save would be lost.
  transaction.commit();
  return committing;
}

// Blocked means a tab of an older version still holds the database open, so the upgrade can't run.
function opened(request: IDBOpenDBRequest): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('Browser storage could not be opened'));
    };
    request.onblocked = () => {
      reject(new Error('Browser storage is blocked by another tab of an older version'));
    };
  });
}

/** Opens this app folder's IndexedDB database. A database from a newer app version is refused, never deleted. */
export async function openBrowserDatabase(name: string): Promise<Database> {
  const request = indexedDB.open(name, DATABASE_VERSION);
  request.onupgradeneeded = () => {
    makeStores(request.result);
  };
  const database = await opened(request);
  // A newer version in another tab wants to upgrade: let go, so this tab never blocks it.
  database.onversionchange = () => {
    database.close();
  };
  return {
    read: (store, key) => finished(database.transaction(store).objectStore(store).get(key)),
    readAll: (store) => readAll(database, store),
    readKeys: (store) => readKeys(database, store),
    write: (writes) => write(database, writes),
  };
}
