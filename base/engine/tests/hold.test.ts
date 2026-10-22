import { expect, test } from 'vitest';
import { createEngine, createTestClock, LOOK_AHEAD_SECONDS } from '../src/index';
import type { RunMessage } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, saidWords } from './test-program';

const sayWaitSay = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 0.2 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);

const twoSayers = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'first' } },
    s2: { name: 'test.start', inside: { do: 'b1' } },
    b1: { name: 'test.say', slots: { words: 'second' } },
  },
  ['s1', 's2'],
);

function makeLoading() {
  let finish = (): void => undefined;
  const ready = new Promise<void>((resolve) => {
    finish = resolve;
  });
  return { ready, finish };
}

test('"the whole run pauses (the offset stops moving) while it loads, then carries on"', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  const loading = makeLoading();
  const held = engine.holdRunUntil(loading.ready);

  clock.advance(0.5);
  expect(saidWords(messages)).toEqual(['a']);

  loading.finish();
  await held;
  clock.advance(0.1);
  expect(saidWords(messages)).toEqual(['a']);
  clock.advance(0.15);
  expect(saidWords(messages)).toEqual(['a', 'b']);
});

test('after a hold, run times stay the same and clock times move later by the hold', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  const loading = makeLoading();
  const held = engine.holdRunUntil(loading.ready);
  clock.advance(0.5);
  loading.finish();
  await held;

  clock.advance(0.25);
  expect(engine.time.toClockTime(0)).toBeCloseTo(0.5 + LOOK_AHEAD_SECONDS);
  const said = messages.filter((message) => message.name === 'test.said');
  expect(said.map((message) => message.runTime)).toEqual([0, 0.2]);
});

test('a hold asked for inside a block stops every other thread in the same tick', async () => {
  const clock = createTestClock();
  const messages: RunMessage[] = [];
  const loading = makeLoading();
  const engine = createEngine({
    ...makeRunParts(twoSayers),
    sendMessage: (message) => {
      messages.push(message);
      if (message.data === 'first') void engine.holdRunUntil(loading.ready);
    },
    clock,
    timer: clock,
  });
  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['first']);

  loading.finish();
  await Promise.resolve();
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['first', 'second']);
});

test('pausing during a hold freezes run time once, not twice', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  const loading = makeLoading();
  const held = engine.holdRunUntil(loading.ready);
  clock.advance(0.2);
  engine.pause();
  clock.advance(0.2);
  loading.finish();
  await held;
  clock.advance(0.2);
  engine.resume();

  expect(engine.time.toClockTime(0)).toBeCloseTo(0.6 + LOOK_AHEAD_SECONDS);
});

test('Stop ends a hold, so the next run is not held', async () => {
  const { engine, clock, messages } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  void engine.holdRunUntil(makeLoading().ready);
  engine.stop();

  await engine.play(1);
  clock.advance(0);
  expect(saidWords(messages)).toEqual(['a']);
});

test('a hold while stopped only waits for what it is given', async () => {
  const { engine } = makeLiveEngine(makeRunParts(sayWaitSay));
  const loading = makeLoading();
  const held = engine.holdRunUntil(loading.ready);
  loading.finish();

  await expect(held).resolves.toBeUndefined();
  expect(engine.status()).toBe('stopped');
});
