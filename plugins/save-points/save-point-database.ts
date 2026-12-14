import { fileHashesOf, MAX_SAVE_POINTS, newestFirst } from './save-point';
import type { SavePoint, SavePointFiles } from './save-point';

const DATABASE_VERSION = 1;
// One record per save point, by its id, found by its project's id. File bytes are apart, by hash.
const SAVE_POINTS = 'savePoints';
const BY_PROJECT = 'byProject';
const FILES = 'files';

/** Each project's save points in this browser. Every change is one transaction and gives back the project's list, newest first. */
export type SavePointStorage = {
  list(projectId: string): Promise<SavePoint[]>;
  add(savePoint: SavePoint, files: SavePointFiles): Promise<SavePoint[]>;
  rename(projectId: string, id: string, name: string): Promise<SavePoint[]>;
  remove(projectId: string, id: string): Promise<SavePoint[]>;
  readFiles(savePoint: SavePoint): Promise<SavePointFiles>;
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

function hasText(value: object, field: string): boolean {
  const found: unknown = Reflect.get(value, field);
  return typeof found === 'string';
}

// What the browser gives back is checked, since another version of the app may have written it.
function isSavePoint(value: unknown): value is SavePoint {
  if (typeof value !== 'object' || value === null) return false;
  const hasWords = ['id', 'name', 'made'].every((field) => hasText(value, field));
  const project: unknown = Reflect.get(value, 'project');
  return hasWords && typeof project === 'object' && project !== null;
}

function openDatabase(): Promise<IDBDatabase> {
  const request = indexedDB.open(databaseName(), DATABASE_VERSION);
  request.onupgradeneeded = () => {
    const savePoints = request.result.createObjectStore(SAVE_POINTS, { keyPath: 'id' });
    savePoints.createIndex(BY_PROJECT, 'project.id');
    request.result.createObjectStore(FILES);
  };
  return finished(request);
}

async function listOf(savePoints: IDBObjectStore, projectId: string): Promise<SavePoint[]> {
  const stored: unknown[] = await finished(savePoints.index(BY_PROJECT).getAll(projectId));
  return newestFirst(stored.filter(isSavePoint));
}

// The bytes of these files go, unless a save point of any project still uses them.
async function removeUnusedFiles(transaction: IDBTransaction, hashes: string[]): Promise<void> {
  const stored: unknown[] = await finished(transaction.objectStore(SAVE_POINTS).getAll());
  const used = new Set(stored.filter(isSavePoint).flatMap(fileHashesOf));
  const files = transaction.objectStore(FILES);
  for (const hash of hashes) if (!used.has(hash)) files.delete(hash);
}

// Runs one change in a transaction on both stores, and gives back the project's list once it is committed.
async function change(
  database: IDBDatabase,
  projectId: string,
  work: (transaction: IDBTransaction) => Promise<void>,
): Promise<SavePoint[]> {
  const transaction = database.transaction([SAVE_POINTS, FILES], 'readwrite');
  const commit = committed(transaction);
  await work(transaction);
  const savePoints = await listOf(transaction.objectStore(SAVE_POINTS), projectId);
  await commit;
  return savePoints;
}

// Past the limit, the oldest save points of the project go, and their files with them.
async function add(transaction: IDBTransaction, savePoint: SavePoint, files: SavePointFiles) {
  const savePoints = transaction.objectStore(SAVE_POINTS);
  for (const [hash, bytes] of Object.entries(files))
    transaction.objectStore(FILES).put(bytes, hash);
  savePoints.put(savePoint);
  const dropped = (await listOf(savePoints, savePoint.project.id)).slice(MAX_SAVE_POINTS);
  for (const old of dropped) savePoints.delete(old.id);
  await removeUnusedFiles(transaction, dropped.flatMap(fileHashesOf));
}

async function rename(transaction: IDBTransaction, id: string, name: string): Promise<void> {
  const savePoints = transaction.objectStore(SAVE_POINTS);
  const stored: unknown = await finished(savePoints.get(id));
  if (isSavePoint(stored)) savePoints.put({ ...stored, name });
}

async function remove(transaction: IDBTransaction, id: string): Promise<void> {
  const savePoints = transaction.objectStore(SAVE_POINTS);
  const stored: unknown = await finished(savePoints.get(id));
  if (!isSavePoint(stored)) return;
  savePoints.delete(id);
  await removeUnusedFiles(transaction, fileHashesOf(stored));
}

async function readFiles(database: IDBDatabase, savePoint: SavePoint): Promise<SavePointFiles> {
  const files = database.transaction(FILES).objectStore(FILES);
  const found: SavePointFiles = {};
  for (const hash of fileHashesOf(savePoint)) {
    const bytes: unknown = await finished(files.get(hash));
    if (bytes instanceof Uint8Array) found[hash] = bytes;
  }
  return found;
}

/** Opens the browser database that keeps save points. It is apart from the app's own, so the base never needs to know about it. */
export async function openSavePointStorage(): Promise<SavePointStorage> {
  const database = await openDatabase();
  return {
    list: (projectId) =>
      listOf(database.transaction(SAVE_POINTS).objectStore(SAVE_POINTS), projectId),
    add: (savePoint, files) =>
      change(database, savePoint.project.id, (transaction) => add(transaction, savePoint, files)),
    rename: (projectId, id, name) =>
      change(database, projectId, (transaction) => rename(transaction, id, name)),
    remove: (projectId, id) =>
      change(database, projectId, (transaction) => remove(transaction, id)),
    readFiles: (savePoint) => readFiles(database, savePoint),
  };
}
