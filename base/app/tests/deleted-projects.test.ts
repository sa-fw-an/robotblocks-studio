// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { deleteUnusedFiles } from '../src/storage/unused-files';
import { makeAssetStore } from '../src/storage/index';
import { messagesDelivered, addSwim } from './test-base';
import { startStorage } from './storage-base';

const DAY = 24 * 60 * 60 * 1000;

// A project with a block and a picture, then deleted. Another one is open in its place.
async function startWithDeleted() {
  const started = await startStorage();
  const { storage, program, database, kernel } = started;
  await storage.openLastProject();
  const { id } = program.read();
  const file = { name: 'sun.png', type: 'image/png', bytes: new Uint8Array([1, 2, 3]) };
  const asset = await makeAssetStore(database).store(file);
  program.apply(addSwim('b1'));
  program.apply({
    label: 'sea.steps.addPicture',
    source: 'user',
    changes: [{ kind: 'addAsset', asset }],
    focus: [],
  });
  await storage.flush();
  await storage.appStorage.writeViewState(id, { zoom: 2 });
  const gone: unknown[] = [];
  kernel.messages.on('app.projectDeleted', ({ data }) => gone.push(data));
  await storage.deleteProject(id);
  await messagesDelivered();
  return { ...started, id, asset, gone };
}

test('a deleted project leaves My Projects, and the plugins keep its data while it can come back', async () => {
  const { storage, id, gone } = await startWithDeleted();

  expect((await storage.listProjects()).map((project) => project.id)).not.toContain(id);
  expect((await storage.listDeletedProjects()).map(({ project }) => project.id)).toEqual([id]);
  expect(gone).toEqual([]);
});

test('a restored project has its blocks, its view and its files, even after a clean-up', async () => {
  const { storage, program, database, id, asset } = await startWithDeleted();
  await deleteUnusedFiles(database, () => program.read());

  await storage.restoreProject(id);
  await storage.openProject(id);

  expect(Object.keys(program.read().blocks)).toEqual(['b1']);
  expect(await storage.appStorage.readViewState(id)).toEqual({ zoom: 2 });
  expect(await makeAssetStore(database).read(asset)).toEqual(new Uint8Array([1, 2, 3]));
  expect(await storage.listDeletedProjects()).toEqual([]);
});

test('Delete forever takes the project and its view, and tells the plugins', async () => {
  const { storage, id, gone } = await startWithDeleted();

  await storage.deleteProjectForever(id);
  await messagesDelivered();

  expect(await storage.readStoredProject(id)).toBeUndefined();
  expect(await storage.appStorage.readViewState(id)).toBeUndefined();
  expect(gone).toEqual([{ id }]);
});

test('the clean-up at start deletes a project for good after 30 days, not before', async () => {
  const { storage, id, gone } = await startWithDeleted();
  const deletedAt = Date.now();
  const clock = vi.spyOn(Date, 'now');
  // With no Web Locks only the projects are cleaned up, not the files.
  vi.stubGlobal('navigator', {});

  clock.mockReturnValue(deletedAt + 29 * DAY);
  await storage.cleanUp();
  expect(await storage.listDeletedProjects()).toHaveLength(1);

  clock.mockReturnValue(deletedAt + 31 * DAY);
  await storage.cleanUp();
  clock.mockRestore();
  vi.unstubAllGlobals();
  await messagesDelivered();

  expect(await storage.listDeletedProjects()).toEqual([]);
  expect(gone).toEqual([{ id }]);
});

test('a deleted project that is stored again, as from a backup, is no longer deleted', async () => {
  const { storage, id } = await startWithDeleted();
  await storage.restoreProject(id);
  const backup = await storage.exportAll();
  await storage.deleteProject(id);

  await storage.importBackup(backup, () => Promise.resolve('replace'));

  expect((await storage.listProjects()).map((project) => project.id)).toContain(id);
  expect(await storage.listDeletedProjects()).toEqual([]);
});
