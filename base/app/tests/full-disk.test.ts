// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { readSaveFile } from '@rbs/program';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

const DISK_FULL = new DOMException('The disk is full', 'QuotaExceededError');

async function startWithUnsavedChange() {
  const started = await startStorage();
  await started.storage.openLastProject();
  const otherId = started.program.read().id;
  await started.storage.renameProject(otherId, 'Waves');
  await started.storage.newProject();
  started.database.failWith = DISK_FULL;
  started.source.apply(addSwim('b1'));
  await messagesDelivered();
  return { ...started, otherId };
}

test('a change that could not be saved keeps its project open when another is opened', async () => {
  const { storage, program, otherId } = await startWithUnsavedChange();

  await expect(storage.openProject(otherId)).rejects.toBe(DISK_FULL);
  await expect(storage.newProject()).rejects.toBe(DISK_FULL);

  expect(program.read().blocks.b1).toBeDefined();
});

test('Export all includes a change that could not be saved', async () => {
  const { storage, program } = await startWithUnsavedChange();
  const { id } = program.read();

  const backup = await storage.exportAll();

  const second = await startStorage(makeMemoryDatabase());
  await second.storage.importBackup(backup, () => Promise.resolve('replace'));
  await second.storage.openProject(id);
  expect(second.program.read().blocks.b1).toBeDefined();
});

test('the open project can be saved to a file from My Projects while the disk is full', async () => {
  const { storage, program } = await startWithUnsavedChange();

  const file = await storage.storedProjectFile(program.read().id, 'Untitled');

  expect(readSaveFile(file.bytes).projectText).toContain('"b1"');
});
