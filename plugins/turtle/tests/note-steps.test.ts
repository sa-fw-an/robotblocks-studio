import { expect, test } from 'vitest';
import bezier from '../blocks/bezier';
import clear from '../blocks/clear';
import fill from '../blocks/fill';
import forward from '../blocks/forward';
import write from '../blocks/write';
import right from '../blocks/right';
import wrap from '../blocks/wrap';
import xValue from '../blocks/x';
import { noteTimesHearer } from '../note-steps';
import { turtleService } from '../turtle-service';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeRun, FakeThread } from './fake-ctx';
import { drawingsOn, linesOn } from './fake-stage';

// What music tells turtle about a note whose blocks have run: that it is built, then its times.
function playNote(thread: FakeThread, start: number, end: number): void {
  noteTimesHearer.noteBuilt(thread.ctx, 1);
  noteTimesHearer.noteTimed(thread.ctx, 1, start, end);
}

function startInNote() {
  const run = makeFakeRun();
  run.moveTiming = 'in-note';
  return { run, thread: makeFakeThread(run) };
}

test('a move inside a note draws nothing until music plans the note', () => {
  const { run, thread } = startInNote();

  runBlock(forward, thread, { steps: 200 });

  expect(run.stage.bookings).toEqual([]);
  expect(runBlock(xValue, thread)).toBe(0);
});

test('forward 100 inside a 1 second note grows in pieces across the whole second', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });

  playNote(thread, 0, 1);

  const draws = run.stage.bookings.filter((booking) => booking.kind === 'draw');
  expect(draws).toHaveLength(20);
  expect(draws.at(-1)?.at).toBeCloseTo(0.95);
  expect(linesOn(run.stage)[0]).toEqual([
    { x: 0, y: 0 },
    { x: 0, y: 5 },
  ]);
  expect(linesOn(run.stage).at(-1)?.at(-1)?.y).toBeCloseTo(100);
});

test('the turtle walks along the line as it draws, and ends at its end', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });

  playNote(thread, 0, 1);

  const sprites = run.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking] : [],
  );
  expect(sprites[0]?.sprite.at).toEqual({ x: 0, y: 5 });
  expect(sprites.at(-1)?.sprite.at.y).toBeCloseTo(100);
});

test('moves and turns inside a note share its time one after another', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });
  runBlock(right, thread, { degrees: 90 });
  runBlock(forward, thread, { steps: 100 });

  playNote(thread, 0, 3);

  const second = run.stage.bookings.find(
    (booking) => booking.kind === 'draw' && booking.drawing.kind === 'line' && booking.at >= 2,
  );
  expect(second?.at).toBe(2);
  expect(
    second?.kind === 'draw' && second.drawing.kind === 'line' && second.drawing.points[0],
  ).toEqual({ x: 0, y: 100 });
  const turning = run.stage.bookings.find(
    (booking) => booking.kind === 'showSprite' && booking.at === 1,
  );
  expect(turning?.kind === 'showSprite' && turning.sprite.heading).toBeCloseTo(4.5);
});

test('a note planned with nothing kept draws nothing', () => {
  const { run, thread } = startInNote();

  playNote(thread, 0, 1);

  expect(run.stage.bookings).toEqual([]);
});

test('with wrap on, a move inside a note goes up to the edge, then on from the other side, never across the middle', () => {
  const { run, thread } = startInNote();
  run.moveTiming = 'at-once';
  runBlock(forward, thread, { steps: 100 });
  run.stage.bookings.length = 0;
  run.moveTiming = 'in-note';
  thread.insideMouth = () => runBlock(forward, thread, { steps: 100 });
  runBlock(wrap, thread, { mode: 'on' });

  playNote(thread, 0, 1);

  const spriteYs = run.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking.sprite.at.y] : [],
  );
  expect(spriteYs.every((y) => y >= 100 || y <= -100)).toBe(true);
  const firstLine = linesOn(run.stage)[0] ?? [];
  expect(firstLine.every((point) => point.y >= 100)).toBe(true);
});

test('a move inside a note grows as one line that replaces itself, and ends as one whole line', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });

  playNote(thread, 0, 1);

  const lines = drawingsOn(run.stage).flatMap((drawing) =>
    drawing.kind === 'line' ? [drawing] : [],
  );
  const whole = lines.filter((line) => line.isGrowing !== true);
  expect(lines.slice(0, -1).every((line) => line.isGrowing === true)).toBe(true);
  expect(whole).toHaveLength(1);
  expect(whole[0]?.points[0]).toEqual({ x: 0, y: 0 });
  expect(whole[0]?.points.at(-1)?.y).toBeCloseTo(100);
});

