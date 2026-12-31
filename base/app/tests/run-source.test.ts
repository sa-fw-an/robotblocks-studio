import { defineBlock } from '@rbs/plugin-api';
import type { ProgramApi, Project } from '@rbs/plugin-api';
import { expect, onTestFinished, test, vi } from 'vitest';
import { connectRun } from '../src/window/run-source';
import { makeFakeEngine, makeFakeMessages, makeStartProject } from './window-fakes';

const START = defineBlock({ name: 'start', palette: 'waves', shape: 'start', trigger: 'play' });
const DEPTH = defineBlock({
  name: 'depth',
  palette: 'waves',
  shape: 'value',
  gives: 'number',
  run: () => 3,
});
const IS_WET = defineBlock({ name: 'is-wet', palette: 'waves', shape: 'yes-no', run: () => true });
const BLOCKS = new Map([
  ['sea.start', START],
  ['sea.depth', DEPTH],
  ['sea.is-wet', IS_WET],
]);

function setUp(project: Project = makeStartProject()) {
  const messages = makeFakeMessages();
  const { engine, calls, finish } = makeFakeEngine(messages);
  const run = connectRun({
    engine,
    messages,
    readProject: () => project,
    findBlock: (fullName) => BLOCKS.get(fullName),
  });
  return { run, engine, calls, finish, messages };
}

test('Play hands the Engine a new seed and shows it', async () => {
  const { run, calls } = setUp();

  await run.play();

  const seed = run.read().seed;
  expect(typeof seed).toBe('number');
  expect(calls).toEqual([['play', seed]]);
});

test('who listens for Play hears it before a run so short that it is over at once', async () => {
  const { run, messages, finish } = setUp();
  const heard: string[] = [];
  run.listenForPlay(() => heard.push('play'));
  messages.on('run.started', () => {
    finish();
    heard.push('finished');
  });

  await run.play();
  await run.runStack('b1');

  expect(heard).toEqual(['play', 'finished', 'finished']);
});

test('a fixed app.seed in the project makes every Play use it', async () => {
  const { run, calls } = setUp(makeStartProject({ app: { seed: 42 } }));

  await run.play();
  await run.play();

  expect(calls).toEqual([
    ['play', 42],
    ['play', 42],
  ]);
});

test('Play with no Start stack plays nothing and says so', async () => {
  const { run, calls } = setUp({ ...makeStartProject(), stacks: [] });

  expect(await run.play()).toBe(false);
  expect(calls).toEqual([]);
});

function programOf(project: Project): ProgramApi {
  return { read: () => project, apply: () => undefined, findSlotValues: () => [] };
}

test("a tool's own program plays in place of the project, pausing where it asks", async () => {
  const { run, calls } = setUp({ ...makeStartProject(), stacks: [] });
  const own = { ...makeStartProject(), title: 'Own' };

  expect(await run.playProgram(programOf(own), { pauseAt: ['b1'] })).toBe(true);
  expect(calls).toEqual([['play', 'Own', 'b1']]);
});

test("a tool's own program with no Start stack plays nothing", async () => {
  const { run, calls } = setUp();

  expect(await run.playProgram(programOf({ ...makeStartProject(), stacks: [] }))).toBe(false);
  expect(calls).toEqual([]);
});

test('the status follows the Engine run messages', async () => {
  const { run, engine } = setUp();

  await run.play();
  expect(run.read().status).toBe('running');
  engine.pause();
  expect(run.read().status).toBe('paused');
  engine.stop();
  expect(run.read().status).toBe('stopped');
});

test('opening another project stops the run, as Stop does', async () => {
  const { run, calls, messages } = setUp();
  await run.play();

  messages.send('program.opened');

  expect(calls.at(-1)).toEqual(['stop']);
  expect(run.read().status).toBe('stopped');
});

test('a run that finishes by itself shows as stopped', async () => {
  const { run, finish } = setUp();

  await run.play();
  finish();

  expect(run.read().status).toBe('stopped');
});

