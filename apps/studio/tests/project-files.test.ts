import { expect, test } from 'vitest';
import { makeTestPlugin, startTestBase } from './test-base';

test("a plugin's api.files.saveFile reaches the App's storage, and keeps reaching it after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);
  const saved = new Uint8Array([1, 2, 3]);
  base.setStorage({ saveFile: () => Promise.resolve(saved) });

  const before = await base.kernel.apiFor('sea').files.saveFile();
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  const after = await rebuilt.kernel.apiFor('sea').files.saveFile();

  expect([before, after]).toEqual([saved, saved]);
});