test('clear inside a note takes away the moves kept before it in that note', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });
  runBlock(clear, thread);

  playNote(thread, 0, 1);

  expect(linesOn(run.stage)).toEqual([]);
});

test('clear of a driven turtle inside a note keeps the moves of the thread’s own turtle', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });
  turtleService.drive(thread.ctx, 's2');
  runBlock(clear, thread);

  playNote(thread, 0, 1);

  expect(linesOn(run.stage).at(-1)?.at(-1)?.y).toBeCloseTo(100);
});

test('a fill inside a note fills its shape once the outline has grown whole, not as the note starts', () => {
  const { run, thread } = startInNote();
  thread.insideMouth = () => {
    for (let side = 0; side < 3; side++) {
      runBlock(forward, thread, { steps: 100 });
      runBlock(right, thread, { degrees: 120 });
    }
  };
  runBlock(fill, thread);

  playNote(thread, 0, 6);

  const fillAt = run.stage.bookings.find(
    (booking) => booking.kind === 'draw' && booking.drawing.kind === 'fill',
  )?.at;
  expect(fillAt).toBeGreaterThan(4);
  expect(fillAt).toBeLessThan(5);
});

test('right 360 inside a note spins the turtle once round, not standing still', () => {
  const { run, thread } = startInNote();
  runBlock(right, thread, { degrees: 360 });

  playNote(thread, 0, 1);

  const headings = run.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking.sprite.heading] : [],
  );
  expect(headings[9]).toBeCloseTo(180);
  expect(headings.at(-1)).toBe(0);
});

test('bezier inside a note turns the turtle along the curve, not all at once', () => {
  const { run, thread } = startInNote();

  runBlock(bezier, thread, { x: 140, y: 0 });
  playNote(thread, 0, 1);

  const headings = run.stage.bookings.flatMap((booking) =>
    booking.kind === 'showSprite' ? [booking.sprite.heading] : [],
  );
  const last = headings.at(-1) ?? 0;
  expect(headings[0]).not.toBeCloseTo(last);
});

test('write inside a note writes once the move before it is drawn, not as the note starts', () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });
  runBlock(write, thread, { text: 'hi', size: 24 });
  runBlock(forward, thread, { steps: 50 });

  playNote(thread, 0, 2);

  const words = run.stage.bookings.find(
    (booking) => booking.kind === 'draw' && booking.drawing.kind === 'text',
  );
  expect(words?.at).toBeGreaterThan(0.9);
  expect(words?.at).toBeLessThan(1);
});

// A tie collects two notes, with a move inside each and one between them, before either plays.
function startWithTwoTiedNotes() {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 40 });
  noteTimesHearer.noteBuilt(thread.ctx, 1);
  run.moveTiming = 'between-notes';
  runBlock(forward, thread, { steps: 10 });
  run.moveTiming = 'in-note';
  runBlock(forward, thread, { steps: 40 });
  noteTimesHearer.noteBuilt(thread.ctx, 2);
  return { run, thread };
}

function wholeLines(run: FakeRun) {
  return run.stage.bookings.flatMap((booking) => {
    if (booking.kind !== 'draw' || booking.drawing.kind !== 'line') return [];
    if (booking.drawing.isGrowing === true) return [];
    return [{ at: booking.at, end: Math.round(booking.drawing.points.at(-1)?.y ?? 0) }];
  });
}

test('each move inside a tie takes the time of its own note, and one between notes happens between them', () => {
  const { run, thread } = startWithTwoTiedNotes();
  expect(run.stage.bookings).toEqual([]);

  noteTimesHearer.noteTimed(thread.ctx, 1, 0, 1);
  noteTimesHearer.noteTimed(thread.ctx, 2, 1, 2);

  const lines = wholeLines(run);
  expect(lines.map((line) => line.end)).toEqual([40, 50, 90]);
  expect(lines[0]?.at).toBeCloseTo(0.95);
  expect(lines[1]?.at).toBe(1);
  expect(lines[2]?.at).toBeCloseTo(1.95);
});

test("clear in a tie's second note keeps the drawing of the first until then", () => {
  const { run, thread } = startInNote();
  runBlock(forward, thread, { steps: 100 });
  noteTimesHearer.noteBuilt(thread.ctx, 1);
  runBlock(clear, thread);
  noteTimesHearer.noteBuilt(thread.ctx, 2);

  noteTimesHearer.noteTimed(thread.ctx, 1, 0, 1);
  noteTimesHearer.noteTimed(thread.ctx, 2, 1, 2);

  expect(wholeLines(run)).toHaveLength(1);
  const cleared = run.stage.bookings.filter(
    (booking) => booking.kind === 'draw' && booking.drawing.kind === 'clear',
  );
  expect(cleared.map((booking) => booking.at)).toEqual([1]);
});
