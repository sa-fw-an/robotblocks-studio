import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, expect, test } from 'vitest';
import { keepReportSecret, setHidden } from '../routes/planet-reports.ts';
import {
  addProject,
  findVisibleProject,
  isVisibleProject,
  openPlanetStore,
} from '../routes/planet-store.ts';
import { listVersions } from '../routes/planet-versions.ts';

const ENTRY = {
  title: 'Song',
  description: '',
  tags: [],
  file: new Uint8Array([0x50, 0x4b]),
  thumbnail: null,
};
const dataDirs: string[] = [];

// The projects table as servers before saved versions made it, with the save file in each row.
const OLDER_TABLE = `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, tags TEXT NOT NULL,
    file BLOB NOT NULL, thumbnail TEXT, owner_key_hash TEXT NOT NULL, remixed_from TEXT,
    hidden INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, updated TEXT NOT NULL
  );
`;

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

test('a project from an older server becomes version 1 of itself', () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'planet-store-'));
  dataDirs.push(dataDir);
  const older = new DatabaseSync(join(dataDir, 'planet.sqlite'));
  older.exec(OLDER_TABLE);
  older
    .prepare(
      `INSERT INTO projects (id, title, description, tags, file, owner_key_hash, created, updated)
       VALUES ('a1', 'Song', '', '[]', ?, 'h', 'then', 'then')`,
    )
    .run(ENTRY.file);
  older.close();

  const database = openPlanetStore(dataDir);

  expect(listVersions(database, 'a1')).toEqual([{ number: 1, message: '', created: 'then' }]);
  expect(findVisibleProject(database, 'a1')?.file).toEqual(ENTRY.file);
});
