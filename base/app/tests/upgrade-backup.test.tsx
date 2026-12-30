// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeEmptyProject, readSaveFile } from '@rbs/program';
import english from '../text/en.json' with { type: 'json' };
import { makeAnnouncer, makeFindText } from '../src/index';
import { MyProjects } from '../src/storage/index';
import { projectWrites } from '../src/storage/project-store';
import { makeMemoryDatabase } from './memory-database';
import { makeNotificationStore } from '../src/notifications/notification-store';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

afterEach(cleanup);

// The sea plugin is at version 1 in the tests, so a project saved with version 0 is upgraded on open.
function storedText(id: string, seaVersion: number): string {
  const project = makeEmptyProject({
    id,
    title: 'Old song',
    now: '2026-01-01',
    appVersion: '0.1.0',
  });
  project.plugins = [{ name: 'sea', version: seaVersion }];
  return JSON.stringify(project);
}

async function startWithStored(id: string, seaVersion: number) {
  const database = makeMemoryDatabase();
  await database.write(projectWrites(storedText(id, seaVersion)));
  return startStorage(database);
}

test('opening an upgraded project keeps the stored version as a backup', async () => {
  const { storage, database } = await startWithStored('p_old', 0);

  await storage.openProject('p_old');

  expect(await database.read('backups', 'p_old')).toBe(storedText('p_old', 0));
});

test('the backup stays the old version after the first save writes the upgraded one', async () => {
  const { storage, database, source } = await startWithStored('p_old', 0);
  await storage.openProject('p_old');

  source.apply(addSwim('b1'));
  await messagesDelivered();
  await storage.flush();

  expect(await database.read('projects', 'p_old')).toContain('"version": 1');
  expect(await database.read('backups', 'p_old')).toBe(storedText('p_old', 0));
});

test('listing which projects have a backup reads no backup', async () => {
  const { storage, database } = await startWithStored('p_old', 0);
  await storage.openProject('p_old');
  const readAll = vi.spyOn(database, 'readAll');

  expect(await storage.listUpgradeBackups()).toEqual(new Set(['p_old']));
  expect(readAll).not.toHaveBeenCalled();
});

test('opening a project that needed no upgrade keeps no backup', async () => {
  const { storage } = await startWithStored('p_now', 1);

  await storage.openProject('p_now');

  expect(await storage.listUpgradeBackups()).toEqual(new Set());
});

test('deleting a project forever deletes its backup', async () => {
  const { storage } = await startWithStored('p_old', 0);
  await storage.openProject('p_old');

  await storage.deleteProject('p_old');
  await storage.deleteProjectForever('p_old');

  expect(await storage.listUpgradeBackups()).toEqual(new Set());
});

test('the backup downloads as a save file holding the old version', async () => {
  const { storage } = await startWithStored('p_old', 0);
  await storage.openProject('p_old');

  const file = await storage.upgradeBackupFile('p_old', 'Untitled');

  expect(file.fileName).toBe('Old song.rbs');
  expect(readSaveFile(file.bytes).projectText).toBe(storedText('p_old', 0));
});

test('My Projects offers the old version only for a project that has a backup', async () => {
  const { storage } = await startWithStored('p_old', 0);
  await storage.openProject('p_old');
  await storage.newProject();

  render(
    <MyProjects
      storage={storage}
      findText={makeFindText({}, english)}
      announcer={makeAnnouncer()}
      onOpened={() => undefined}
      mergeSpot={() => ({ x: 0, y: 0 })}
      registry={{ fileOpeners: new Map() }}
      openReport={{ showPluginLines: () => undefined }}
      userSettings={{ change: () => Promise.resolve() }}
      notifications={makeNotificationStore(makeAnnouncer())}
    />,
  );

  fireEvent.click(await screen.findByRole('button', { name: /^More.*Old song/ }));
  expect(screen.getByRole('menuitem', { name: 'Download old version' })).toBeDefined();
  // The new project is the open one: with no older version there is nothing more to do with it.
  expect(screen.getAllByRole('button', { name: /^More/ })).toHaveLength(1);
});
