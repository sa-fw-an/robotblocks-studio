import { requestResult, writeCommitted } from '@rbs/plugin-api';
import { STORE_NAMES } from './database';
import type { Database, StoreName, Write } from './database';

// 2 added the appState store; 3 the backups store; 4 the fileHandles store; 5 the deletedProjects store. Old stores are kept as they are.
const DATABASE_VERSION = 5;

const REQUEST_FAILED = 'A browser storage request failed';

function makeStores(database: IDBDatabase): void {
  for (const store of STORE_NAMES) {
    if (!database.objectStoreNames.contains(store)) database.createObjectStore(store);
  }
}

async function readAll(database: IDBDatabase, store: StoreName): Promise<[string, unknown][]> {
  const objects = database.transaction(store).objectStore(store);
  const [keys, values] = await Promise.all([
    requestResult(objects.getAllKeys(), REQUEST_FAILED),
    requestResult<unknown[]>(objects.getAll(), REQUEST_FAILED),
  ]);
  return keys.map(String).map((key, index) => [key, values[index]]);
}

async function readKeys(database: IDBDatabase, store: StoreName): Promise<string[]> {
  const request = database.transaction(store).objectStore(store).getAllKeys();
  const keys = await requestResult(request, REQUEST_FAILED);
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
  const committing = writeCommitted(transaction, 'A browser storage write failed');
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
    read: (store, key) =>
      requestResult<unknown>(
        database.transaction(store).objectStore(store).get(key),
        REQUEST_FAILED,
      ),
    readAll: (store) => readAll(database, store),
    readKeys: (store) => readKeys(database, store),
    write: (writes) => write(database, writes),
  };
}
