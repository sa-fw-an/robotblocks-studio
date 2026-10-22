import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import right from '../blocks/right';
import setXy from '../blocks/set-xy';
import wrap from '../blocks/wrap';
import xValue from '../blocks/x';
import yValue from '../blocks/y';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeThread } from './fake-ctx';
import { linesOn } from './fake-stage';

// The fake stage's edges: x from -200 to 200, y from -150 to 150.

function wrapOn(thread: FakeThread, blocksInside: () => void): void {
  thread.insideMouth = blocksInside;
  runBlock(wrap, thread, { mode: 'on' });
}

test('A turtle moves far off the stage: its position is kept and only the visible part is drawn', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  runBlock(forward, thread, { steps: 1000 });

  expect(runBlock(yValue, thread)).toBe(1000);
  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 0, y: 150 },
    ],
  ]);
});

test('forward of a huge number is drawn to the stage edge and the rest is skipped', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  runBlock(right, thread, { degrees: 90 });
  runBlock(forward, thread, { steps: 1e12 });

  expect(linesOn(run.stage)[0]?.at(-1)?.x).toBeCloseTo(200);
});

test('a move that stays off the stage draws nothing', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  runBlock(setXy, thread, { x: 0, y: 500 });

  runBlock(right, thread, { degrees: 90 });
  runBlock(forward, thread, { steps: 100 });

  expect(linesOn(run.stage)).toHaveLength(1);
});

test('with wrap on, a turtle that goes off the top comes back at the bottom', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  wrapOn(thread, () => runBlock(forward, thread, { steps: 200 }));

  expect(runBlock(yValue, thread)).toBe(-100);
  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 0, y: 150 },
    ],
    [
      { x: 0, y: -150 },
      { x: 0, y: -100 },
    ],
  ]);
});

test('with wrap on, a huge move crosses the stage a limited number of times and lands where wrapping says', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  wrapOn(thread, () => runBlock(forward, thread, { steps: 300 * 1000 + 50 }));

  expect(linesOn(run.stage).length).toBeLessThanOrEqual(100);
  expect(runBlock(yValue, thread)).toBeCloseTo(50);
});

test('wrap goes back to how it was after its blocks', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  wrapOn(thread, () => undefined);

  runBlock(forward, thread, { steps: 200 });

  expect(runBlock(yValue, thread)).toBe(200);
});

test('wrap off inside wrap on lets the turtle leave the stage', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  wrapOn(thread, () => {
    thread.insideMouth = () => runBlock(forward, thread, { steps: 200 });
    runBlock(wrap, thread, { mode: 'off' });
  });

  expect(runBlock(yValue, thread)).toBe(200);
  expect(runBlock(xValue, thread)).toBe(0);
});
