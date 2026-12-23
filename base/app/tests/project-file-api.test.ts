// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { PlainValue } from '@rbs/plugin-api';
import { readSaveFile, writeSaveFile } from '@rbs/program';
import { hashBytes } from '../src/storage/asset-blobs';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

test('saveFile gives the same bytes Save writes, with the plugins the project uses listed', async () => {
  const { storage, source } = await startStorage();
  await storage.openLastProject();
  source.apply(addSwim('b1'));
  await messagesDelivered();

  const bytes = await storage.saveFile();

  const saved = await storage.saveToFile('Untitled');
  expect(bytes).toEqual(saved.bytes);
  expect(JSON.parse(readSaveFile(bytes).projectText)).toMatchObject({
    plugins: [{ name: 'sea', version: 1 }],
  });
});

test('readFile gives back the checked project and keeps its files, but opens nothing', async () => {
  const bell = new Uint8Array([1, 2, 3, 4]);
  const { storage, program } = await startStorage();
  await storage.openLastProject();
  const openId = program.read().id;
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

  const result = await storage.readFile(file);

  expect(result).toMatchObject({ project: { id: 'p_bell', assets: [asset] } });
  expect(await storage.storedAssetHashes()).toEqual(new Set([hash]));
  expect(program.read().id).toBe(openId);
  expect(await storage.listProjects()).toHaveLength(1);
});

test('readFile gives back the problem for a file that is not a project', async () => {
  const { storage } = await startStorage();
  await storage.openLastProject();

  const result = await storage.readFile(new TextEncoder().encode('not a project'));

  expect(result).toEqual({ problem: 'damaged' });
});

test('deleting a stored project tells plugins its id with app.projectDeleted', async () => {
  const { storage, program, kernel } = await startStorage();
  await storage.openLastProject();
  const firstId = program.read().id;
  await storage.newProject();
  const heard: PlainValue[] = [];
  kernel.messages.on('app.projectDeleted', (message) => heard.push(message.data));

  await storage.deleteProject(firstId);
  await messagesDelivered();

  expect(heard).toEqual([{ id: firstId }]);
});

test('openAsNew opens the text as another project, and keeps the one open before', async () => {
  const { storage, source, program } = await startStorage();
  await storage.openLastProject();
  source.apply(addSwim('b1'));
  await messagesDelivered();
  const openId = program.read().id;

  await storage.openAsNew(JSON.stringify({ ...program.read(), title: 'Together' }));

  expect(program.read().title).toBe('Together');
  expect(program.read().id).not.toBe(openId);
  expect((await storage.listProjects()).map((project) => project.id)).toContain(openId);
});
