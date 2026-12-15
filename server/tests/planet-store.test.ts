import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import {
  addProject,
  isVisibleProject,
  keepReportSecret,
  openPlanetStore,
  setHidden,
} from '../routes/planet-store.ts';

const ENTRY = {
  title: 'Song',
  description: '',
  tags: [],
  file: new Uint8Array([0x50, 0x4b]),
  thumbnail: null,
};
const dataDirs: string[] = [];

afterEach(() => {
  for (const dataDir of dataDirs.splice(0)) rmSync(dataDir, { recursive: true, force: true });
});

function storeWithOneProject() {
  const dataDir = mkdtempSync(join(tmpdir(), 'planet-store-'));
  dataDirs.push(dataDir);
  const database = openPlanetStore(dataDir);
  addProject(database, { id: 'a1', entry: ENTRY, ownerKeyHash: 'h', remixedFrom: null, now: '' });
  return database;
}

test('a shared project is visible, and one that is not there is not', () => {
  const database = storeWithOneProject();

  expect(isVisibleProject(database, 'a1')).toBe(true);
  expect(isVisibleProject(database, 'nothing')).toBe(false);
});

test('a hidden project is not visible', () => {
  const database = storeWithOneProject();
  setHidden(database, 'a1', true);

  expect(isVisibleProject(database, 'a1')).toBe(false);
});

test('the report secret is kept the first time, and the same one comes back after', () => {
  const database = storeWithOneProject();

  expect(keepReportSecret(database, 'first')).toBe('first');
  expect(keepReportSecret(database, 'second')).toBe('first');
});
