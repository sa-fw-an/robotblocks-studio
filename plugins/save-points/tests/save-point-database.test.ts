// @vitest-environment happy-dom
import type { Project } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import type { SavePoint } from '../save-point';
import { openSavePointStorage } from '../save-point-database';
import { makeFakeIndexedDb } from './fake-indexed-db';

afterEach(() => {
  vi.unstubAllGlobals();
});

const PROJECT: Project = {
  format: 1,
  id: 'p1',
  title: '',
  created: '',
  modified: '',
  app: '',
  plugins: [],
  settings: {},
  pluginData: {},
  assets: [],
  stacks: [],
  blocks: {},
};

const SAVE_POINT: SavePoint = {
  id: 's1',
  name: 'verse done',
  made: '2026-12-14T10:00:00.000Z',
  project: PROJECT,
  files: {},
};

function useFakeIndexedDb() {
  const fake = makeFakeIndexedDb();
  vi.stubGlobal('indexedDB', fake.indexedDB);
  return fake.database;
}

test('a written save point is read back', async () => {
  useFakeIndexedDb();
  const storage = await openSavePointStorage();

  await storage.change('p1', () => [SAVE_POINT]);

  expect(await storage.read('p1')).toEqual([SAVE_POINT]);
});

test('a write the browser aborts, like on a full disk, fails instead of waiting for ever', async () => {
  const database = useFakeIndexedDb();
  const storage = await openSavePointStorage();
  database.isFull = true;

  await expect(storage.change('p1', () => [SAVE_POINT])).rejects.toThrow('The disk is full');
});
