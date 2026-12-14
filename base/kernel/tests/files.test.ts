import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test("a plugin gets the open project's save file from the base", async () => {
  const saved = new Uint8Array([1, 2, 3]);
  const base = { ...makeBaseStandIns(), saveFile: () => Promise.resolve(saved) };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  expect(await kernel.apiFor('sea').files.saveFile()).toBe(saved);
});

test('a plugin reads a save file through the base', async () => {
  const read: Uint8Array[] = [];
  const readFile = (bytes: Uint8Array) => {
    read.push(bytes);
    return Promise.resolve({ problem: 'damaged' });
  };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], {
    ...makeBaseStandIns(),
    readFile,
  });
  const bytes = new Uint8Array([4, 5]);

  const result = await kernel.apiFor('sea').files.readFile(bytes);

  expect(result).toEqual({ problem: 'damaged' });
  expect(read).toEqual([bytes]);
});
