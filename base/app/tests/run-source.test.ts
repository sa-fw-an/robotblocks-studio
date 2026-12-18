import { defineBlock } from '@rbs/plugin-api';
import type { ProgramApi, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { connectRun } from '../src/window/run-source';
import { makeFakeEngine, makeFakeMessages, makeStartProject } from './window-fakes';

const START = defineBlock({ name: 'start', palette: 'waves', shape: 'start', trigger: 'play' });

function setUp(project: Project = makeStartProject()) {
  const messages = makeFakeMessages();
  const { engine, calls, finish } = makeFakeEngine(messages);
  const run = connectRun({
    engine,
    messages,
    readProject: () => project,
    findBlock: (fullName) => (fullName === 'sea.start' ? START : undefined),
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
  const { run } = setUp();
  let heard = 0;
  run.subscribe(() => heard++);

  await run.play();

  expect(heard).toBeGreaterThan(0);
});

test('Step while stopped picks a seed; Step while paused keeps the run going', async () => {
  const { run, calls } = setUp(makeStartProject({ app: { seed: 7 } }));

  await run.step();
  await run.step();

  expect(calls).toEqual([
    ['step', 7],
    ['step', 7],
  ]);
});

test('a tapped stack starts a run with a seed, and joins a running one with the same seed', async () => {
  const { run, calls } = setUp(makeStartProject({ app: { seed: 7 } }));

  await run.runStack('top');
  await run.runStack('top');

  expect(calls).toEqual([
    ['clickStack', 'top', 7],
    ['clickStack', 'top', 7],
  ]);
  expect(run.read().seed).toBe(7);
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
