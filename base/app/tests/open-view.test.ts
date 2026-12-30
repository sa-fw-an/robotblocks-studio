import { expect, test } from 'vitest';
import { onScreen, overlaps, stackArea } from '../src/editor/area';
import type { StackLayout } from '../src/editor/layout-types';
import { findOpenView, findWholeView } from '../src/editor/open-view';

const WORKSPACE = { width: 816, height: 700 };
const STAGE = { left: 400, top: 16, right: 800, bottom: 350 };

function stackAt(x: number, y: number, width: number, height: number): StackLayout {
  return { top: `${x}-${y}`, x, y, width, height, boxes: [], pieces: [] };
}

function rightEdge(stack: StackLayout, view: { x: number; zoom: number }): number {
  return (stack.x + stack.width) * view.zoom + view.x;
}

test('a project with no block near the stage opens at full size', () => {
  expect(findOpenView([stackAt(40, 40, 200, 900)], 1, STAGE, WORKSPACE)).toEqual({
    x: 0,
    y: 0,
    zoom: 1,
  });
});

test('a stack the stage would cover opens a little smaller, beside it', () => {
  const stack = stackAt(40, 40, 400, 200);

  const view = findOpenView([stack], 1, STAGE, WORKSPACE);

  expect(view.zoom).toBeLessThan(1);
  expect(rightEdge(stack, view)).toBeLessThan(STAGE.left);
});

test('stacks too wide to read beside the stage open below it', () => {
  const stacks = [stackAt(0, 0, 200, 100), stackAt(700, 0, 200, 100)];

  const view = findOpenView(stacks, 1, STAGE, WORKSPACE);

  expect(view.y).toBeGreaterThanOrEqual(STAGE.bottom);
  expect(view.zoom).toBeGreaterThan(0.65);
});

test('with no stage in the way, a project opens from its first stacks at full size', () => {
  expect(findOpenView([stackAt(500, 700, 900, 100)], 1.25, undefined, WORKSPACE)).toEqual({
    x: -575,
    y: -825,
    zoom: 1.25,
  });
});

test('with the stage in a bottom corner, stacks too wide to sit beside it open at the top', () => {
  const lowStage = { left: 400, top: 300, right: 800, bottom: 636 };
  const stacks = [stackAt(0, 0, 200, 600), stackAt(700, 0, 200, 600)];

  const view = findOpenView(stacks, 1, lowStage, WORKSPACE);

  expect(view.y).toBeLessThan(lowStage.top);
});

// The stage in each corner, big enough to fill half the workspace, and docked across its top.
const STAGES = [
  { left: 400, top: 16, right: 800, bottom: 350 },
  { left: 16, top: 16, right: 416, bottom: 350 },
  { left: 400, top: 300, right: 800, bottom: 636 },
  { left: 16, top: 300, right: 416, bottom: 636 },
  { left: 0, top: 0, right: 816, bottom: 350 },
];

test.each(STAGES)('showing every stack keeps them clear of a stage at %o', (stage) => {
  const stacks = [stackAt(-500, 500, 300, 300), stackAt(700, 0, 200, 600), stackAt(0, 0, 200, 80)];

  const view = findWholeView(stacks, 1, stage, WORKSPACE);

  for (const area of stacks.map((stack) => onScreen(stackArea(stack), view))) {
    expect(overlaps(area, stage)).toBe(false);
    expect(area.left).toBeGreaterThanOrEqual(0);
    expect(area.top).toBeGreaterThanOrEqual(0);
    expect(area.right).toBeLessThanOrEqual(WORKSPACE.width);
    expect(area.bottom).toBeLessThanOrEqual(WORKSPACE.height);
  }
});

test('showing every stack uses the whole workspace when the stage covers none of them', () => {
  const stack = stackAt(500, 700, 200, 600);

  expect(findWholeView([stack], 1, STAGE, WORKSPACE)).toEqual({ x: -460, y: -660, zoom: 1 });
});
