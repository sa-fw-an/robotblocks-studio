import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { createEngine, createTestClock, LOOK_AHEAD_SECONDS } from '../src/index';
import type { Engine } from '../src/index';
import { makeLiveEngine, makeProject, makeRunParts, sayWaitSay } from './test-program';

// Its one thread ends at once, so the run never slides later while a test moves the clock.
const emptyStart = makeProject({ s1: { name: 'test.start' } }, ['s1']);

// Two blocks that take no time, with a breakpoint between them.
const sayBreakSay = makeProject(
  {
    s1: { name: 'test.start', inside: { do: 'a1' } },
    a1: { name: 'test.say', slots: { words: 'a' }, next: 'b1' },
    b1: { name: 'test.breakpoint', next: 'a2' },
    a2: { name: 'test.say', slots: { words: 'b' } },
  },
  ['s1'],
);

// No delay, the sound plugin's own, and wireless headphones.
const OUTPUT_DELAYS = [0, 0.006, 0.2];

function makeDelayedEngine(project: Project, outputDelay: number) {
  const clock = createTestClock();
  const engine = createEngine({
    ...makeRunParts(project),
    sendMessage: () => undefined,
    clock: { ...clock, outputDelay: () => outputDelay },
    timer: clock,
  });
  return { engine, clock };
}

function litBlocks(engine: Engine) {
  return engine.takeDueHighlights().map((highlight) => highlight.block);
}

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
  clock.advance(0.2);

  clock.advance(0.1);

  expect(engine.takeDueHighlights()).toEqual([{ thread: 1, block: undefined }]);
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

test.each(OUTPUT_DELAYS)(
  'each Step lights its block at once, the last one too, with an output delay of %s s',
  async (outputDelay) => {
    const { engine } = makeDelayedEngine(sayWaitSay, outputDelay);
    await engine.step(1);

    const lit = [];
    for (let press = 0; press < 4; press++) {
      await engine.step(1);
      lit.push(...litBlocks(engine));
    }

    expect(lit).toEqual(['a1', 'a2', 'a3', undefined]);
  },
);

test.each(OUTPUT_DELAYS)(
  'at a breakpoint everything before it shows at once, with an output delay of %s s',
  async (outputDelay) => {
    const { engine, clock } = makeDelayedEngine(sayBreakSay, outputDelay);
    const shown: string[] = [];
    await engine.play(1);
    engine.time.bookVisual(0, () => shown.push('line'));

    clock.advance(0);
    engine.showDueDrawings();

    expect(shown).toEqual(['line']);
    expect(litBlocks(engine)).toEqual(['b1']);
  },
);

test('Resume at a breakpoint gives the next block the usual look-ahead', async () => {
  const { engine, clock } = makeDelayedEngine(sayBreakSay, 0.006);
  await engine.play(1);
  clock.advance(0);
  clock.advance(1);

  engine.resume();

  expect(engine.time.toClockTime(0)).toBeCloseTo(1 + LOOK_AHEAD_SECONDS);
});

test.each(OUTPUT_DELAYS)(
  'the fastest Slow still lights every block, with an output delay of %s s',
  async (outputDelay) => {
    const { engine, clock } = makeDelayedEngine(sayWaitSay, outputDelay);
    engine.setSlow(0.1);
    await engine.play(1);

    const lit = [];
    for (let ticks = 0; ticks < 80; ticks++) {
      clock.advance(0.025);
      lit.push(...litBlocks(engine));
    }

    expect(lit).toEqual(['a1', 'a2', 'a3', undefined]);
  },
);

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
