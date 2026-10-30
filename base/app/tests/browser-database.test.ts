import { afterEach, expect, test, vi } from 'vitest';
import { openBrowserDatabase } from '../src/storage/index';

// Just enough of IndexedDB's open request for the test to fire its events by hand.
function stubIndexedDb() {
  const database = {
    close: vi.fn(),
    transaction: vi.fn(),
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
  vi.stubGlobal('indexedDB', { open: () => request });
  return { database, request };
}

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
