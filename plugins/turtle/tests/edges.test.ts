import { expect, test } from 'vitest';
import forward from '../blocks/forward';
import right from '../blocks/right';
import setXy from '../blocks/set-xy';
import wrap from '../blocks/wrap';
import xValue from '../blocks/x';
import yValue from '../blocks/y';
import { wrapAtEdgesSetting } from '../settings';
import { makeFakeRun, makeFakeThread, runBlock } from './fake-ctx';
import type { FakeRun, FakeThread } from './fake-ctx';
import { linesOn } from './fake-stage';

// The fake stage's edges: x from -200 to 200, y from -150 to 150.

function wrapOn(thread: FakeThread, blocksInside: () => void): void {
  thread.insideMouth = blocksInside;
  runBlock(wrap, thread, { mode: 'on' });
}

// A project whose wrap setting is off, like one saved before the setting came.
function stoppingAtEdgesRun(): FakeRun {
  const run = makeFakeRun();
  run.settings[wrapAtEdgesSetting.name] = false;
  return run;
}

test('with the wrap setting off, a turtle moves far off the stage: its position is kept and only the visible part is drawn', () => {
  const run = stoppingAtEdgesRun();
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

test('with the wrap setting off, forward of a huge number is drawn to the stage edge and the rest is skipped', () => {
  const run = stoppingAtEdgesRun();
  const thread = makeFakeThread(run);

  runBlock(right, thread, { degrees: 90 });
  runBlock(forward, thread, { steps: 1e12 });

  expect(linesOn(run.stage)[0]?.at(-1)?.x).toBeCloseTo(200);
});

test('with the wrap setting off, a move that stays off the stage draws nothing', () => {
  const run = stoppingAtEdgesRun();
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

test('wrap goes back to the project setting after its blocks', () => {
  const run = stoppingAtEdgesRun();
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

test('with no wrap block, a new project wraps: off the top, back at the bottom', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  runBlock(forward, thread, { steps: 200 });

  expect(runBlock(yValue, thread)).toBe(-100);
  expect(linesOn(run.stage)).toHaveLength(2);
});

test('wrap off overrides the wrap setting for the blocks inside', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);
  thread.insideMouth = () => runBlock(forward, thread, { steps: 200 });

  runBlock(wrap, thread, { mode: 'off' });

  expect(runBlock(yValue, thread)).toBe(200);
});

test('wrap on overrides the wrap setting when the setting is off', () => {
  const run = stoppingAtEdgesRun();
  const thread = makeFakeThread(run);

  wrapOn(thread, () => runBlock(forward, thread, { steps: 200 }));

  expect(runBlock(yValue, thread)).toBe(-100);
});

test('with wrap on, going back from the edge the turtle stopped on leaves no dot on the other side', () => {
  const run = makeFakeRun();
  const thread = makeFakeThread(run);

  wrapOn(thread, () => {
    runBlock(forward, thread, { steps: 150 });
    runBlock(forward, thread, { steps: -150 });
  });

  expect(linesOn(run.stage)).toEqual([
    [
      { x: 0, y: 0 },
      { x: 0, y: 150 },
    ],
    [
      { x: 0, y: 150 },
      { x: 0, y: 0 },
    ],
  ]);
});
