import type { PlainObject, SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { readMoveStats } from '../move-stats';

function moved(fields: PlainObject): SentMessage {
  const still = { x: 0, y: 0, heading: 0 };
  return { name: 'turtle.moved', data: { from: still, to: still, isPenDown: true, ...fields } };
}

test('a move counts the straight distance from where the turtle was to where it went', () => {
  const stats = readMoveStats([moved({ kind: 'setXY', to: { x: 30, y: 40, heading: 0 } })]);

  expect(stats.stepsMoved).toBe(50);
});

test('a bezier counts the length of its curve', () => {
  const stats = readMoveStats([
    moved({ kind: 'bezier', length: 120, to: { x: 0, y: 100, heading: 0 } }),
  ]);

  expect(stats.stepsMoved).toBe(120);
});

test('moves with the pen up count as moved but not as drawn', () => {
  const stats = readMoveStats([
    moved({ kind: 'forward', to: { x: 0, y: 100, heading: 0 } }),
    moved({ kind: 'forward', isPenDown: false, to: { x: 0, y: 50, heading: 0 } }),
  ]);

  expect(stats).toEqual({ stepsMoved: 150, stepsDrawn: 100 });
});

test('an arc counts the length round its circle, and a turn counts no steps', () => {
  const stats = readMoveStats([
    moved({ kind: 'arc', angle: 180, radius: 10, to: { x: 20, y: 0, heading: 180 } }),
    moved({ kind: 'right', to: { x: 0, y: 0, heading: 90 } }),
  ]);

  expect(stats.stepsMoved).toBeCloseTo(10 * Math.PI);
});

test('a run with no turtle moves counts no steps', () => {
  expect(readMoveStats([{ name: 'run.started', data: {} }])).toEqual({
    stepsMoved: 0,
    stepsDrawn: 0,
  });
});
