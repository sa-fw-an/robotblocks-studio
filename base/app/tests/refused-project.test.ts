// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { ProjectFileError, writeSaveFile } from '@rbs/program';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim } from './test-base';

async function startWithBadLastProject(database = makeMemoryDatabase()) {
  const first = await startStorage(database);
  await first.storage.openLastProject();
  const goodId = first.program.read().id;
  await first.storage.renameProject(goodId, 'Waves');
  await first.storage.newProject();
  const badId = first.program.read().id;
  await first.storage.renameProject(badId, 'From tomorrow');
  const fromNewerApp = { ...first.program.read(), format: 999 };
  database.stores.get('projects')?.set(badId, JSON.stringify(fromNewerApp));
  return { database, goodId, badId };
}

test('a start whose last project can not be opened opens another, says why, and keeps the bad one', async () => {
  const { database, goodId, badId } = await startWithBadLastProject();
  const { storage, program } = await startStorage(database);

  const problem = await storage.openLastProject(badId);

  expect(problem).toBe('newerFormat');
  expect(program.read().id).toBe(goodId);
  expect((await storage.listProjects()).map((project) => project.id)).toContain(badId);
});

test('deleting the open project works when the only other one can not be opened', async () => {
  const { database, goodId, badId } = await startWithBadLastProject();
  const { storage } = await startStorage(database);
  await storage.openLastProject(goodId);

  await storage.deleteProject(goodId);

  const ids = (await storage.listProjects()).map((project) => project.id);
  expect(ids).toContain(badId);
  expect(ids).not.toContain(goodId);
});

async function openOverBlocks(projectText: string) {
  const { storage, program, kernel, database } = await startStorage();
  await storage.openLastProject();
  const { id } = program.read();
  database.stores.set('fileHandles', new Map([[id, 'its own file']]));
  program.apply(addSwim('b1'));
  const keep = vi.fn(() => Promise.resolve());
  kernel.apiFor('sea').files.beforeReplace(keep);
  const opening = storage.openFromFile(writeSaveFile({ projectText, assetFiles: new Map() }));
  const error: unknown = await opening.then(
    () => undefined,
    (caught: unknown) => caught,
  );
  return { error, keep, handle: database.stores.get('fileHandles')?.get(id) };
}

test('a file from a newer app changes nothing: the open project keeps its own file', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();

  const opened = await openOverBlocks(JSON.stringify({ ...program.read(), format: 999 }));

  expect(opened.error).toEqual(new ProjectFileError('newerFormat'));
  expect(opened.keep).not.toHaveBeenCalled();
  expect(opened.handle).toBe('its own file');
});

test('a file whose project is not JSON is refused with its own problem', async () => {
  const { error } = await openOverBlocks('{oops');

  expect(error).toBeInstanceOf(ProjectFileError);
});

test('a file opened over the project forgets the old device file, so Save never writes over it', async () => {
  const { program, storage } = await startStorage();
  await storage.openLastProject();

  const opened = await openOverBlocks(JSON.stringify(program.read()));

  expect(opened.error).toBeUndefined();
  expect(opened.handle).toBeUndefined();
});
