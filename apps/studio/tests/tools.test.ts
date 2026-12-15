import { makeToolStore } from '@rbs/app';
import { expect, test } from 'vitest';
import { makeTestPlugin, startTestBase } from './test-base';

test("a plugin's api.tools.open reaches the App's tool windows, and keeps reaching them after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const store = makeToolStore();
  const base = await startTestBase(['logic', 'sea'], [sea], {
    toolWindows: { openTool: store.open, showBlock: store.showBlock },
  });

  base.kernel.apiFor('sea').tools.open('net', { openedFrom: 'b1' });
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  rebuilt.kernel.apiFor('sea').tools.open('chart');

  expect(store.read().map((open) => [open.tool, open.openedFrom])).toEqual([
    ['sea.net', 'b1'],
    ['sea.chart', undefined],
  ]);
});

test("a plugin's api.tools.showBlock reaches the App, and keeps reaching it after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const store = makeToolStore();
  const shown: string[] = [];
  store.listenForShownBlocks((block) => shown.push(block));
  const base = await startTestBase(['logic', 'sea'], [sea], {
    toolWindows: { openTool: store.open, showBlock: store.showBlock },
  });

  base.kernel.apiFor('sea').tools.showBlock('b1');
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  rebuilt.kernel.apiFor('sea').tools.showBlock('b2');

  expect(shown).toEqual(['b1', 'b2']);
});

test("a plugin's api.tools.play reaches the App's Play, and keeps reaching it after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);
  let presses = 0;
  base.setPlayer(() => {
    presses += 1;
    return Promise.resolve(true);
  });

  await base.kernel.apiFor('sea').tools.play();
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  await rebuilt.kernel.apiFor('sea').tools.play();

  expect(presses).toBe(2);
});

test('on a page with no tool windows, api.tools.open says so instead of waiting for the base', async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);

  expect(() => {
    base.kernel.apiFor('sea').tools.open('net');
  }).toThrow('This page has no tool windows');
});
