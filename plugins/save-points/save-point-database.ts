import { MAX_SAVE_POINTS, newestFirst } from './save-point';
import type { SavePoint } from './save-point';
import { isStoredSavePoint } from './stored-save-point';

const DATABASE_VERSION = 1;
// One record per save point, by its id, found by its project's id. Its save file is apart, by the same id.
const SAVE_POINTS = 'savePoints';
const BY_PROJECT = 'byProject';
const SAVE_FILES = 'saveFiles';

/** Each project's save points in this browser. Every change is one transaction and gives back the project's list, newest first. */
export type SavePointStorage = {
  list(projectId: string): Promise<SavePoint[]>;
  add(savePoint: SavePoint, saveFile: Uint8Array): Promise<SavePoint[]>;
  rename(projectId: string, id: string, name: string): Promise<SavePoint[]>;
  remove(projectId: string, id: string): Promise<SavePoint[]>;
  // Every save point of a project, for when the project itself is deleted.
  removeProject(projectId: string): Promise<SavePoint[]>;
  readSaveFile(id: string): Promise<Uint8Array | undefined>;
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

// A write counts once the browser has committed it, not just accepted it.
// A full disk aborts the transaction with a QuotaExceededError, and fires no error event.
function committed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    const fail = () => {
      reject(transaction.error ?? new Error('A save point write failed'));
    };
    transaction.addEventListener('complete', () => {
      resolve();
    });
    transaction.addEventListener('error', fail);
    transaction.addEventListener('abort', fail);
  });
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(databaseName(), DATABASE_VERSION);
  request.onupgradeneeded = () => {
    const savePoints = request.result.createObjectStore(SAVE_POINTS, { keyPath: 'id' });
    savePoints.createIndex(BY_PROJECT, 'projectId');
    request.result.createObjectStore(SAVE_FILES);
  };
  return finished(request);
}

async function listOf(savePoints: IDBObjectStore, projectId: string): Promise<SavePoint[]> {
  const stored: unknown[] = await finished(savePoints.index(BY_PROJECT).getAll(projectId));
  return newestFirst(stored.filter(isStoredSavePoint));
}

// Runs one change in a transaction on both stores, and gives back the project's list once it is committed.
async function change(
  database: IDBDatabase,
  projectId: string,
  work: (transaction: IDBTransaction) => Promise<void>,
): Promise<SavePoint[]> {
  const transaction = database.transaction([SAVE_POINTS, SAVE_FILES], 'readwrite');
  const commit = committed(transaction);
  await work(transaction);
  const savePoints = await listOf(transaction.objectStore(SAVE_POINTS), projectId);
  await commit;
  return savePoints;
}

function removeEach(transaction: IDBTransaction, savePoints: readonly SavePoint[]): void {
  for (const { id } of savePoints) {
    transaction.objectStore(SAVE_POINTS).delete(id);
    transaction.objectStore(SAVE_FILES).delete(id);
  }
}

// Past the limit, the oldest save points of the project go.
async function add(transaction: IDBTransaction, savePoint: SavePoint, saveFile: Uint8Array) {
  const savePoints = transaction.objectStore(SAVE_POINTS);
  transaction.objectStore(SAVE_FILES).put(saveFile, savePoint.id);
  savePoints.put(savePoint);
  const list = await listOf(savePoints, savePoint.projectId);
  removeEach(transaction, list.slice(MAX_SAVE_POINTS));
}

async function rename(transaction: IDBTransaction, id: string, name: string): Promise<void> {
  const savePoints = transaction.objectStore(SAVE_POINTS);
  const stored: unknown = await finished(savePoints.get(id));
  if (isStoredSavePoint(stored)) savePoints.put({ ...stored, name });
}

async function remove(transaction: IDBTransaction, projectId: string, id: string) {
  const list = await listOf(transaction.objectStore(SAVE_POINTS), projectId);
  removeEach(
    transaction,
    list.filter((savePoint) => savePoint.id === id),
  );
}

async function removeProject(transaction: IDBTransaction, projectId: string): Promise<void> {
  removeEach(transaction, await listOf(transaction.objectStore(SAVE_POINTS), projectId));
}

async function readSaveFile(database: IDBDatabase, id: string): Promise<Uint8Array | undefined> {
  const transaction = database.transaction(SAVE_FILES);
  const stored: unknown = await finished(transaction.objectStore(SAVE_FILES).get(id));
  return stored instanceof Uint8Array ? stored : undefined;
}

/** Opens the browser database that keeps save points. It is apart from the app's own, so the base never needs to know about it. */
export async function openSavePointStorage(): Promise<SavePointStorage> {
  const database = await openDatabase();
  const changeOf = (projectId: string, work: (transaction: IDBTransaction) => Promise<void>) =>
    change(database, projectId, work);
  return {
    list: (projectId) =>
      listOf(database.transaction(SAVE_POINTS).objectStore(SAVE_POINTS), projectId),
    add: (savePoint, saveFile) =>
      changeOf(savePoint.projectId, (transaction) => add(transaction, savePoint, saveFile)),
    rename: (projectId, id, name) =>
      changeOf(projectId, (transaction) => rename(transaction, id, name)),
    remove: (projectId, id) =>
      changeOf(projectId, (transaction) => remove(transaction, projectId, id)),
    removeProject: (projectId) =>
      changeOf(projectId, (transaction) => removeProject(transaction, projectId)),
    readSaveFile: (id) => readSaveFile(database, id),
  };
}
