import { expect, test } from 'vitest';
import { planPathStrip } from '../path-strip-plan';
import type { TurtleMoved } from '../read-messages';

function forward(at: number, fromY: number): TurtleMoved {
  return {
    thread: 1,
    at,
    block: 't1',
    kind: 'forward',
    amount: 10,
    from: { x: 0, y: fromY, heading: 0 },
    to: { x: 0, y: fromY + 10, heading: 0 },
    isPenDown: true,
  };
}

test('each bar has a square with the path drawn before it and its own path apart', () => {
  const moves = [forward(0.5, 0), forward(2.5, 10), forward(3, 20)];

  const squares = planPathStrip(moves, 1, [{ at: 2, bar: 2, room: 0 }]);

  expect(squares.map(({ bar, path, newPath }) => [bar, path.down, newPath.down])).toEqual([
    [1, '', 'M0,0L0,-10'],
    [2, 'M0,0L0,-10', 'M0,-10L0,-20M0,-20L0,-30'],
  ]);
});

test('a move at the moment a bar starts belongs to that bar', () => {
  const squares = planPathStrip([forward(2, 0)], 1, [{ at: 2, bar: 2, room: 0 }]);

  expect(squares[1]?.newPath.down).toBe('M0,0L0,-10');
});
