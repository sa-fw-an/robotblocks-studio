// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { readSaveFile } from '@rbs/program';
import { startStorage } from './storage-base';
import { addSwim } from './test-base';

test('saveFile gives the same bytes Save writes, with the plugins the project uses listed', async () => {
  const { storage, source } = await startStorage();
  await storage.openLastProject();
  source.apply(addSwim('b1'));

  const bytes = await storage.saveFile();

  const saved = await storage.saveToFile('Untitled');
  expect(bytes).toEqual(saved.bytes);
  expect(JSON.parse(readSaveFile(bytes).projectText)).toMatchObject({
    plugins: [{ name: 'sea', version: 1 }],
  });
});
