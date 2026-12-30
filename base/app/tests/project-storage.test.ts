// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { makeEmptyProject, readSaveFile, writeSaveFile } from '@rbs/program';
import { hashBytes } from '../src/storage/asset-blobs';
import { withField } from '../src/storage/project-store';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

function makeExample(title: string): string {
  const now = '2020-01-01T00:00:00Z';
  return JSON.stringify(makeEmptyProject({ id: 'p_example', title, now, appVersion: '0.1.0' }));
}

const LATER = '2999-01-01T00:00:00Z';
const NO_ASSET_FILE = () => Promise.resolve(undefined);

test('the first start makes a new project and lists it in My Projects', async () => {
  const { storage, program } = await startStorage();

  await storage.openLastProject();

  const projects = await storage.listProjects();
  expect(projects.map((project) => project.id)).toEqual([program.read().id]);
  expect(program.read().id).toMatch(/^p_/);
});

test('a start after a reload opens the last changed project', async () => {
  const first = await startStorage();
  await first.storage.openLastProject();
  const firstId = first.program.read().id;
  await first.storage.newProject();
  await first.storage.openProject(firstId);
  first.source.apply(addSwim('b1'));
  await messagesDelivered();
  await first.storage.flush();

  const second = await startStorage(first.database);
  await second.storage.openLastProject();

  expect(second.program.read().id).toBe(firstId);
  expect(second.program.read().blocks.b1).toBeDefined();
});

test('a start after a reload opens the last opened project, even if it was not changed', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-10-01T09:00:00Z'));
  const first = await startStorage();
  await first.storage.openLastProject();
  const firstId = first.program.read().id;
  vi.setSystemTime(new Date('2026-10-01T10:00:00Z'));
  await first.storage.newProject();
  await first.storage.openProject(firstId);
  vi.useRealTimers();

  const second = await startStorage(first.database);
  await second.storage.openLastProject();

  expect(second.program.read().id).toBe(firstId);
});

test('opening a project keeps its place in My Projects', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  await storage.newProject();
  const before = await storage.listProjects();

  await storage.openProject(firstId);
  await messagesDelivered();
  await storage.flush();

  expect(await storage.listProjects()).toEqual(before);
});

test('opening the open project again keeps a change that was still waiting to be saved', async () => {
  const { storage, program, source } = await startStorage();
  await storage.openLastProject();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  await storage.openProject(program.read().id);

  expect(program.read().blocks.b1).toBeDefined();
});

test('renaming the open project changes its title in the project and in My Projects', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();

  await storage.renameProject(program.read().id, 'Two counters');

  expect(program.read().title).toBe('Two counters');
  expect((await storage.listProjects())[0]?.title).toBe('Two counters');
});

test('renaming the open project tells listeners, so the title bar shows the new title', async () => {
  const { storage, program, source } = await startStorage();
  await storage.openLastProject();
  const heard: string[] = [];
  source.subscribe((update) => heard.push(update.kind));

  await storage.renameProject(program.read().id, 'Two counters');
  await messagesDelivered();

  expect(heard).toEqual(['renamed']);
  expect(source.read().title).toBe('Two counters');
});

test('renaming a project that is not open changes only the stored copy', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  program.apply(addSwim('b1'));
  await storage.newProject();

  await storage.renameProject(firstId, 'Old one');

  const renamed = (await storage.listProjects()).find((project) => project.id === firstId);
  expect(renamed?.title).toBe('Old one');
  expect(program.read().title).toBe('');
});

test('deleting the open project opens another one', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  program.apply(addSwim('b1'));
  await storage.newProject();

  await storage.deleteProject(program.read().id);

  expect(program.read().id).toBe(firstId);
  expect((await storage.listProjects()).map((project) => project.id)).toEqual([firstId]);
});

test('deleting the only project, while it is blank, opens a new blank one', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;

  await storage.deleteProject(firstId);

  const projects = await storage.listProjects();
  expect(projects.map((project) => project.id)).toEqual([program.read().id]);
  expect(program.read().id).not.toBe(firstId);
});

test('New on a blank project adds no entry and keeps it open', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;

  await storage.newProject();

  expect(program.read().id).toBe(firstId);
  expect(await storage.listProjects()).toHaveLength(1);
});

test('New on a project with blocks makes a new one', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  program.apply(addSwim('b1'));

  await storage.newProject();

  expect(program.read().id).not.toBe(firstId);
  expect(await storage.listProjects()).toHaveLength(2);
});

test('New on a blank project that has a title makes a new one', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  await storage.renameProject(program.read().id, 'Waves');

  await storage.newProject();

  expect(await storage.listProjects()).toHaveLength(2);
});

