import { formatTrace, runHeadless } from '@rbs/engine';
import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import {
  makeTestPlugin,
  openProject,
  printedLines,
  readTestFile,
  runLive,
  startTestBase,
  startWithImpostor,
  startWithProject,
} from './test-base';

async function runProjectFile(fileName: string) {
  const base = await startWithProject(fileName);
  return runHeadless(base.runParts, { seed: 1 });
}

test('A saved project file runs in tests and in the bare page with the same printed output and order. Two counters match their trace', async () => {
  const result = await runProjectFile('two-counters.json');

  expect(formatTrace(result.messages)).toBe(readTestFile('two-counters.trace').trimEnd());
});

test('variables, repeat, if, actions and broadcasts run as the logic tour trace says', async () => {
  const result = await runProjectFile('logic-tour.json');

  expect(result.endReason).toBe('finished');
  expect(formatTrace(result.messages)).toBe(readTestFile('logic-tour.trace').trimEnd());
});

test('Same program + same seed = same trace, 100 runs in a row.', async () => {
  const base = await startWithProject('dice.json');
  const first = formatTrace((await runHeadless(base.runParts, { seed: 7 })).messages);

  for (let run = 0; run < 100; run++) {
    const again = await runHeadless(base.runParts, { seed: 7 });
    expect(formatTrace(again.messages)).toBe(first);
  }
});

test('A plugin that crashes at its start turns off, and the rest still loads.', async () => {
  const brokenPlugin = makeTestPlugin('broken', [], {
    start() {
      throw new Error('broken on purpose');
    },
  });
  const leaningPlugin = makeTestPlugin('leaning', ['broken'], {});
  const base = await startTestBase(['logic', 'broken', 'leaning'], [brokenPlugin, leaningPlugin]);
  base.program.open(readTestFile('projects/two-counters.json'));
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(base.kernel.turnedOff).toMatchObject([
    { plugin: 'broken', reason: 'crashed' },
    { plugin: 'leaning', reason: 'needOff', need: 'broken' },
  ]);
  expect(printedLines(result.messages)).toEqual(['1', '10', '20', '30', '2', '3']);
});

test('a block gets undefined, not an error, for a service whose optional need is off', async () => {
  const asker = definePlugin({
    blocks: [
      defineBlock({
        name: 'ask',
        palette: 'test',
        shape: 'command',
        run: (ctx) => {
          if (ctx.service<object | undefined>('ghost') !== undefined) ctx.fail('ghostIsOn');
        },
      }),
    ],
  });
  const entry = makeTestPlugin('asker', [], asker);
  const base = await startTestBase(
    ['logic', 'asker'],
    [{ ...entry, info: { ...entry.info, optionalNeeds: ['ghost'] } }],
  );
  openProject(base, readTestFile('projects/optional-need.json'));
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(result.errors).toEqual([]);
});

test("a block that sends another plugin's message goes red in a headless run too", async () => {
  const base = await startWithImpostor();
  const result = await runHeadless(base.runParts, { seed: 1 });

  expect(printedLines(result.messages)).toEqual([]);
  expect(result.errors).toMatchObject([{ data: { block: 'a1', code: 'pluginBug' } }]);
});

test('a plugin renders the open project headless and gets the same lines as a test run', async () => {
  const base = await startWithProject('two-counters.json');
  const api = base.kernel.apiFor('logic');

  const render = await api.engine.renderHeadless(base.program.read(), { seed: 1 });
  const testRun = await runHeadless(base.runParts, { seed: 1 });

  expect(printedLines(render.messages)).toEqual(printedLines(testRun.messages));
  expect(api.engine.isRendering()).toBe(false);
});

// A block that moves its own stack 10 to the right, with an edit step.
const mover = definePlugin({
  blocks: [
    defineBlock({
      name: 'move',
      palette: 'test',
      shape: 'command',
      run(ctx) {
        const before = ctx.program.read().stacks[0];
        if (before === undefined) return;
        const after = { x: before.x + 10, y: before.y };
        ctx.program.apply({
          label: 'move',
          source: 'run',
          changes: [{ kind: 'moveStack', top: before.top, before, after }],
          focus: [],
        });
      },
    }),
  ],
});

async function startWithMover() {
  const base = await startTestBase(['logic', 'editor'], [makeTestPlugin('editor', [], mover)]);
  openProject(base, readTestFile('projects/move-myself.json'));
  return base;
}

test('edit steps made during a render never reach the real project', async () => {
  const base = await startWithMover();
  const before = base.program.read();

  const render = await base.kernel.apiFor('editor').engine.renderHeadless(before);

  expect(render.endReason).toBe('finished');
  expect(base.program.read()).toBe(before);
});

test('the edits one live run makes undo in one step', async () => {
  const base = await startWithMover();

  await runLive(base);
  expect(base.program.read().stacks[0]).toMatchObject({ x: 40 });
  base.program.undo();

  expect(base.program.read().stacks[0]).toMatchObject({ x: 20 });
  expect(base.program.canUndo()).toBe(false);
});
