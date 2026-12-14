// @vitest-environment happy-dom
import type { Project, ProjectAsset } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { MAX_SAVE_POINTS } from '../save-point';
import type { SavePoint } from '../save-point';
import { openSavePointStorage } from '../save-point-database';
import { makeFakeIndexedDb } from './fake-indexed-db';

afterEach(() => {
  vi.unstubAllGlobals();
});

const PICTURE: ProjectAsset = {
  id: 'a1',
  name: 'cat.png',
  type: 'image/png',
  size: 3,
  hash: 'h1',
  file: 'assets/a1.png',
};
const PICTURE_BYTES = new Uint8Array([1, 2, 3]);

function projectWith(assets: ProjectAsset[]): Project {
  const project = { format: 1, id: 'p1', title: '', created: '', modified: '', app: '' };
  return { ...project, plugins: [], settings: {}, pluginData: {}, assets, stacks: [], blocks: {} };
}

// Save point number `index` is made `index` minutes after ten, so a later one is newer.
function savePointNumber(index: number, assets: ProjectAsset[] = []): SavePoint {
  const made = new Date(Date.UTC(2026, 11, 14, 10, index)).toISOString();
  return { id: `s${index}`, name: `number ${index}`, made, project: projectWith(assets) };
}

async function openOnFake() {
  const fake = makeFakeIndexedDb();
  vi.stubGlobal('indexedDB', fake.indexedDB);
  return { storage: await openSavePointStorage(), database: fake.database };
}

test('the list is newest first, and carries no file bytes', async () => {
  const { storage } = await openOnFake();
  await storage.add(savePointNumber(1, [PICTURE]), { h1: PICTURE_BYTES });
  await storage.add(savePointNumber(2), {});

  const listed = await storage.list('p1');

  expect(listed.map((savePoint) => savePoint.id)).toEqual(['s2', 's1']);
  expect(listed[1]).not.toHaveProperty('files');
  expect(await storage.readFiles(savePointNumber(1, [PICTURE]))).toEqual({ h1: PICTURE_BYTES });
});

test('save points with the same picture keep its bytes once', async () => {
  const { storage, database } = await openOnFake();

  await storage.add(savePointNumber(1, [PICTURE]), { h1: PICTURE_BYTES });
  await storage.add(savePointNumber(2, [PICTURE]), { h1: PICTURE_BYTES });

  expect(database.rows('files').size).toBe(1);
});

test('the bytes of a file go only when no save point uses it any more', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1, [PICTURE]), { h1: PICTURE_BYTES });
  await storage.add(savePointNumber(2, [PICTURE]), { h1: PICTURE_BYTES });

  await storage.remove('p1', 's1');
  expect(database.rows('files').size).toBe(1);
  await storage.remove('p1', 's2');
  expect(database.rows('files').size).toBe(0);
});

test('renaming changes only the name', async () => {
  const { storage } = await openOnFake();
  await storage.add(savePointNumber(1), {});

  const listed = await storage.rename('p1', 's1', 'chorus done');

  expect(listed).toEqual([{ ...savePointNumber(1), name: 'chorus done' }]);
});

test('past the limit, the oldest save point and its file go', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(0, [PICTURE]), { h1: PICTURE_BYTES });
  for (let index = 1; index < MAX_SAVE_POINTS; index++)
    await storage.add(savePointNumber(index), {});

  const listed = await storage.add(savePointNumber(MAX_SAVE_POINTS), {});

  expect(listed).toHaveLength(MAX_SAVE_POINTS);
  expect(listed.at(-1)?.id).toBe('s1');
  expect(database.rows('files').size).toBe(0);
});

test('a write the browser aborts, like on a full disk, fails instead of waiting for ever', async () => {
  const { storage, database } = await openOnFake();
  database.isFull = true;

  await expect(storage.add(savePointNumber(1), {})).rejects.toThrow('The disk is full');
});

test('a stored save point that is not whole is skipped, so the list never breaks on it', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1), {});
  const made = '2026-12-14T11:00:00.000Z';
  database.rows('savePoints').set('bad', { id: 'bad', name: 'x', made, project: { id: 'p1' } });

  const listed = await storage.list('p1');

  expect(listed.map((savePoint) => savePoint.id)).toEqual(['s1']);
});

test('stored file bytes that are not bytes are left out of a restore', async () => {
  const { storage, database } = await openOnFake();
  await storage.add(savePointNumber(1, [PICTURE]), { h1: PICTURE_BYTES });
  database.rows('files').set('h1', 'not bytes');

  expect(await storage.readFiles(savePointNumber(1, [PICTURE]))).toEqual({});
});
