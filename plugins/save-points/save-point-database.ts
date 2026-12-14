import type { SavePoint } from './save-point';

const DATABASE_VERSION = 1;
// One entry per project, by project id: the list of its save points, newest first.
const STORE = 'savePoints';

/** Reading and writing each project's save points in this browser. */
export type SavePointStorage = {
  read(projectId: string): Promise<SavePoint[]>;
  write(projectId: string, savePoints: readonly SavePoint[]): Promise<void>;
};

// Two copies of the app in different folders of one site keep their save points apart, like their projects.
function databaseName(): string {
  return `robotblocks-save-points:${new URL('./', location.href).pathname}`;
}

function finished<Result>(request: IDBRequest<Result>): Promise<Result> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('A save point request failed'));
    };
  });
}

function hasText(value: object, field: string): boolean {
  const found: unknown = Reflect.get(value, field);
  return typeof found === 'string';
}

function hasObject(value: object, field: string): boolean {
  const found: unknown = Reflect.get(value, field);
  return typeof found === 'object' && found !== null;
}

// What the browser gives back is checked, since another version of the app may have written it.
function isSavePoint(value: unknown): value is SavePoint {
  if (typeof value !== 'object' || value === null) return false;
  const hasWords = ['id', 'name', 'made'].every((field) => hasText(value, field));
  return hasWords && hasObject(value, 'project') && hasObject(value, 'files');
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(databaseName(), DATABASE_VERSION);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(STORE);
  };
  return finished(request);
}

async function readSavePoints(database: IDBDatabase, projectId: string): Promise<SavePoint[]> {
  const stored: unknown = await finished(
    database.transaction(STORE).objectStore(STORE).get(projectId),
  );
  return Array.isArray(stored) ? stored.filter(isSavePoint) : [];
}

async function writeSavePoints(
  database: IDBDatabase,
  projectId: string,
  savePoints: readonly SavePoint[],
): Promise<void> {
  const transaction = database.transaction(STORE, 'readwrite');
  transaction.objectStore(STORE).put(savePoints, projectId);
  // A write counts once the browser has committed it, not just accepted it.
  // A full disk aborts the transaction with a QuotaExceededError, and fires no error event.
  await new Promise((resolve, reject) => {
    const fail = () => {
      reject(transaction.error ?? new Error('A save point write failed'));
    };
    transaction.addEventListener('complete', resolve);
    transaction.addEventListener('error', fail);
    transaction.addEventListener('abort', fail);
  });
}

/** Opens the browser database that keeps save points. It is apart from the app's own, so the base never needs to know about it. */
export async function openSavePointStorage(): Promise<SavePointStorage> {
  const database = await openDatabase();
  return {
    read: (projectId) => readSavePoints(database, projectId),
    write: (projectId, savePoints) => writeSavePoints(database, projectId, savePoints),
  };
}
