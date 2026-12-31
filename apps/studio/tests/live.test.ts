import { createTestClock, runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import {
  hearMessages,
  makeTestPlugin,
  openProject,
  readTestFile,
  messagesDelivered,
  printedLines,
  runLive,
  startTestBase,
  startWithImpostor,
  startWithProject,
} from './test-base';

const TICK_SECONDS = 0.025;

test('a live run prints the same lines, in the same order, as a headless run', async () => {
  const base = await startWithProject('two-counters.json');
  const heard = hearMessages(base, 'logic.printed');
  const headless = await runHeadless(base.runParts, { seed: 1 });

  await runLive(base);

  expect(printedLines(heard)).toEqual(printedLines(headless.messages));
});

test('a plugin reads the run state and the running threads through its api', async () => {
  const base = await startWithProject('two-counters.json');
  const engine = base.kernel.apiFor('logic').engine;
  expect(engine.status()).toBe('stopped');

  await base.engine.play(1);
  base.clock.advance(TICK_SECONDS);

  expect(engine.status()).toBe('running');
  expect(engine.listThreads().map((thread) => thread.name)).toEqual(['slow']);
});

test("a block's message reaches listeners with its run time", async () => {
  const base = await startWithProject('two-counters.json');
  const heard = hearMessages(base, 'logic.printed');

  await runLive(base);

  expect(heard.map((message) => message.runTime)).toEqual([0, 0, 0, 0, 0.5, 1]);
});

test('a live run still sends each loop pass to a listener, as a headless run records them', async () => {
  const base = await startWithProject('logic-tour.json');
  const heard = hearMessages(base, 'logic.passStarted');
  const headless = await runHeadless(base.runParts, { seed: 1 });

  await runLive(base);

  const recorded = headless.messages.filter((message) => message.name === 'logic.passStarted');
  expect(recorded.length).toBeGreaterThan(0);
  expect(heard.map((message) => message.data)).toEqual(recorded.map((message) => message.data));
});

test('logic: every variable goes back to its starting value on Play', async () => {
  const base = await startWithProject('score.json');
  const heard = hearMessages(base, 'logic.printed');

  await runLive(base);
  await runLive(base);

  expect(printedLines(heard)).toEqual(['1', '1']);
});

test("a block that sends another plugin's message goes red and nobody hears it", async () => {
  const base = await startWithImpostor();
  const heard = hearMessages(base, 'logic.printed');
  const failures = hearMessages(base, 'run.blockFailed');

  await runLive(base);

  expect(heard).toEqual([]);
  expect(failures).toMatchObject([{ data: { block: 'a1', code: 'pluginBug' } }]);
});

test('moving away the block a thread is running ends that thread', async () => {
  const base = await startWithProject('two-counters.json');
  const heard = hearMessages(base, 'logic.printed');
  await base.engine.play(1);
  base.clock.advance(TICK_SECONDS);
  base.program.apply({
    label: 'move',
    source: 'user',
    changes: [
      { kind: 'setLink', parent: 's1', place: { kind: 'mouth', mouth: 'do' }, before: 'a1' },
      { kind: 'addStack', index: 2, stack: { top: 'a1', x: 20, y: 300 } },
    ],
    focus: ['a1'],
  });
  await messagesDelivered();
  base.clock.advance(2);
  await messagesDelivered();

  expect(printedLines(heard)).toEqual(['1', '10', '20', '30']);
});

test('a listener that edits on every program.changed is stopped by the message limit', async () => {
  const base = await startWithProject('score.json');
  const editScore = (before: number) => {
    base.program.apply({
      label: 'edit',
      source: 'tool',
      changes: [{ kind: 'setSlot', id: 'a1', slot: 'by', before, after: before + 1 }],
      focus: [],
    });
  };
  base.kernel.messages.on('program.changed', () => {
    editScore(Number(base.program.read().blocks.a1?.slots?.by));
  });

  editScore(1);
  await messagesDelivered();

  expect(base.errors.map((error) => error.message)).toContain(
    'Over 1000 messages in a row: dropped',
  );
});

test.each(['finished', 'stopped'])(
  'what a run changes is an undo step of its own after a run that %s',
  async (end) => {
    const base = await startWithProject('score.json');
    const changeScore = (before: number) => {
      base.program.apply({
        label: 'edit',
        source: 'run',
        changes: [{ kind: 'setSlot', id: 'a1', slot: 'by', before, after: before + 1 }],
        focus: [],
      });
    };
    changeScore(1);
    if (end === 'finished') await runLive(base);
    else {
      await base.engine.play(1);
      base.engine.stop();
      await messagesDelivered();
    }
    changeScore(2);

    base.program.undo();

    expect(base.program.read().blocks.a1?.slots?.by).toBe(2);
  },
);

test('a clock a plugin hands over in start is used from the next run on, until the plugin is off', async () => {
  const audioClock = createTestClock();
  audioClock.advance(100);
  const clockPlugin = makeTestPlugin('clocks', [], {
    start(api) {
      api.time.provideClock(audioClock);
    },
  });
  const base = await startTestBase(['clocks'], [clockPlugin]);

  await base.engine.play(1);

  expect(base.engine.time.now()).toBe(100);
  const without = await base.rebuild({ chosen: [], presetSettings: {} });
  await without.engine.play(1);
  expect(without.engine.time.now()).toBe(0);
});

test("a plugin's api can hold the whole run while something loads", async () => {
  const holdForever: (() => void)[] = [];
  const holder = makeTestPlugin('holder', [], {
    start(api) {
      holdForever.push(() => void api.engine.holdRunUntil(new Promise(() => undefined)));
    },
  });
  const base = await startTestBase(['logic', 'holder'], [holder]);
  openProject(base, readTestFile('projects/two-counters.json'));
  const heard = hearMessages(base, 'logic.printed');

  await base.engine.play(1);
  for (const hold of holdForever) hold();
  base.clock.advance(1);
  await messagesDelivered();

  expect(heard).toEqual([]);
});

test('runLive gives up loudly when the run never stops', async () => {
  const base = await startWithProject('forever.json');

  await expect(runLive(base)).rejects.toThrow('still running');
});
