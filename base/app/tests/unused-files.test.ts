// @vitest-environment happy-dom
import { afterEach, expect, test, vi } from 'vitest';
import type { Project, ProjectAsset } from '@rbs/plugin-api';
import { makeEmptyProject } from '@rbs/program';
import { projectWrites } from '../src/storage/project-store';
import { deleteUnusedFiles, whenOnlyTab } from '../src/storage/unused-files';
import { makeMemoryDatabase } from './memory-database';
import type { MemoryDatabase } from './memory-database';

const KEPT = 'a'.repeat(64);
const UNUSED = 'b'.repeat(64);
const EMPTY_PROJECT = makeEmptyProject({ id: 'p_open', title: '', now: '', appVersion: '0.1.0' });

afterEach(() => {
  vi.unstubAllGlobals();
});

function assetWith(hash: string): ProjectAsset {
  return { id: 'a1', name: 'bell.wav', type: 'audio/wav', size: 4, hash, file: 'assets/a1.wav' };
}

function projectUsing(id: string, hash: string): Project {
  return {
    ...makeEmptyProject({ id, title: '', now: '', appVersion: '0.1.0' }),
    assets: [assetWith(hash)],
  };
}

// Two stored files: KEPT, which the test makes something use, and UNUSED, which nothing uses.
async function databaseWithTwoFiles(): Promise<MemoryDatabase> {
  const database = makeMemoryDatabase();
  await database.write([
    { store: 'blobs', key: KEPT, value: new Uint8Array([1]) },
    { store: 'blobs', key: UNUSED, value: new Uint8Array([2]) },
  ]);
  return database;
}

async function filesLeftAfterCleanUp(database: MemoryDatabase, open: Project = EMPTY_PROJECT) {
  await deleteUnusedFiles(database, () => open);
  return database.readKeys('blobs');
}

test('a file no stored project uses is deleted, and one a stored project uses is kept', async () => {
  const database = await databaseWithTwoFiles();
  await database.write(projectWrites(JSON.stringify(projectUsing('p_1', KEPT))));

  expect(await filesLeftAfterCleanUp(database)).toEqual([KEPT]);
});

test('a file only the open project uses, not saved yet, is kept', async () => {
  const database = await databaseWithTwoFiles();

  expect(await filesLeftAfterCleanUp(database, projectUsing('p_open', KEPT))).toEqual([KEPT]);
});

test('a file only a trash item uses is kept', async () => {
  const database = await databaseWithTwoFiles();
  const fragment = JSON.stringify(projectUsing('fragment', KEPT));
  await database.write([
    { store: 'viewState', key: 'p_1', value: { trash: [{ text: fragment }] } },
  ]);

  expect(await filesLeftAfterCleanUp(database)).toEqual([KEPT]);
});

test('a file only a backup from before an upgrade uses is kept', async () => {
  const database = await databaseWithTwoFiles();
  const backup = JSON.stringify(projectUsing('p_1', KEPT));
  await database.write([{ store: 'backups', key: 'p_1', value: backup }]);

  expect(await filesLeftAfterCleanUp(database)).toEqual([KEPT]);
});

test('a file only a My Block uses is kept', async () => {
  const database = await databaseWithTwoFiles();
  const myBlock = { name: 'Bell', text: JSON.stringify(projectUsing('fragment', KEPT)) };
  await database.write([{ store: 'settings', key: 'app.myBlocks', value: [myBlock] }]);

  expect(await filesLeftAfterCleanUp(database)).toEqual([KEPT]);
});

test('a file a deleted project used is deleted with nothing else using it', async () => {
  const database = await databaseWithTwoFiles();
  await database.write(projectWrites(JSON.stringify(projectUsing('p_1', KEPT))));
  await database.write([
    { store: 'projects', key: 'p_1', remove: true },
    { store: 'projectList', key: 'p_1', remove: true },
  ]);

  expect(await filesLeftAfterCleanUp(database)).toEqual([]);
});

// Just enough of the Web Locks API: a lock held shared by another tab, or by no one.
function stubLocks(isHeldByAnotherTab: boolean) {
  const request = vi.fn(
    (_name: string, options: LockOptions, callback: (lock: Lock | null) => unknown) => {
      if (options.mode === 'shared') return new Promise(() => undefined);
      return Promise.resolve(
        callback(isHeldByAnotherTab ? null : { name: 'lock', mode: 'exclusive' }),
      );
    },
  );
  vi.stubGlobal('navigator', { locks: { request } });
  return request;
}

test('files are cleaned up when no other tab of the app is open', async () => {
  stubLocks(false);
  const cleanUp = vi.fn(() => Promise.resolve());

  await whenOnlyTab('robotblocks:/', cleanUp);

  expect(cleanUp).toHaveBeenCalledOnce();
});

test('nothing is cleaned up while another tab of the app is open', async () => {
  stubLocks(true);
  const cleanUp = vi.fn(() => Promise.resolve());

  await whenOnlyTab('robotblocks:/', cleanUp);

  expect(cleanUp).not.toHaveBeenCalled();
});

test('each tab holds a shared lock afterwards, so later tabs know it is open', async () => {
  const request = stubLocks(false);

  await whenOnlyTab('robotblocks:/', () => Promise.resolve());

  expect(request).toHaveBeenLastCalledWith(
    'robotblocks:/',
    { mode: 'shared' },
    expect.any(Function),
  );
});

test('nothing is cleaned up where the browser has no Web Locks, like plain http', async () => {
  vi.stubGlobal('navigator', {});
  const cleanUp = vi.fn(() => Promise.resolve());

  await whenOnlyTab('robotblocks:/', cleanUp);

  expect(cleanUp).not.toHaveBeenCalled();
});
