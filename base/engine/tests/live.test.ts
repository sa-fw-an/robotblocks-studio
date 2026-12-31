import type { Clock } from '@rbs/plugin-api';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { LOOK_AHEAD_SECONDS, runHeadless } from '../src/index';
import {
  makeLiveEngine,
  makeProject,
  makeRunParts,
  saidWithTimes,
  saidWords,
  sayWaitSay,
} from './test-program';

// A tick stops early after 8 ms of page time, so a busy computer could split one tick in two.
beforeEach(() => {
  vi.spyOn(performance, 'now').mockReturnValue(0);
});

afterEach(() => {
  vi.restoreAllMocks();
});

const twoStacks = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a1' }, next: 'a2' },
    a2: { name: 'test.say', slots: { words: 'a2' }, next: 'a3' },
    a3: { name: 'test.wait', slots: { seconds: 0.5 }, next: 'a4' },
    a4: { name: 'test.say', slots: { words: 'a4' } },
    s2: { name: 'test.start', inside: { do: 'b1' } },
    b1: { name: 'test.say', slots: { words: 'b1' }, next: 'b2' },
    b2: { name: 'test.wait', slots: { seconds: 0.25 }, next: 'b3' },
    b3: { name: 'test.say', slots: { words: 'b3' } },
  },
  ['s1', 's2'],
);

test('nothing runs until the timer ticks: the engine has no timer of its own', async () => {
  const { engine, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);

  expect(engine.status()).toBe('running');
  expect(saidWords(messages)).toEqual([]);
});

test('each tick runs the threads due before the horizon: clock now plus the look-ahead', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['a']);

  clock.advance(0.15);
  expect(saidWords(messages)).toEqual(['a']);

  clock.advance(0.05);
  expect(saidWords(messages)).toEqual(['a', 'b']);
});

test('run time 0 is booked at clock now plus the look-ahead', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  clock.advance(3);
  await engine.play(1);

  expect(engine.time.toClockTime(0)).toBeCloseTo(3 + LOOK_AHEAD_SECONDS);
  expect(engine.time.now()).toBe(3);
});

test('forever with nothing inside does not freeze the page', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'f1' } },
      f1: { name: 'test.forever' },
      s2: { name: 'test.start', inside: { do: 'b1' } },
      b1: { name: 'test.repeat', slots: { times: 3 }, inside: { do: 'b2' } },
      b2: { name: 'test.say', slots: { words: 'still here' }, next: 'b3' },
      b3: { name: 'test.wait', slots: { seconds: 0.05 } },
    },
    ['s1', 's2'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  for (let i = 0; i < 8; i++) clock.advance(0.025);

  expect(saidWords(messages)).toEqual(['still here', 'still here', 'still here']);
});

test('Stop ends all threads at once and runs the stopped hooks', async () => {
  const hooks: string[] = [];
  const parts = makeRunParts(twoStacks, [
    {
      name: 'watcher',
      contents: {
        run: {
          stopped: () => hooks.push('stopped'),
        },
      },
    },
  ]);
  const { engine, clock, messages } = makeLiveEngine(parts);
  await engine.play(1);
  clock.advance(0);
  engine.stop();
  clock.advance(1);

  const ended = messages.filter((message) => message.name === 'run.threadEnded');
  expect(ended.map((message) => message.thread)).toEqual([1, 2]);
  expect(hooks).toEqual(['stopped']);
  expect(engine.status()).toBe('stopped');
  expect(messages.at(-1)?.name).toBe('run.stopped');
  expect(saidWords(messages)).toEqual(['a1', 'a2', 'b1']);
});

test('the tick budget stops a busy tick early, and the next tick carries on', async () => {
  let pageTime = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (pageTime += 10));
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(twoStacks));
  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['a1', 'a2']);

  clock.advance(0);
  expect(saidWords(messages)).toEqual(['a1', 'a2', 'b1']);
});

test('Play while running restarts the run from the start', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  await engine.play(1);
  clock.advance(0);

  expect(saidWords(messages)).toEqual(['a', 'a']);
  expect(messages.filter((message) => message.name === 'run.stopped')).toHaveLength(1);
});

test('Stop while plugins are getting ready means no threads start', async () => {
  let finishPreparing = (): void => undefined;
  const preparing = new Promise<void>((resolve) => {
    finishPreparing = resolve;
  });
  const parts = makeRunParts(sayWaitSay, [
    { name: 'slow', contents: { run: { prepare: () => preparing } } },
  ]);
  const { engine, clock, messages } = makeLiveEngine(parts);
  const playing = engine.play(1);
  engine.stop();
  finishPreparing();
  await playing;
  clock.advance(1);

  expect(engine.status()).toBe('stopped');
  expect(messages).toEqual([]);
});

test('Stop while plugins are getting ready runs the stopped hooks, so they let go of what they opened', () => {
  const hooks: string[] = [];
  const parts = makeRunParts(sayWaitSay, [
    {
      name: 'slow',
      contents: {
        run: {
          prepare: () => new Promise<void>(() => undefined),
          stopped: () => hooks.push('stopped'),
        },
      },
    },
  ]);
  const { engine } = makeLiveEngine(parts);
  void engine.play(1);
  engine.stop();
  engine.stop();

  expect(hooks).toEqual(['stopped']);
});

test('Pause runs no new blocks; Resume moves the offset by the time spent paused', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  engine.pause();
  clock.advance(1);
  expect(saidWords(messages)).toEqual(['a']);

  engine.resume();
  expect(engine.time.toClockTime(0)).toBeCloseTo(1 + LOOK_AHEAD_SECONDS);
  clock.advance(0.125);
  expect(saidWords(messages)).toEqual(['a']);
  clock.advance(0.125);
  expect(saidWords(messages)).toEqual(['a', 'b']);
});

