import { expect, test } from 'vitest';
import { createEngine, createTestClock } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, sayWaitSay } from './test-program';

// Its one thread ends at once, so the run never slides later while a test moves the clock.
const emptyStart = makeProject({ s1: { name: 'test.start' } }, ['s1']);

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

test('a booked drawing is shown only when the clock reaches its run time', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.play(1);
  clock.advance(0);
  engine.time.bookVisual(0.5, () => shown.push('line'));

  clock.advance(0.5);
  engine.showDueDrawings();
  expect(shown).toEqual([]);

  clock.advance(0.1);
  engine.showDueDrawings();
  expect(shown).toEqual(['line']);
});

test('every due drawing is shown, oldest first, so no line is lost', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.play(1);
  clock.advance(0);
  engine.time.bookVisual(0.2, () => shown.push('second'));
  engine.time.bookVisual(0.1, () => shown.push('first'));
  engine.time.bookVisual(0.2, () => shown.push('third'));

  clock.advance(1);
  engine.showDueDrawings();

  expect(shown).toEqual(['first', 'second', 'third']);
});

test('stop shows every booked drawing at once, so the picture matches where things already are', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.play(1);
  clock.advance(0);
  engine.time.bookVisual(0.5, () => shown.push('line'));

  engine.stop();

  expect(shown).toEqual(['line']);
});

test('after stop, a drawing is never shown twice', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.play(1);
  clock.advance(0);
  engine.time.bookVisual(0.5, () => shown.push('line'));

  engine.stop();
  clock.advance(1);
  engine.showDueDrawings();

  expect(shown).toEqual(['line']);
});

test('a drawing booked while plugins reset for Play is shown, not thrown away', async () => {
  const shown: string[] = [];
  const bookOnReset = { book: (): void => undefined };
  const resetPlugin = {
    name: 'painter',
    contents: {
      run: {
        reset: () => {
          bookOnReset.book();
        },
      },
    },
  };
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart, [resetPlugin]));
  bookOnReset.book = () => {
    engine.time.bookVisual(0, () => shown.push('home'));
  };

  await engine.play(1);
  clock.advance(0.2);
  engine.showDueDrawings();

  expect(shown).toEqual(['home']);
});

test('after Step, the stepped block highlight and its drawing are due right away', async () => {
  const { engine } = makeLiveEngine(makeRunParts(sayWaitSay));
  const shown: string[] = [];
  await engine.play(1);
  engine.pause();
  engine.time.bookVisual(0, () => shown.push('line'));

  await engine.step(1);
  engine.showDueDrawings();

  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: 'a1' }]);
  expect(shown).toEqual(['line']);
});

test('pressing Step while stopped shows what was booked for run time 0', async () => {
  const { engine } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.step(1);
  engine.time.bookVisual(0, () => shown.push('home'));

  engine.showDueDrawings();

  expect(shown).toEqual(['home']);
});

test('a paused run shows nothing booked after the moment it was paused', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  const shown: string[] = [];
  await engine.play(1);
  engine.pause();
  engine.time.bookVisual(0, () => shown.push('line'));

  clock.advance(1);
  engine.showDueDrawings();

  expect(shown).toEqual([]);
});

test('the run finishes only once its last drawing is due, and that drawing is already shown', async () => {
  const clock = createTestClock();
  const messages: string[] = [];
  const shown: string[] = [];
  const engine = createEngine({
    ...makeRunParts(sayWaitSay),
    sendMessage: (message) => messages.push(message.name),
    clock: { ...clock, outputDelay: () => 0.5 },
    timer: clock,
  });
  await engine.play(1);
  clock.advance(0);
  engine.time.bookVisual(0.2, () => shown.push('line'));

  clock.advance(0.4);
  expect(engine.status()).toBe('running');
  clock.advance(0.5);

  expect(engine.status()).toBe('stopped');
  expect(shown).toEqual(['line']);
  expect(messages.at(-1)).toBe('run.finished');
});

test('the App hears about each booked drawing, and no more frames are needed once it has shown', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(emptyStart));
  await engine.play(1);
  clock.advance(1);
  engine.takeDueHighlights();
  engine.showDueDrawings();
  expect(engine.hasVisualsComing()).toBe(false);
  let wakes = 0;
  const stopListening = engine.onVisualsComing(() => (wakes += 1));

  engine.time.bookVisual(0, () => undefined);

  expect(wakes).toBe(1);
  expect(engine.hasVisualsComing()).toBe(true);
  engine.showDueDrawings();
  expect(engine.hasVisualsComing()).toBe(false);

  stopListening();
  engine.time.bookVisual(0, () => undefined);
  expect(wakes).toBe(1);
});

test('a paused run needs no frames for what is still to come, and resuming asks for them again', async () => {
  const { engine, clock } = makeLiveEngine(makeRunParts(sayWaitSay));
  await engine.play(1);
  clock.advance(0);
  expect(engine.hasVisualsComing()).toBe(true);
  let wakes = 0;
  engine.onVisualsComing(() => (wakes += 1));

  engine.pause();
  expect(engine.hasVisualsComing()).toBe(false);
  expect(wakes).toBe(0);
  engine.resume();

  expect(engine.hasVisualsComing()).toBe(true);
  expect(wakes).toBe(1);
});
