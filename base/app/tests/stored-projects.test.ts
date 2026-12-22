// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { makeEmptyProject, readSaveFile } from '@rbs/program';
import { projectWrites } from '../src/storage/project-store';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';

function storedText(id: string, title: string): string {
  return JSON.stringify(makeEmptyProject({ id, title, now: '2026-01-01', appVersion: '0.1.0' }));
}

async function startWithStored(id: string, title: string) {
  const database = makeMemoryDatabase();
  await database.write(projectWrites(storedText(id, title)));
  return startStorage(database);
}

test('a stored project downloads as a save file named after it, without opening it', async () => {
  const { storage } = await startWithStored('p_kept', 'Harbour song');

  const file = await storage.storedProjectFile('p_kept', 'Untitled');

  expect(file.fileName).toBe('Harbour song.rbs');
  expect(readSaveFile(file.bytes).projectText).toBe(storedText('p_kept', 'Harbour song'));
});

test('duplicating a stored project keeps a copy with a new id and the given title', async () => {
  const { storage } = await startWithStored('p_kept', 'Harbour song');

  await storage.duplicateProject('p_kept', 'Harbour song copy');

  const titles = (await storage.listProjects()).map((project) => project.title);
  expect(titles.toSorted()).toEqual(['Harbour song', 'Harbour song copy']);
});

test('a stored project can be read without opening it', async () => {
  const { storage } = await startWithStored('p_kept', 'Harbour song');

  const project = await storage.readStoredProject('p_kept');

  expect(project?.title).toBe('Harbour song');
  expect(storage.currentProject().id).not.toBe('p_kept');
});

test('a stored project that is not a project file reads as nothing', async () => {
  const database = makeMemoryDatabase();
  await database.write(projectWrites(JSON.stringify({ id: 'p_bad', title: 'Bad' })));
  const { storage } = await startStorage(database);

  expect(await storage.readStoredProject('p_bad')).toBeUndefined();
});
