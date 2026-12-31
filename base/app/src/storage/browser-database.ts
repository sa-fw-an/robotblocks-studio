import { keepDatabaseOpen, requestResult, writeCommitted } from '@rbs/plugin-api';
import type { BeginTransaction } from '@rbs/plugin-api';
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

async function readAll(begin: BeginTransaction, store: StoreName): Promise<[string, unknown][]> {
  const objects = (await begin(store)).objectStore(store);
  const [keys, values] = await Promise.all([
    requestResult(objects.getAllKeys(), REQUEST_FAILED),
    requestResult<unknown[]>(objects.getAll(), REQUEST_FAILED),
  ]);
  return keys.map(String).map((key, index) => [key, values[index]]);
}

async function readKeys(begin: BeginTransaction, store: StoreName): Promise<string[]> {
  const request = (await begin(store)).objectStore(store).getAllKeys();
  const keys = await requestResult(request, REQUEST_FAILED);
  return keys.map(String);
}

// IndexedDB refuses a transaction on no stores, so writing nothing does nothing.
async function write(begin: BeginTransaction, writes: readonly Write[]): Promise<void> {
  if (writes.length === 0) return;
  const stores = [...new Set(writes.map((entry) => entry.store))];
  const transaction = await begin(stores, 'readwrite');
  for (const entry of writes) {
    const objects = transaction.objectStore(entry.store);
    if ('remove' in entry) objects.delete(entry.key);
    else objects.put(entry.value, entry.key);
  }
  const committing = writeCommitted(transaction, 'A browser storage write failed');
  // At once: a page that is going away never gets to commit by itself, and its last save would be lost.
  transaction.commit();
  await committing;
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

async function read(begin: BeginTransaction, store: StoreName, key: string): Promise<unknown> {
  return requestResult<unknown>((await begin(store)).objectStore(store).get(key), REQUEST_FAILED);
}

/** Opens this app folder's IndexedDB database. A database from a newer app version is refused, never deleted. */
export async function openBrowserDatabase(name: string): Promise<Database> {
  const begin = await keepDatabaseOpen(() => {
    const request = indexedDB.open(name, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      makeStores(request.result);
    };
    return opened(request);
  });
  return {
    read: (store, key) => read(begin, store, key),
    readAll: (store) => readAll(begin, store),
    readKeys: (store) => readKeys(begin, store),
    write: (writes) => write(begin, writes),
  };
}