test('listeners hear every change of the run', async () => {
  const { run, engine } = setUp();
  const heard: string[] = [];
  run.subscribe(() => heard.push(run.read().status));

  await run.play();
  engine.stop();

  expect(heard.slice(-2)).toEqual(['running', 'stopped']);
});

test('Stop with nothing to stop tells no one, so the window never draws in the middle of a plugin rebuild', () => {
  const { engine } = makeFakeEngine(makeFakeMessages());
  const run = connectRun({
    engine: { ...engine, stop: () => undefined },
    messages: makeFakeMessages(),
    readProject: makeStartProject,
    findBlock: () => undefined,
  });
  const hear = vi.fn();
  run.subscribe(hear);

  run.stop();

  expect(hear).not.toHaveBeenCalled();
});

test('Step while stopped picks a seed; Step while paused keeps the run going', async () => {
  const { run, calls } = setUp();

  await run.step();
  const seed = run.read().seed;
  await run.step();

  expect(seed).toBeTypeOf('number');
  expect(calls).toEqual([
    ['step', seed],
    ['step', seed],
  ]);
});

test('a tapped stack starts a run with a seed, and joins a running one with the same seed', async () => {
  const { run, calls } = setUp();

  await run.runStack('top');
  const seed = run.read().seed;
  await run.runStack('top');

  expect(seed).toBeTypeOf('number');
  expect(calls).toEqual([
    ['clickStack', 'top', seed],
    ['clickStack', 'top', seed],
  ]);
  expect(run.read().seed).toBe(seed);
});

test('while an export works, Play, Step and a tapped stack start no run', async () => {
  const { run, calls } = setUp();
  let finishExport = (): void => undefined;
  const exporting = run.whileExporting(
    () =>
      new Promise<void>((resolve) => {
        finishExport = resolve;
      }),
  );

  await run.play();
  await run.step();
  await run.runStack('b1');
  finishExport();
  await exporting;
  await run.play();

  expect(calls.map(([name]) => name)).toEqual(['stop', 'play']);
});

test.each(['sea.depth', 'sea.is-wet'])(
  'a tap on %s, a value that stands alone, runs nothing',
  async (name) => {
    const { run, calls } = setUp({ ...makeStartProject(), blocks: { b1: { name } } });

    await run.runStack('b1');

    expect(calls).toEqual([]);
    expect(run.read().status).toBe('stopped');
  },
);

test('a block that takes long to find is shown as being found, and a quick one is not', async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { run, engine } = setUp();
  const signs: (boolean | undefined)[] = [];
  let finishFinding = (): void => undefined;
  run.subscribe(() => signs.push(run.read().isFinding));
  await run.playFrom('b1', false);
  expect(signs).not.toContain(true);

  engine.playFrom = () =>
    new Promise((resolve) => {
      finishFinding = () => {
        resolve('notReached');
      };
    });
  const answer = run.playFrom('b1', false);
  vi.advanceTimersByTime(400);
  expect(run.read().isFinding).toBe(true);
  finishFinding();

  expect(await answer).toBe('notReached');
  expect(run.read().isFinding).toBe(false);
});

test('a start that a newer one cancelled leaves the newer one shown as starting', async () => {
  const { run, engine } = setUp();
  const finishes: (() => void)[] = [];
  engine.playFrom = () =>
    new Promise((resolve) => {
      finishes.push(() => {
        resolve('cancelled');
      });
    });
  const older = run.playFrom('b1', false);
  const newer = run.playFrom('b1', false);

  finishes[0]?.();
  await older;
  expect(run.read().isStarting).toBe(true);

  finishes[1]?.();
  await newer;
  expect(run.read().isStarting).toBe(false);
});

test('nothing plays from a block while an export works', async () => {
  const { run, calls } = setUp();

  await run.whileExporting(async () => {
    expect(await run.playFrom('b1', false)).toBe('cancelled');
  });

  expect(calls).toEqual([['stop']]);
});
