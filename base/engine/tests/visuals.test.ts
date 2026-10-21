import { expect, test } from 'vitest';
import { createEngine, createTestClock } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts } from './test-program';

const sayWaitSay = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'a2' },
    a2: { name: 'test.wait', slots: { seconds: 0.2 }, next: 'a3' },
    a3: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);

test('a highlight arrives only when the clock reaches the time its block ran', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  expect(engine.takeDueHighlights()).toEqual([]);

  clock.advance(0.1);

  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: 'a2' }]);
});

test('only the newest due highlight of each thread is given', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);

  clock.advance(0.1);
  const highlights = engine.takeDueHighlights();

  expect(highlights).toHaveLength(1);
  expect(highlights[0]?.block).toBe('a2');
});

test('a thread that ends books an empty highlight at its end time', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  clock.advance(0.2);
  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: 'a2' }]);

  clock.advance(0.1);

  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: undefined }]);
});

test('the clock output delay holds highlights back, so the picture waits for the sound', async () => {
  const clock = createTestClock();
  const engine = createEngine({
    ...makeRunParts(sayWaitSay),
    sendMessage: () => undefined,
    clock: { ...clock, outputDelay: () => 0.5 },
    timer: clock,
  });
  await engine.play(1);
  clock.advance(0);
  clock.advance(0.2);
  expect(engine.takeDueHighlights()).toEqual([]);

  clock.advance(0.45);

  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: 'a2' }]);
});

test('stop throws away every booked highlight', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);

  engine.stop();
  clock.advance(1);

  expect(engine.takeDueHighlights()).toEqual([]);
});
