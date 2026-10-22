import { expect, test } from 'vitest';
import back from '../blocks/back';
import forward from '../blocks/forward';
import left from '../blocks/left';
import penUp from '../blocks/pen-up';
import right from '../blocks/right';
import setHeading from '../blocks/set-heading';
import setXy from '../blocks/set-xy';
import headingValue from '../blocks/heading';
import xValue from '../blocks/x';
import yValue from '../blocks/y';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import { lastSpriteOn, linesOn } from './fake-stage';

function startThread() {
  const run = makeFakeRun();
  return { run, thread: makeFakeThread(run) };
}

test('Turtle drawings are booked on the clock (not drawn "now"), checked with a fake stage service that records each booking and its time.', () => {
  const { run, thread } = startThread();
  thread.now = 2.5;

  runBlock(forward, thread, { steps: 100 });

  expect(run.stage.bookings.map((booking) => [booking.kind, booking.at])).toEqual([
    ['draw', 2.5],
    ['showSprite', 2.5],
  ]);
});

test("the turtle's memory changes at once, before its line is shown", () => {
  const { thread } = startThread();
  thread.now = 3;

  runBlock(forward, thread, { steps: 100 });

  expect(runBlock(yValue, thread)).toBe(100);
});

test('forward draws a line from home, straight up', () => {
  const { run, thread } = startThread();

  runBlock(forward, thread, { steps: 100 });

  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 0, y: 100 },
    ],
  ]);
});

test('back moves the other way without turning round', () => {
  const { run, thread } = startThread();

  runBlock(back, thread, { steps: 50 });

  expect(runBlock(yValue, thread)).toBe(-50);
  expect(runBlock(headingValue, thread)).toBe(0);
  expect(lastSpriteOn(run.stage)?.at).toEqual({ x: 0, y: -50 });
});

test('right turns clockwise and left turns back, and the sprite shows the new heading', () => {
  const { run, thread } = startThread();

  runBlock(right, thread, { degrees: 90 });
  expect(runBlock(headingValue, thread)).toBe(90);
  runBlock(left, thread, { degrees: 135 });

  expect(runBlock(headingValue, thread)).toBe(315);
  expect(lastSpriteOn(run.stage)?.heading).toBe(315);
});

test('set heading keeps the heading from 0 up to 360', () => {
  const { thread } = startThread();

  runBlock(setHeading, thread, { degrees: -90 });
  expect(runBlock(headingValue, thread)).toBe(270);
  runBlock(setHeading, thread, { degrees: 450 });

  expect(runBlock(headingValue, thread)).toBe(90);
});

test('forward after a right turn goes to the right', () => {
  const { thread } = startThread();

  runBlock(right, thread, { degrees: 90 });
  runBlock(forward, thread, { steps: 100 });

  expect(runBlock(xValue, thread)).toBeCloseTo(100);
  expect(runBlock(yValue, thread)).toBeCloseTo(0);
});

test('set xy draws a line to the new place', () => {
  const { run, thread } = startThread();

  runBlock(setXy, thread, { x: 30, y: -40 });

  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 30, y: -40 },
    ],
  ]);
  expect(runBlock(xValue, thread)).toBe(30);
});

test('with the pen up the turtle moves but draws nothing', () => {
  const { run, thread } = startThread();

  runBlock(penUp, thread);
  runBlock(forward, thread, { steps: 100 });

  expect(linesOn(run.stage)).toEqual([]);
  expect(lastSpriteOn(run.stage)?.at).toEqual({ x: 0, y: 100 });
});