test('a file opens into the open project, so My Projects keeps one card for it', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const openId = program.read().id;
  const projectText = JSON.stringify({ ...program.read(), id: 'p_friend', title: 'Rain' });
  const file = writeSaveFile({ projectText, assetFiles: new Map() });
  program.apply(addSwim('b1'));

  await storage.openFromFile(file);

  const projects = await storage.listProjects();
  expect(projects.map((project) => [project.id, project.title])).toEqual([[openId, 'Rain']]);
  expect(program.read().blocks.b1).toBeUndefined();
});

test('an example opens as a copy in the open project: its id and creation date stay, its title comes', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const { id, created } = program.read();
  program.apply(addSwim('b1'));

  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);

  const projects = await storage.listProjects();
  expect(projects.map((project) => [project.id, project.title])).toEqual([[id, 'Swim']]);
  expect(program.read().created).toBe(created);
});

test("the plugins' keepers run before Replace, while the old blocks are still open", async () => {
  const { storage, program, kernel } = await startStorage();
  await storage.openLastProject();
  program.apply(addSwim('b1'));
  const kept: unknown[] = [];
  kernel.apiFor('sea').files.beforeReplace(({ title }) => {
    kept.push([title, Object.keys(program.read().blocks)]);
    return Promise.resolve();
  });

  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);

  expect(kept).toEqual([['Swim', ['b1']]]);
});

test('Replace tells the plugins, with or without blocks to replace, and a file that can not open does not', async () => {
  const { storage, program, kernel } = await startStorage();
  await storage.openLastProject();
  const { id } = program.read();
  const replaced: unknown[] = [];
  kernel.messages.on('app.projectReplaced', (message) => replaced.push(message.data));

  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);
  program.apply(addSwim('b1'));
  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);
  await expect(storage.openFromFile(new Uint8Array([1, 2, 3]))).rejects.toThrow('damaged');
  await storage.openProject(id);

  expect(replaced).toEqual([{ id }, { id }]);
});

test('a project with no blocks has nothing to keep, so the keepers are not asked', async () => {
  const { storage, kernel } = await startStorage();
  await storage.openLastProject();
  const keep = vi.fn(() => Promise.resolve());
  kernel.apiFor('sea').files.beforeReplace(keep);

  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);

  expect(keep).not.toHaveBeenCalled();
});

test('opening an example over a blank project fills that project, so no empty one is left behind', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const blankId = program.read().id;

  await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);

  const projects = await storage.listProjects();
  expect(projects.map((project) => [project.id, project.title])).toEqual([[blankId, 'Swim']]);
});

test('opening a stored project over a blank one deletes the blank one and tells the plugins', async () => {
  const { storage, program, kernel } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  await storage.renameProject(firstId, 'Waves');
  await storage.newProject();
  const blankId = program.read().id;
  const deleted: unknown[] = [];
  kernel.messages.on('app.projectDeleted', (message) => deleted.push(message.data));

  await storage.openProject(firstId);
  await messagesDelivered();

  expect((await storage.listProjects()).map((project) => project.id)).toEqual([firstId]);
  expect(deleted).toEqual([{ id: blankId }]);
});

test('a file from an older app, opened and saved again, says this app saved it', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const projectText = JSON.stringify({ ...program.read(), id: 'p_old', app: '0.0.1' });
  const file = writeSaveFile({ projectText, assetFiles: new Map() });

  await storage.openFromFile(file);
  const saved = await storage.saveToFile('Untitled');

  expect(JSON.parse(readSaveFile(saved.bytes).projectText)).toMatchObject({ app: '0.1.0' });
});

test('a project opened again from its file keeps its sounds and pictures, byte for byte', async () => {
  const bell = new Uint8Array([1, 2, 3, 4]);
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const hash = await hashBytes(bell);
  const asset = {
    id: 'a1',
    name: 'bell.wav',
    type: 'audio/wav',
    size: 4,
    hash,
    file: 'assets/a1.wav',
  };
  const projectText = JSON.stringify({ ...program.read(), id: 'p_bell', assets: [asset] });
  const file = writeSaveFile({ projectText, assetFiles: new Map([['assets/a1.wav', bell]]) });

  await storage.openFromFile(file);
  const saved = await storage.saveToFile('Untitled');

  expect(readSaveFile(saved.bytes).assetFiles.get('assets/a1.wav')).toEqual(bell);
  expect(await storage.storedAssetHashes()).toEqual(new Set([hash]));
});

test("an example's pictures are kept in this browser with its copy", async () => {
  const cat = new Uint8Array([5, 6, 7, 8]);
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const hash = await hashBytes(cat);
  const asset = {
    id: 'a1',
    name: 'cat.png',
    type: 'image/png',
    size: 4,
    hash,
    file: 'assets/a1.png',
  };
  const exampleText = JSON.stringify({ ...program.read(), id: 'p_cat', assets: [asset] });

  await storage.openExample(exampleText, (path) =>
    Promise.resolve(path === 'assets/a1.png' ? cat : undefined),
  );

  expect(await storage.storedAssetHashes()).toEqual(new Set([hash]));
});

