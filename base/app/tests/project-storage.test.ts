// @vitest-environment happy-dom
import { expect, test, vi } from 'vitest';
import { makeEmptyProject, readSaveFile, writeSaveFile } from '@rbs/program';
import type { ChooseForSameProject } from '../src/storage/index';
import { hashBytes } from '../src/storage/asset-blobs';
import { makeMemoryDatabase } from './memory-database';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

const keepBoth: ChooseForSameProject = () => Promise.resolve('keepBoth');
const replace: ChooseForSameProject = () => Promise.resolve('replace');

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

test('a saved file opened again asks first, and keep both adds a second entry', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  program.apply(addSwim('b1'));
  const saved = await storage.saveToFile('Untitled');

  await storage.openFromFile(saved.bytes, keepBoth);

  expect(await storage.listProjects()).toHaveLength(2);
  expect(saved.fileName).toBe('Untitled.rbs');
  expect(program.read().id).not.toBe(firstId);
});

test('replace opens the file over the stored project with the same id', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const saved = await storage.saveToFile('Untitled');

  await storage.openFromFile(saved.bytes, replace);

  expect((await storage.listProjects()).map((project) => project.id)).toEqual([program.read().id]);
});

test('an example opens as a copy: a new project in My Projects, with a new id and its title', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  program.apply(addSwim('b1'));
  const example = makeEmptyProject({
    id: 'p_example',
    title: 'Swim',
    now: '2020-01-01T00:00:00Z',
    appVersion: '0.1.0',
  });

  await storage.openExample(JSON.stringify(example), () => Promise.resolve(undefined));

  const titles = (await storage.listProjects()).map((project) => project.title);
  expect(titles).toContain('Swim');
  expect(titles).toHaveLength(2);
  expect(program.read().id).not.toBe('p_example');
  expect(program.read().created).not.toBe('2020-01-01T00:00:00Z');
});

test('opening an example over a blank project leaves no empty project behind in My Projects', async () => {
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const blankId = program.read().id;
  const example = makeEmptyProject({
    id: 'p_example',
    title: 'Swim',
    now: '2020-01-01T00:00:00Z',
    appVersion: '0.1.0',
  });

  await storage.openExample(JSON.stringify(example), () => Promise.resolve(undefined));

  const projects = await storage.listProjects();
  expect(projects.map((project) => project.title)).toEqual(['Swim']);
  expect(projects.map((project) => project.id)).not.toContain(blankId);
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

  await storage.openFromFile(file, replace);
  const saved = await storage.saveToFile('Untitled');

  expect(JSON.parse(readSaveFile(saved.bytes).projectText)).toMatchObject({ app: '0.1.0' });
});

test('Save → reopen from a file keeps its sounds and pictures, byte for byte', async () => {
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

  await storage.openFromFile(file, replace);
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
  await second.storage.importBackup(backup, keepBoth);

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
