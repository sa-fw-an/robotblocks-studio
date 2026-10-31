import { expect, test } from 'vitest';
import { moveWords } from '../move-words';
import type { TurtleMoved } from '../read-messages';
import { timeX } from '../timeline';
import { planTurtleClef } from '../turtle-clef-plan';

function move(kind: TurtleMoved['kind'], at: number, numbers: Partial<TurtleMoved> = {}) {
  return { thread: 1, at, block: `${kind}@${String(at)}`, kind, isPenDown: true, ...numbers };
}

test('each kind of move has its own line: forward, back, left, right, then set', () => {
  const moves = ['forward', 'back', 'left', 'right', 'setHeading', 'setXY'] as const;
  const plan = planTurtleClef(moves.map((kind, index) => move(kind, index)));

  expect(plan.map(({ line }) => line)).toEqual([0, 1, 2, 3, 4, 4]);
});

test('an arc goes on the right line when it turns right, and the left line when it turns left', () => {
  const plan = planTurtleClef([move('arc', 0, { angle: 90 }), move('arc', 1, { angle: -90 })]);

  expect(plan.map(({ line }) => line)).toEqual([3, 2]);
});

test('a move alone at its moment is a normal head at that moment', () => {
  const plan = planTurtleClef([move('forward', 1), move('right', 2)]);

  expect(plan.map(({ x, isGrace }) => [x, isGrace])).toEqual([
    [timeX(1), false],
    [timeX(2), false],
  ]);
});

test('moves that share one moment are grace moves bunched just before it, in the order they ran', () => {
  const plan = planTurtleClef([move('forward', 1), move('right', 1), move('forward', 1)]);

  expect(plan.every(({ isGrace }) => isGrace)).toBe(true);
  const places = plan.map(({ x }) => x);
  expect(places).toEqual(places.toSorted((first, second) => first - second));
  expect(Math.max(...places)).toBeLessThan(timeX(1));
});

test('grace moves at the very start sit after the clef, in the order they ran, never before it', () => {
  const plan = planTurtleClef([move('forward', 0), move('right', 0), move('forward', 0)]);

  const places = plan.map(({ x }) => x);
  expect(Math.min(...places)).toBeGreaterThan(0);
  expect(places).toEqual(places.toSorted((first, second) => first - second));
  expect(new Set(places).size).toBe(3);
});

test('a move says what it did in words, with its numbers', () => {
  const words = (key: string) => (key === 'moves.arc' ? 'arc {angle}, radius {radius}' : key);

  expect(moveWords(move('arc', 0, { angle: 90, radius: 33.333 }), words)).toBe(
    'arc 90, radius 33.33',
  );
});
