import { expect, test } from 'vitest';
import { moveWords } from '../move-words';
import type { TurtleMoved } from '../read-messages';
import { EVEN_TIMELINE, timeX } from '../timeline';
import { planTurtleClef } from '../turtle-clef-plan';

function move(kind: TurtleMoved['kind'], at: number, numbers: Partial<TurtleMoved> = {}) {
  return { thread: 1, at, block: `${kind}@${String(at)}`, kind, isPenDown: true, ...numbers };
}

test('each kind of move has its own line: forward, back, left, right, then every set and bezier', () => {
  const moves = ['forward', 'back', 'left', 'right', 'setHeading', 'setXY', 'bezier'] as const;
  const plan = planTurtleClef(
    moves.map((kind, index) => move(kind, index)),
    EVEN_TIMELINE,
  );

  expect(plan.map(({ line }) => line)).toEqual([0, 1, 2, 3, 4, 4, 4]);
});

test('an arc goes on the right line when it turns right, and the left line when it turns left', () => {
  const plan = planTurtleClef(
    [move('arc', 0, { angle: 90 }), move('arc', 1, { angle: -90 })],
    EVEN_TIMELINE,
  );

  expect(plan.map(({ line }) => line)).toEqual([3, 2]);
});

test('a move alone at its moment is a normal head at that moment', () => {
  const plan = planTurtleClef([move('forward', 1), move('right', 2)], EVEN_TIMELINE);

  expect(plan.map(({ x, isGrace }) => [x, isGrace])).toEqual([
    [timeX(EVEN_TIMELINE, 1), false],
    [timeX(EVEN_TIMELINE, 2), false],
  ]);
});

test('moves that share one moment are grace moves bunched just before it, in the order they ran', () => {
  const plan = planTurtleClef(
    [move('forward', 1), move('right', 1), move('forward', 1)],
    EVEN_TIMELINE,
  );

  expect(plan.every(({ isGrace }) => isGrace)).toBe(true);
  const places = plan.map(({ x }) => x);
  expect(places).toEqual(places.toSorted((first, second) => first - second));
  expect(Math.max(...places)).toBeLessThan(timeX(EVEN_TIMELINE, 1));
});

test('grace moves at the very start sit after the clef, in the order they ran, never before it', () => {
  const plan = planTurtleClef(
    [move('forward', 0), move('right', 0), move('forward', 0)],
    EVEN_TIMELINE,
  );

  const places = plan.map(({ x }) => x);
  expect(Math.min(...places)).toBeGreaterThan(0);
  expect(places).toEqual(places.toSorted((first, second) => first - second));
  expect(new Set(places).size).toBe(3);
});

// A set move's big head is 10 pixels in radius, drawn at 0.6 as a grace move: 12 pixels across.
test('set x/y and set heading grace moves at the start sit far enough apart that their big heads never touch', () => {
  const plan = planTurtleClef([move('setXY', 0), move('setHeading', 0)], EVEN_TIMELINE);

  const [first, second] = plan.map(({ x }) => x);
  expect((second ?? 0) - (first ?? 0)).toBeGreaterThan(12);
});

test('a move says what it did in words, with its numbers', () => {
  const words = (key: string) => (key === 'moves.arc' ? 'arc {angle}, radius {radius}' : key);

  expect(moveWords(move('arc', 0, { angle: 90, radius: 33.333 }), words)).toBe(
    'arc 90, radius 33.33',
  );
});
