// @vitest-environment happy-dom
import { connectProgram } from '@rbs/app';
import { startProjectStorage } from '@rbs/app/storage';
import { afterEach, expect, test, vi } from 'vitest';
import { makeMemoryDatabase } from '../../../base/app/tests/memory-database';
import { addMine } from '../../../plugins/planet/planet-memory';
import { findPlanet } from '../../../plugins/planet/planet-state';
import { makeFakeDraftsDb } from '../../../plugins/planet/tests/fake-drafts-db';
import {
  storedMemory,
  storeMemory,
  SIGNED_IN,
  TRACKED,
} from '../../../plugins/planet/tests/show-planet';
import { stubLocks } from '../../../plugins/planet/tests/start-planet';
import { messagesDelivered, startTestBase } from './test-base';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

// The app's own storage, so opening keeps or changes the open project's id as it really does.
async function startWithTrackedProject() {
  vi.stubGlobal('indexedDB', makeFakeDraftsDb().indexedDB);
  stubLocks();
  const { kernel, program } = await startTestBase(['logic', 'planet']);
  const storage = startProjectStorage({
    database: makeMemoryDatabase(),
    program,
    source: connectProgram(program, kernel.messages),
    channelName: 'planet-replace',
    appVersion: '',
    onOpenElsewhere: () => undefined,
    onOpenOnlyHere: () => undefined,
    messages: kernel.messages,
    replaceKeepers: () => [],
  });
  await storage.openLastProject();
  const { id } = program.read();
  storeMemory({ account: SIGNED_IN, mine: [{ ...TRACKED, project: id }] });
  return { kernel, storage, program, id };
}

test('a file opened in place of a tracked project is not tracked, though the id stays', async () => {
  const { storage, program, id } = await startWithTrackedProject();
  const other = { ...program.read(), id: 'other', title: 'Coin flip' };

  await storage.openFromFile(new TextEncoder().encode(JSON.stringify(other)));

  expect(program.read()).toMatchObject({ id, title: 'Coin flip' });
  expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'my-tune', project: null }] });
});

test('restoring a save point from before a Replace ends the new link, since the old blocks are back', async () => {
  const { kernel, storage, program, id } = await startWithTrackedProject();
  const made = new Date().toISOString();
  const other = { ...program.read(), id: 'other', title: 'Rain song' };
  await storage.openFromFile(new TextEncoder().encode(JSON.stringify(other)));
  const remix = { ...TRACKED, repoName: 'fork-rain', project: id };
  findPlanet(kernel.apiFor('planet')).remember((memory) => addMine(memory, remix));

  kernel.messages.send('save-points.restored', { projectId: id, made });
  await messagesDelivered();

  expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'fork-rain', project: null }, {}] });
});

test('a new project has its own id, so the tracked one stays tracked', async () => {
  const { storage, program, id } = await startWithTrackedProject();
  await storage.renameProject(id, 'My tune');

  await storage.newProject();

  expect(program.read().id).not.toBe(id);
  expect(storedMemory()).toMatchObject({ mine: [{ repoName: 'my-tune', project: id }] });
});
