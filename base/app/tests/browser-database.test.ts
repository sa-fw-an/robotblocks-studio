import { afterEach, expect, test, vi } from 'vitest';
import { openBrowserDatabase } from '../src/storage/index';

// The stores a version 2 database already has.
const VERSION_2_STORES = ['projectList', 'projects', 'blobs', 'settings', 'viewState', 'appState'];

// Just enough of IndexedDB's open request for the test to fire its events by hand.
function stubIndexedDb(storedStores: string[] = []) {
  const database = {
    close: vi.fn(),
    transaction: vi.fn(),
    createObjectStore: vi.fn(),
    objectStoreNames: { contains: (store: string) => storedStores.includes(store) },
    onversionchange: null as (() => void) | null,
  };
  const request = {
    result: database,
    error: null,
    onsuccess: null as (() => void) | null,
    onerror: null as (() => void) | null,
    onblocked: null as (() => void) | null,
    onupgradeneeded: null as (() => void) | null,
  };
  const open = vi.fn(() => request);
  vi.stubGlobal('indexedDB', { open });
  return { database, request, open };
}

test('a version 2 database upgrades to 5 by adding only the stores it lacks', async () => {
  const { database, request, open } = stubIndexedDb(VERSION_2_STORES);
  const opening = openBrowserDatabase('robotblocks:/');

  request.onupgradeneeded?.();
  request.onsuccess?.();
  await opening;

  expect(open).toHaveBeenCalledWith('robotblocks:/', 5);
  expect(database.createObjectStore.mock.calls).toEqual([
    ['backups'],
    ['fileHandles'],
    ['deletedProjects'],
  ]);
});

test('a version 4 database upgrades to 5 by adding only the deletedProjects store', async () => {
  const { database, request } = stubIndexedDb([...VERSION_2_STORES, 'backups', 'fileHandles']);
  const opening = openBrowserDatabase('robotblocks:/');

  request.onupgradeneeded?.();
  request.onsuccess?.();
  await opening;

  expect(database.createObjectStore.mock.calls).toEqual([['deletedProjects']]);
});

test('a new database gets every store', async () => {
  const { database, request } = stubIndexedDb();
  const opening = openBrowserDatabase('robotblocks:/');

  request.onupgradeneeded?.();
  request.onsuccess?.();
  await opening;

  expect(database.createObjectStore.mock.calls).toEqual(
    [...VERSION_2_STORES, 'backups', 'fileHandles', 'deletedProjects'].map((store) => [store]),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a tab closes its database when a newer app version wants to upgrade it', async () => {
  const { database, request } = stubIndexedDb();
  const opening = openBrowserDatabase('robotblocks:/');
  request.onsuccess?.();
  await opening;

  database.onversionchange?.();

  expect(database.close).toHaveBeenCalled();
});

test('opening fails, instead of waiting forever, when an old tab will not let go', async () => {
  const { request } = stubIndexedDb();
  const opening = openBrowserDatabase('robotblocks:/');

  request.onblocked?.();

  await expect(opening).rejects.toThrow('blocked');
});

test('writing nothing opens no transaction, which IndexedDB would refuse', async () => {
  const { database, request } = stubIndexedDb();
  const opening = openBrowserDatabase('robotblocks:/');
  request.onsuccess?.();

  await (await opening).write([]);

  expect(database.transaction).not.toHaveBeenCalled();
});

test('a write is committed at once, so a page that is going away keeps it', async () => {
  const { database, request } = stubIndexedDb();
  const steps: string[] = [];
  const transaction = Object.assign(new EventTarget(), {
    objectStore: () => ({ put: () => steps.push('put') }),
    commit: () => {
      steps.push('commit');
      transaction.dispatchEvent(new Event('complete'));
    },
  });
  database.transaction.mockReturnValue(transaction);
  const opening = openBrowserDatabase('robotblocks:/');
  request.onsuccess?.();

  await (await opening).write([{ store: 'projects', key: 'p1', value: 'text' }]);

  expect(steps).toEqual(['put', 'commit']);
});

test('a save after the browser closed the database by itself opens it again and is stored', async () => {
  const { database, request, open } = stubIndexedDb();
  const transaction = Object.assign(new EventTarget(), {
    objectStore: () => ({ put: vi.fn() }),
    commit: () => transaction.dispatchEvent(new Event('complete')),
  });
  database.transaction.mockReturnValue(transaction).mockImplementationOnce(() => {
    throw new DOMException('The database connection is closing', 'InvalidStateError');
  });
  const opening = openBrowserDatabase('robotblocks:/');
  request.onsuccess?.();
  const saving = (await opening).write([{ store: 'projects', key: 'p1', value: 'text' }]);
  await vi.waitFor(() => {
    expect(open).toHaveBeenCalledTimes(2);
  });
  request.onsuccess?.();

  await expect(saving).resolves.toBeUndefined();
});

test('a write the browser cut off by closing the database fails, and is not written again', async () => {
  const { database, request, open } = stubIndexedDb();
  const transaction = Object.assign(new EventTarget(), {
    error: new DOMException('Connection is closing', 'AbortError'),
    objectStore: () => ({ put: vi.fn() }),
    commit: () => transaction.dispatchEvent(new Event('abort')),
  });
  database.transaction.mockReturnValue(transaction);
  const opening = openBrowserDatabase('robotblocks:/');
  request.onsuccess?.();

  const saving = (await opening).write([{ store: 'projects', key: 'p1', value: 'text' }]);

  await expect(saving).rejects.toBe(transaction.error);
  expect(database.transaction).toHaveBeenCalledTimes(1);
  expect(open).toHaveBeenCalledTimes(1);
});