test('Step runs one block at a time, in the same order as a normal run', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(twoStacks));
  await engine.play(1);
  engine.pause();
  await engine.step(1);
  expect(saidWords(messages)).toEqual(['a1']);
  await engine.step(1);
  expect(saidWords(messages)).toEqual(['a1', 'a2']);
  await engine.step(1);
  clock.advance(1);
  expect(saidWords(messages)).toEqual(['a1', 'a2']);
});

test('Step while stopped starts a run, does its first block and waits there', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(twoStacks));
  await engine.step(1);
  clock.advance(1);
  expect(engine.status()).toBe('paused');
  expect(saidWords(messages)).toEqual(['a1']);
});

test('a Step that was cancelled while it got ready leaves the next Play alone', async () => {
  let finishPreparing = () => {};
  const preparing = new Promise<void>((resolve) => (finishPreparing = resolve));
  const loading = { name: 'slow', contents: { run: { prepare: () => preparing } } };
  const { engine, messages } = makeLiveEngine(makeRunParts(twoStacks, [loading]));
  const stepping = engine.step(1);
  engine.stop();
  const playing = engine.play(1);
  finishPreparing();
  await Promise.all([stepping, playing]);

  expect(engine.status()).toBe('running');
  expect(saidWords(messages)).toEqual([]);
});

test('Step ends when a thread comes back without running a block, so an empty loop cannot freeze it', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'r1' } },
      r1: { name: 'test.repeat', slots: { times: 30_000 }, next: 'a1' },
      a1: { name: 'test.say', slots: { words: 'after' } },
    },
    ['s1'],
  );
  const { engine, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  engine.pause();
  await engine.step(1);
  await engine.step(1);

  expect(saidWords(messages)).toEqual([]);
});

test('Step and Slow runs give the same messages, with the same run times, as a normal run', async () => {
  const headless = await runHeadless(makeRunParts(twoStacks), { seed: 1 });
  const stepped = makeLiveEngine(makeRunParts(twoStacks));
  await stepped.engine.play(1);
  stepped.engine.pause();
  for (let i = 0; i < 20; i++) await stepped.engine.step(1);
  const slow = makeLiveEngine(makeRunParts(twoStacks));
  slow.engine.setSlow(0.5);
  await slow.engine.play(1);
  for (let i = 0; i < 40; i++) slow.clock.advance(0.25);

  expect(saidWithTimes(stepped.messages)).toEqual(saidWithTimes(headless.messages));
  expect(saidWithTimes(slow.messages)).toEqual(saidWithTimes(headless.messages));
});

test('Slow runs one block each time the slow pause has passed', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(twoStacks));
  engine.setSlow(0.5);
  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['a1']);
  clock.advance(0.25);
  expect(saidWords(messages)).toEqual(['a1']);
  clock.advance(0.25);
  expect(saidWords(messages)).toEqual(['a1', 'a2']);
});

test('a breakpoint block pauses the whole program; Resume carries on', async () => {
  const project = makeProject(
    {
      s1: { name: 'test.start', inside: { do: 'a1' } },
      a1: { name: 'test.say', slots: { words: 'before' }, next: 'a2' },
      a2: { name: 'test.breakpoint', next: 'a3' },
      a3: { name: 'test.say', slots: { words: 'after' } },
    },
    ['s1'],
  );
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(project));
  await engine.play(1);
  clock.advance(0);
  expect(engine.status()).toBe('paused');
  expect(saidWords(messages)).toEqual(['before']);

  engine.resume();
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['before', 'after']);
});

test('a run finishes once its threads end and the last booked moment has been heard', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  clock.advance(0.2);
  expect(engine.status()).toBe('running');

  clock.advance(0.1);
  expect(engine.status()).toBe('stopped');
  expect(messages.at(-1)).toMatchObject({ name: 'run.finished', runTime: 0.2 });
});

test('a ready clock handed over by a plugin becomes the master clock from the next run', async () => {
  const audioClock: Clock = {
    now: () => 100,
    ready: () => Promise.resolve(true),
    outputDelay: () => 0,
  };
  const { engine } = makeLiveEngine(makeRunParts(sayWaitSay));
  engine.time.provideClock(audioClock);
  expect(engine.time.now()).toBe(0);

  await engine.play(1);
  expect(engine.time.now()).toBe(100);
  expect(engine.time.toClockTime(0)).toBeCloseTo(100 + LOOK_AHEAD_SECONDS);
});

test('a clock that is not ready is not used for the run', async () => {
  const blockedClock: Clock = {
    now: () => 100,
    ready: () => Promise.resolve(false),
    outputDelay: () => 0,
  };
  const { engine } = makeLiveEngine(makeRunParts(sayWaitSay));
  engine.time.provideClock(blockedClock);
  await engine.play(1);

  expect(engine.time.now()).toBe(0);
});

test('when the engine falls behind, the whole run slides later together', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  clock.advance(1);

  const behind = messages.find((message) => message.name === 'time.behind');
  expect(behind).toMatchObject({ sender: 'time', data: { seconds: 0.7 } });
  expect(engine.time.toClockTime(0)).toBeCloseTo(LOOK_AHEAD_SECONDS + 0.7);
  expect(saidWithTimes(messages)).toEqual([
    ['a', 0],
    ['b', 0.2],
  ]);
});