test("an example's pictures are stored before its project shows, so thumbnails find them", async () => {
  const cat = new Uint8Array([5, 6, 7, 8]);
  const { storage, program, source, database } = await startStorage();
  await storage.openLastProject();
  const hash = await hashBytes(cat);
  const asset = {
    id: 'a1',
    name: 'cat.png',
    type: 'image/png',
    size: 4,
    hash,
    file: 'assets/a1.png',
  };
  const exampleText = JSON.stringify({ ...program.read(), id: 'p_cat', assets: [asset] });
  const readsWhenShown: Promise<unknown>[] = [];
  source.subscribe(() => readsWhenShown.push(database.read('blobs', hash)));

  await storage.openExample(exampleText, () => Promise.resolve(cat));

  expect(await readsWhenShown[0]).toEqual(cat);
});

test('Export all and Import backup round-trip every project, preset and setting', async () => {
  const first = await startStorage();
  await first.storage.openLastProject();
  await first.storage.renameProject(first.program.read().id, 'Counting');
  await first.storage.appStorage.writeUserSetting('app.theme', 'dark');
  const backup = await first.storage.exportAll();

  const second = await startStorage(makeMemoryDatabase());
  await second.storage.importBackup(backup, () => Promise.resolve('replace'));

  expect(await second.storage.listProjects()).toEqual(await first.storage.listProjects());
  expect(await second.storage.appStorage.readUserSettings()).toEqual({ 'app.theme': 'dark' });
});

test('view state is kept per project, and broken stored values are left out', async () => {
  const { storage, database } = await startStorage();
  await storage.appStorage.writeViewState('p1', { zoom: 2 });
  await database.write([{ store: 'settings', key: 'app.broken', value: new Date() }]);

  expect(await storage.appStorage.readViewState('p1')).toEqual({ zoom: 2 });
  expect(await storage.appStorage.readViewState('p2')).toBeUndefined();
  expect(await storage.appStorage.readUserSettings()).toEqual({});
});

// The titles and blocks waiting in Recently deleted.
async function listWaiting(storage: Awaited<ReturnType<typeof startStorage>>['storage']) {
  const deleted = await storage.listDeletedProjects();
  const projects = deleted.map(({ project }) => storage.readStoredProject(project.id));
  return (await Promise.all(projects)).map((project) => [
    project?.title,
    Object.keys(project?.blocks ?? {}),
  ]);
}

test.each([
  ['no plugin keeps a copy', undefined, [['Waves', ['b1']]]],
  ['a plugin kept a copy', () => Promise.resolve(), []],
  ['the plugin could not keep one', () => Promise.reject(new Error('full')), [['Waves', ['b1']]]],
])(
  'Replace, when %s, puts the old project in Recently deleted or not',
  async (_when, keep, waiting) => {
    const { storage, program, kernel } = await startStorage();
    await storage.openLastProject();
    await storage.renameProject(program.read().id, 'Waves');
    program.apply(addSwim('b1'));
    if (keep !== undefined) kernel.apiFor('sea').files.beforeReplace(keep);

    await storage.openExample(makeExample('Swim'), NO_ASSET_FILE);

    expect(await listWaiting(storage)).toEqual(waiting);
    expect(await storage.listProjects()).toHaveLength(1);
  },
);

// A page with a change that goes away before its save finishes, and what its database holds.
async function leaveBeforeSaving(channelName: string) {
  const page = await startStorage(undefined, undefined, channelName);
  await page.storage.openLastProject();
  await messagesDelivered();
  const stores = structuredClone(page.database.stores);
  page.database.write = () => new Promise(() => undefined);
  page.source.apply(addSwim('b1'));
  await messagesDelivered();
  window.dispatchEvent(new Event('pagehide'));
  const database = makeMemoryDatabase();
  for (const [name, rows] of stores) database.stores.set(name, rows);
  return database;
}

test('a change made just before the page goes away is there at the next start', async () => {
  const database = await leaveBeforeSaving('leaving');

  const next = await startStorage(database, undefined, 'leaving');
  await next.storage.openLastProject();

  expect(next.program.read().blocks.b1).toBeDefined();
  expect(Object.keys(localStorage).filter((name) => name.startsWith('leaving'))).toEqual([]);
});

test('work saved after that by another tab is not replaced by the older change', async () => {
  const database = await leaveBeforeSaving('two-leaving');
  const [[id, text] = ['', '']] = await database.readAll('projects');
  const newer = withField(withField(String(text), 'title', 'Newer'), 'modified', LATER);
  await database.write([{ store: 'projects', key: id, value: newer }]);

  const next = await startStorage(database, undefined, 'two-leaving');
  await next.storage.openLastProject();

  expect(next.program.read().title).toBe('Newer');
});
