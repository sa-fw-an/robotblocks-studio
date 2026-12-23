// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';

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
