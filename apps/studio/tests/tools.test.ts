import { makeToolStore } from '@rbs/app';
import type { Change } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { NO_TOOL_WINDOWS } from '../src/start-base';
import { makeTestPlugin, startTestBase } from './test-base';

test("a plugin's api.tools.open reaches the App's tool windows, and keeps reaching them after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const store = makeToolStore();
  const base = await startTestBase(['logic', 'sea'], [sea], {
    toolWindows: {
      openTool: store.open,
      showBlock: store.showBlock,
      showPalette: store.showPalette,
      openSettings: store.openSettings,
    },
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
    toolWindows: {
      openTool: store.open,
      showBlock: store.showBlock,
      showPalette: store.showPalette,
      openSettings: store.openSettings,
    },
  });

  base.kernel.apiFor('sea').tools.showBlock('b1');
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  rebuilt.kernel.apiFor('sea').tools.showBlock('b2');

  expect(shown).toEqual(['b1', 'b2']);
});

test("a plugin's api.tools.showPalette reaches the App, and keeps reaching it after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const store = makeToolStore();
  const shown: string[] = [];
  store.listenForShownPalettes((palette) => shown.push(palette));
  const base = await startTestBase(['logic', 'sea'], [sea], {
    toolWindows: {
      openTool: store.open,
      showBlock: store.showBlock,
      showPalette: store.showPalette,
      openSettings: store.openSettings,
    },
  });

  base.kernel.apiFor('sea').tools.showPalette('logic.flow');
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  rebuilt.kernel.apiFor('sea').tools.showPalette('logic.boxes');

  expect(shown).toEqual(['logic.flow', 'logic.boxes']);
});

test("a plugin's api.tools.openSettings reaches the App", async () => {
  const sea = makeTestPlugin('sea', [], {});
  let presses = 0;
  const base = await startTestBase(['logic', 'sea'], [sea], {
    toolWindows: {
      ...NO_TOOL_WINDOWS,
      openSettings: () => {
        presses += 1;
      },
    },
  });

  base.kernel.apiFor('sea').tools.openSettings();

  expect(presses).toBe(1);
});

test("a plugin's api.tools.play reaches the App's Play, and keeps reaching it after a rebuild", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);
  let presses = 0;
  base.setRunner({
    play: () => {
      presses += 1;
      return Promise.resolve(true);
    },
    playProgram: () => Promise.resolve(true),
    stop: () => undefined,
    step: () => Promise.resolve(),
    resume: () => undefined,
  });

  await base.kernel.apiFor('sea').tools.play();
  const rebuilt = await base.rebuild({ chosen: ['logic', 'sea'], presetSettings: {} });
  await rebuilt.kernel.apiFor('sea').tools.play();

  expect(presses).toBe(2);
});

test("a plugin's api.tools.playProject plays a throwaway copy, so the real project never changes", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);
  const played: string[] = [];
  base.setRunner({
    play: () => Promise.resolve(true),
    playProgram: (program, options) => {
      const block = { name: 'logic.print' };
      const stack = { top: 'x1', x: 0, y: 0 };
      const changes: Change[] = [
        { kind: 'addBlock', id: 'x1', block },
        { kind: 'addStack', index: 0, stack },
      ];
      program.apply({ label: 'Add', source: 'run', changes, focus: [] });
      played.push(
        program.read().title,
        ...Object.keys(program.read().blocks),
        ...(options?.pauseAt ?? []),
      );
      return Promise.resolve(true);
    },
    stop: () => undefined,
    step: () => Promise.resolve(),
    resume: () => undefined,
  });
  const own = { ...base.program.read(), title: 'Own' };

  await base.kernel.apiFor('sea').tools.playProject(own, { pauseAt: ['b1'] });

  expect(played).toEqual(['Own', 'x1', 'b1']);
  expect(base.program.read().blocks.x1).toBeUndefined();
});

test('on a page with no tool windows, api.tools.open says so instead of waiting for the base', async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);

  expect(() => {
    base.kernel.apiFor('sea').tools.open('net');
  }).toThrow('This page has no tool windows');
});

test("a plugin's api.tools.undo takes back the last edit step, and says when there is none", async () => {
  const sea = makeTestPlugin('sea', [], {});
  const base = await startTestBase(['logic', 'sea'], [sea]);
  const { program, tools } = base.kernel.apiFor('sea');
  const stack = { top: 'x1', x: 0, y: 0 };
  const changes: Change[] = [
    { kind: 'addBlock', id: 'x1', block: { name: 'logic.print' } },
    { kind: 'addStack', index: 0, stack },
  ];
  program.apply({ label: 'Add', source: 'tool', changes, focus: [] });

  expect(tools.undo()).toBe(true);
  expect(program.read().stacks).toEqual([]);
  expect(tools.undo()).toBe(false);
});
