import { expect, test } from 'vitest';
import { makeBaseStandIns } from '../src/index';
import { makePlugin, startWithBase } from './test-plugins';

test("a plugin gets the open project's save file from the base", async () => {
  const saved = new Uint8Array([1, 2, 3]);
  const base = { ...makeBaseStandIns(), saveFile: () => Promise.resolve(saved) };
  const kernel = await startWithBase([makePlugin('sea')], ['sea'], base);

  expect(await kernel.apiFor('sea').files.saveFile()).toBe(saved);
});
