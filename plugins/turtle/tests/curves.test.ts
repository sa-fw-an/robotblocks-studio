import { expect, test } from 'vitest';
import arc from '../blocks/arc';
import bezier from '../blocks/bezier';
import controlPoint1 from '../blocks/control-point-1';
import controlPoint2 from '../blocks/control-point-2';
import headingValue from '../blocks/heading';
import xValue from '../blocks/x';
import yValue from '../blocks/y';
import { arcMoves, bezierMoves } from '../curves';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeThread } from './fake-ctx';
import { linesOn } from './fake-stage';

function placeOf(thread: FakeThread) {
  return [runBlock(xValue, thread), runBlock(yValue, thread), runBlock(headingValue, thread)];
}

test('arc 90 with radius 100 curves right and ends facing right', () => {
  const thread = makeFakeThread(makeFakeRun());

  runBlock(arc, thread, { angle: 90, radius: 100 });

  const [x, y, heading] = placeOf(thread);
  expect(x).toBeCloseTo(100);
  expect(y).toBeCloseTo(100);
  expect(heading).toBe(90);
});

test('arc with a negative angle curves left', () => {
  const thread = makeFakeThread(makeFakeRun());

  runBlock(arc, thread, { angle: -90, radius: 100 });

  const [x, y, heading] = placeOf(thread);
  expect(x).toBeCloseTo(-100);
  expect(y).toBeCloseTo(100);
  expect(heading).toBe(270);
});

test('an arc is booked as one line of many short steps', () => {
  const run = makeFakeRun();

  runBlock(arc, makeFakeThread(run), { angle: 360, radius: 50 });

  const lines = linesOn(run.stage);
  expect(lines).toHaveLength(1);
  expect(lines[0]?.length).toBeGreaterThan(20);
  expect(lines[0]?.at(-1)?.x).toBeCloseTo(0);
  expect(lines[0]?.at(-1)?.y).toBeCloseTo(0);
});

test("arc can't take more than 45000 degrees, and the radius can't be below 0", () => {
  expect(arc.slots?.angle.rules).toEqual({ min: -45000, max: 45000 });
  expect(arc.slots?.radius.rules).toEqual({ min: 0 });
});

test('bezier curves to its end point and faces away from control point 2', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(controlPoint1, thread, { x: 0, y: 50 });
  runBlock(controlPoint2, thread, { x: 50, y: 100 });

  runBlock(bezier, thread, { x: 100, y: 100 });

  const [x, y, heading] = placeOf(thread);
  expect(x).toBeCloseTo(100);
  expect(y).toBeCloseTo(100);
  expect(heading).toBeCloseTo(90);
  expect(linesOn(run.stage)[0]?.[0]).toEqual({ x: 0, y: 0 });
});

test('a bezier that ends on control point 2 faces away from control point 1', () => {
  const thread = makeFakeThread(makeFakeRun());
  runBlock(controlPoint1, thread, { x: 0, y: 0 });
  runBlock(controlPoint2, thread, { x: 100, y: 0 });

  runBlock(bezier, thread, { x: 100, y: 0 });

  expect(runBlock(headingValue, thread)).toBe(90);
});

test('a bezier that bends more is drawn with more steps', () => {
  const flat = makeFakeRun();
  const flatThread = makeFakeThread(flat);
  runBlock(controlPoint1, flatThread, { x: 0, y: 30 });
  runBlock(controlPoint2, flatThread, { x: 0, y: 60 });
  runBlock(bezier, flatThread, { x: 0, y: 100 });
  const bent = makeFakeRun();
  const bentThread = makeFakeThread(bent);
  runBlock(controlPoint1, bentThread, { x: 400, y: 0 });
  runBlock(controlPoint2, bentThread, { x: -400, y: 100 });
  runBlock(bezier, bentThread, { x: 0, y: 100 });

  expect(linesOn(flat.stage)[0]).toHaveLength(13);
  expect(linesOn(bent.stage)[0]?.length).toBeGreaterThan(60);
});

test('a huge angle or a far away place gives at most 10,000 moves, so the page never freezes', () => {
  const start = { x: 0, y: 0 };
  const control = { x: 0, y: 1e12 };

  expect(arcMoves(0, 1e6, 10)).toHaveLength(10_000);
  expect(bezierMoves({ start, control1: control, control2: control, end: start })).toHaveLength(
    10_000,
  );
});
