// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import { MAX_SAVE_POINTS } from '../save-point';
import type { SavePoint } from '../save-point';
import { openSavePointStorage } from '../save-point-database';
import { makeFakeIndexedDb } from './fake-indexed-db';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SAVE_FILE = new Uint8Array([1, 2, 3]);

// Save point number `index` is made `index` minutes after ten, so a later one is newer.
function savePointNumber(index: number, projectId = 'p1'): SavePoint {
  const made = new Date(Date.UTC(2026, 11, 14, 10, index)).toISOString();
  return { id: `s${index}`, projectId, name: `number ${index}`, made, blockCount: 1 };
}

async function openOnFake() {
  const fake = makeFakeIndexedDb();
  vi.stubGlobal('indexedDB', fake.indexedDB);
  return { storage: await openSavePointStorage(), database: fake.database };
}

test('the list is newest first, and carries no save file', async () => {
  const { storage } = await openOnFake();
  await storage.add(savePointNumber(1), SAVE_FILE);
  await storage.add(savePointNumber(2), SAVE_FILE);

  const listed = await storage.list('p1');

  expect(listed).toEqual([savePointNumber(2), savePointNumber(1)]);
  expect(await storage.readSaveFile('s1')).toEqual(SAVE_FILE);
});

test('renaming changes only the name, and leaves the save file alone', async () => {
  const { storage } = await openOnFake();
  await storage.add(savePointNumber(1), SAVE_FILE);

  const listed = await storage.rename('p1', 's1', 'chorus done');

  expect(listed).toEqual([{ ...savePointNumber(1), name: 'chorus done' }]);
  expect(await storage.readSaveFile('s1')).toEqual(SAVE_FILE);
});

test('deleting a save point deletes its save file too', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1), SAVE_FILE);

  expect(await storage.remove('p1', 's1')).toEqual([]);
  expect(database.rows('saveFiles').size).toBe(0);
});

test('past the limit, the oldest save point and its save file go', async () => {
  const { storage, database } = await openOnFake();
  for (let index = 0; index < MAX_SAVE_POINTS; index++) {
    await storage.add(savePointNumber(index), SAVE_FILE);
  }

  const listed = await storage.add(savePointNumber(MAX_SAVE_POINTS), SAVE_FILE);

  expect(listed).toHaveLength(MAX_SAVE_POINTS);
  expect(listed.at(-1)?.id).toBe('s1');
  expect(database.rows('saveFiles').has('s0')).toBe(false);
});

test("removing a project's save points leaves other projects' alone", async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1, 'p1'), SAVE_FILE);
  await storage.add(savePointNumber(2, 'p2'), SAVE_FILE);

  await storage.removeProject('p1');

  expect(await storage.list('p1')).toEqual([]);
  expect(await storage.list('p2')).toEqual([savePointNumber(2, 'p2')]);
  expect([...database.rows('saveFiles').keys()]).toEqual(['s2']);
});

test('a stored save point that is not whole is skipped, so the list never breaks on it', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1), SAVE_FILE);
  const made = '2026-12-14T11:00:00.000Z';
  database.rows('savePoints').set('bad', { id: 'bad', projectId: 'p1', name: 'x', made });

  expect((await storage.list('p1')).map((savePoint) => savePoint.id)).toEqual(['s1']);
});

test('a stored save file that is not bytes reads as missing', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1), SAVE_FILE);
  database.rows('saveFiles').set('s1', 'not bytes');

  expect(await storage.readSaveFile('s1')).toBeUndefined();
});

test('a write the browser aborts, like on a full disk, fails instead of waiting for ever', async () => {
  const { storage, database } = await openOnFake();
  database.isFull = true;

  await expect(storage.add(savePointNumber(1), SAVE_FILE)).rejects.toThrow('The disk is full');
});

test('a save point is kept after the browser closed the database by itself', async () => {
  const { storage, database } = await openOnFake();
  database.isClosed = true;

  expect(await storage.add(savePointNumber(1), SAVE_FILE)).toEqual([savePointNumber(1)]);
});
