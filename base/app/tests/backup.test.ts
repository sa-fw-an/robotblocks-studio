// @vitest-environment happy-dom
import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { ProjectFileError } from '@rbs/program';
import type { ChooseForSameProject } from '../src/storage/index';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';
import { makeHugeLookingBackup } from './zip-sizes';

const keepBoth: ChooseForSameProject = () => Promise.resolve('keepBoth');
const replace: ChooseForSameProject = () => Promise.resolve('replace');

async function importProblem(backup: Uint8Array): Promise<string | undefined> {
  const { storage } = await startStorage();
  try {
    await storage.importBackup(backup, keepBoth);
  } catch (error) {
    if (error instanceof ProjectFileError) return error.problem;
    throw error;
  }
  return undefined;
}

test('a backup with more than 1000 entries is refused before unpacking', async () => {
  const entries: Record<string, Uint8Array> = {};
  for (let i = 0; i <= 1000; i++) entries[`projects/p${i}.rbs`] = strToU8('{}');

  expect(await importProblem(zipSync(entries))).toBe('tooManyFiles');
});

test('a backup that would unpack to more than 500 MB is refused before unpacking', async () => {
  expect(await importProblem(makeHugeLookingBackup())).toBe('backupTooBig');
});

test('Export all includes a change that was still waiting to be saved', async () => {
  const first = await startStorage();
  await first.storage.openLastProject();
  first.source.apply(addSwim('b1'));
  await messagesDelivered();

  const backup = await first.storage.exportAll();

  const second = await startStorage(makeMemoryDatabase());
  await second.storage.importBackup(backup, keepBoth);
  await second.storage.openLastProject();
  expect(second.program.read().blocks.b1).toBeDefined();
});

test('Import backup with replace over the open project opens the backup copy', async () => {
  const { storage, program, source, database } = await startStorage();
  await storage.openLastProject();
  const backup = await storage.exportAll();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  await storage.importBackup(backup, replace);
  await storage.flush();

  expect(program.read().blocks.b1).toBeUndefined();
  expect(database.stores.get('projects')?.get(program.read().id)).not.toContain('"b1"');
});

test('Import backup keeps the settings this browser has, and adds only the others', async () => {
  const { storage } = await startStorage();
  await storage.appStorage.writeUserSetting('app.myBlocks', ['mine']);
  await storage.appStorage.writeUserSetting('app.theme', null);
  const settings = { 'app.myBlocks': ['theirs'], 'app.theme': 'dark' };
  const backup = zipSync({ 'settings.json': strToU8(JSON.stringify(settings)) });

  const added = await storage.importBackup(backup, keepBoth);

  expect(added).toEqual({ 'app.theme': 'dark' });
  expect(await storage.appStorage.readUserSettings()).toEqual({
    'app.myBlocks': ['mine'],
    'app.theme': 'dark',
  });
});

test('a backup that is not a zip is damaged', async () => {
  expect(await importProblem(new Uint8Array([1, 2, 3]))).toBe('damaged');
});

test('a backup whose settings are not JSON is damaged', async () => {
  expect(await importProblem(zipSync({ 'settings.json': strToU8('{oops') }))).toBe('damaged');
});

test('a backup whose packed data is broken is damaged', async () => {
  const zip = zipSync({ 'settings.json': strToU8('{"app.theme": "dark"}'.repeat(50)) });
  const dataStart = 30 + 'settings.json'.length;
  zip.fill(0xff, dataStart, dataStart + 4);

  expect(await importProblem(zip)).toBe('damaged');
});

test('a backup with a project that has no id is damaged', async () => {
  expect(await importProblem(zipSync({ 'projects/p1.rbs': strToU8('{}') }))).toBe('damaged');
});
