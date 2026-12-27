import { defineBlock, definePlugin } from '@rbs/plugin-api';
import type { EditStep, ProgramApi, Project, RunInfo } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { Engine } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

const BEEP_STEP: EditStep = { label: 'beep', source: 'run', changes: [], focus: [] };

// A plugin that books a beep: it records it during a render, and plays it otherwise.
function makeBeeper(engineHolder: { engine?: Engine }, playedLive: number[]) {
  return definePlugin({
    blocks: [
      defineBlock({
        name: 'beep',
        palette: 'test',
        shape: 'command',
        run(ctx) {
          const engine = engineHolder.engine;
          if (engine?.isRendering() === true) {
            engine.record({ name: 'beeper.beep', runTime: ctx.now(), data: ctx.thread.id });
          } else {
            playedLive.push(ctx.now());
          }
          ctx.program.apply(BEEP_STEP);
        },
      }),
    ],
  });
}

const beepTwice = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'b1' } },
    b1: { name: 'beeper.beep', next: 'w1' },
    w1: { name: 'test.wait', slots: { seconds: 0.5 }, next: 'b2' },
    b2: { name: 'beeper.beep' },
  },
  ['s1'],
);

function makeThrowaway(project: Project): ProgramApi & { applied: EditStep[] } {
  const applied: EditStep[] = [];
  return {
    applied,
    read: () => project,
    apply: (step) => applied.push(step),
    findSlotValues: () => [],
  };
}

function setUp() {
  const holder: { engine?: Engine } = {};
  const playedLive: number[] = [];
  const beeper = { name: 'beeper', contents: makeBeeper(holder, playedLive) };
  const live = makeLiveEngine(makeRunParts(beepTwice, [beeper]));
  holder.engine = live.engine;
  return { engine: live.engine, playedLive };
}

test('a render gives back every booking, in order, and plays nothing', async () => {
  const { engine, playedLive } = setUp();

  const result = await engine.render(makeThrowaway(beepTwice));

  expect(result.bookings).toEqual([
    { name: 'beeper.beep', runTime: 0, data: 1 },
    { name: 'beeper.beep', runTime: 0.5, data: 1 },
  ]);
  expect(playedLive).toEqual([]);
  expect(result.endReason).toBe('finished');
  expect(result.endTime).toBe(0.5);
});

test('edit steps made during a render go to the throwaway copy', async () => {
  const { engine } = setUp();
  const throwaway = makeThrowaway(beepTwice);

  await engine.render(throwaway);

  expect(throwaway.applied).toHaveLength(2);
});

test('the engine is not rendering before or after a render', async () => {
  const { engine } = setUp();
  expect(engine.isRendering()).toBe(false);

  const rendering = engine.render(makeThrowaway(beepTwice));
  expect(engine.isRendering()).toBe(false);
  await rendering;

  expect(engine.isRendering()).toBe(false);
});

test('recording outside a render is a plugin bug', () => {
  const { engine } = setUp();

  expect(() => {
    engine.record({ name: 'beeper.beep', runTime: 0, data: 1 });
  }).toThrow('outside a render');
});

test("a render uses the project's fixed seed when none is asked for", async () => {
  const sayRandom = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' } },
      r1: { name: 'test.say', slots: { words: { block: 'r2' } } },
      r2: { name: 'test.random' },
    },
    ['s1'],
  );
  const seeded = { ...sayRandom, settings: { app: { seed: 7 } } };
  const { engine } = setUp();

  const fixed = await engine.render(makeThrowaway(seeded));
  const asked = await engine.render(makeThrowaway(sayRandom), { seed: 7 });
  const other = await engine.render(makeThrowaway(sayRandom), { seed: 8 });

  expect(saidWords(fixed.messages)).toEqual(saidWords(asked.messages));
  expect(saidWords(fixed.messages)).not.toEqual(saidWords(other.messages));
});

test('prepare is told the run is headless in a render, and live on Play', async () => {
  const told: RunInfo[] = [];
  const teller = {
    name: 'teller',
    contents: definePlugin({
      run: {
        prepare: (_api, run) => {
          told.push(run);
          return Promise.resolve();
        },
      },
    }),
  };
  const { engine } = makeLiveEngine(makeRunParts(beepTwice, [teller]));

  await engine.render(makeThrowaway(makeProject({}, [])));
  await engine.play(1);

  expect(told).toEqual([{ isHeadless: true }, { isHeadless: false }]);
});

test('a render times each run of the blocks it is asked to time', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'w1' } },
      w1: { name: 'test.wait', slots: { seconds: 0.5 }, next: 'r1' },
      r1: { name: 'test.repeat', slots: { times: 2 }, inside: { do: 'w2' }, next: 'f1' },
      w2: { name: 'test.wait', slots: { seconds: 1 } },
      f1: { name: 'test.forever', inside: { do: 'w3' } },
      w3: { name: 'test.wait', slots: { seconds: 1 } },
    },
    ['s1'],
  );
  const { engine } = setUp();

  const timed = await engine.render(makeThrowaway(project), {
    maxTime: 5,
    timeBlocks: ['r1', 'w2', 'f1'],
  });

  expect(timed.blockTimes).toEqual([
    { block: 'r1', thread: 1, start: 0.5, end: 2.5 },
    { block: 'w2', thread: 1, start: 0.5, end: 1.5 },
    { block: 'w2', thread: 1, start: 1.5, end: 2.5 },
    { block: 'f1', thread: 1, start: 2.5, end: undefined },
  ]);
});
