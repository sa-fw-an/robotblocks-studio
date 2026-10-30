import { expect, test } from 'vitest';
import { LOOK_AHEAD_SECONDS } from '../src/index';
import type { RunMessage } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

function saidWithTimes(messages: readonly RunMessage[]): [unknown, number | undefined][] {
  return messages
    .filter((message) => message.name === 'test.said')
    .map((message) => [message.data, message.runTime]);
}

const sayWaitSay = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 0.2 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);

const keyProject = makeProject(
  {
    k1: { name: 'test.key', inside: { do: 'k2' } },
    k2: { name: 'test.say', slots: { words: 'pressed' } },
  },
  ['k1'],
);

test('an outside trigger starts its stack at the horizon', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(keyProject));
  await engine.play(1);
  clock.advance(1);
  engine.trigger('test.keyPressed', null);

  expect(messages.at(-1)).toMatchObject({ name: 'run.threadStarted', runTime: 1 });
});

test('an outside trigger at an earlier time starts at the current run time', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(keyProject));
  await engine.play(1);
  clock.advance(1);
  engine.trigger('test.keyPressed', null, { at: 0.2 });

  expect(messages.at(-1)?.runTime).toBeCloseTo(1 - LOOK_AHEAD_SECONDS);
});

test('an outside trigger with a home runs its stack as that home', async () => {
  const project = makeProject(
    {
      k1: { name: 'test.key', inside: { do: 'k2' } },
      k2: { name: 'test.sayHome' },
    },
    ['k1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  engine.trigger('test.keyPressed', null, { home: 'turtle1' });
  clock.advance(1);

  expect(saidWords(messages)).toEqual(['turtle1']);
});

test('triggers do nothing before Play', () => {
  const { engine, messages } = makeLiveEngine(makeRunParts(keyProject));
  engine.trigger('test.keyPressed', null);

  expect(messages).toEqual([]);
});

test('an outside trigger stack keeps the run listening after every thread has ended', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(keyProject));
  await engine.play(1);
  clock.advance(5);

  expect(engine.status()).toBe('running');
});

test('a stack clicked during a run joins it at the horizon', async () => {
  const project = makeProject(
    { ...keyProject.blocks, c1: { name: 'test.say', slots: { words: 'clicked' } } },
    ['k1', 'c1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  clock.advance(2);
  await engine.clickStack('c1', 1);
  clock.advance(0);

  expect(saidWithTimes(messages)).toEqual([['clicked', 2]]);
});

test('a stack clicked with no run going starts a run with just that stack', async () => {
  const project = makeProject(
    { ...sayWaitSay.blocks, c1: { name: 'test.say', slots: { words: 'clicked' } } },
    ['s1', 'c1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.clickStack('c1', 1);
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['clicked']);
});

test('a stack clicked while paused starts where the run was paused, not later', async () => {
  const project = makeProject(
    { ...keyProject.blocks, c1: { name: 'test.say', slots: { words: 'clicked' } } },
    ['k1', 'c1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  clock.advance(2);
  engine.pause();
  clock.advance(5);
  await engine.clickStack('c1', 1);
  engine.resume();
  clock.advance(0);

  expect(saidWithTimes(messages)).toEqual([['clicked', 2]]);
});

test('an outside trigger while paused starts where the run was paused', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(keyProject));
  await engine.play(1);
  clock.advance(1);
  engine.pause();
  clock.advance(5);
  engine.trigger('test.keyPressed', null, { at: 0.2 });

  expect(messages.at(-1)?.runTime).toBeCloseTo(1 - LOOK_AHEAD_SECONDS);
});

test('clicking a tool stack runs nothing', async () => {
  const project = makeProject({ t1: { name: 'test.tool' } }, ['t1']);
  const { engine } = makeLiveEngine(makeRunParts(project));
  await engine.clickStack('t1', 1);

  expect(engine.status()).toBe('stopped');
});

test('a stack clicked while Play is getting ready starts the only run', async () => {
  let finishPreparing = (): void => undefined;
  const preparing = new Promise<void>((resolve) => {
    finishPreparing = resolve;
  });
  const project = makeProject(
    { ...sayWaitSay.blocks, c1: { name: 'test.say', slots: { words: 'clicked' } } },
    ['s1', 'c1'],
  );
  const parts = makeRunParts(project, [
    { name: 'slow', contents: { run: { prepare: () => preparing } } },
  ]);
  const { engine, clock, messages } = makeLiveEngine(parts);
  const playing = engine.play(1);
  const clicking = engine.clickStack('c1', 1);
  finishPreparing();
  await Promise.all([playing, clicking]);
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['clicked']);
  expect(messages.filter((message) => message.name === 'run.started')).toHaveLength(1);
});
