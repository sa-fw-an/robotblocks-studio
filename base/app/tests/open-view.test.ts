import { expect, test } from 'vitest';
import type { StackLayout } from '../src/editor/layout-types';
import { findOpenView } from '../src/editor/open-view';

const STAGE = { left: 400, top: 16, right: 800, bottom: 350 };

function stackAt(x: number, y: number, width: number, height: number): StackLayout {
  return { top: `${x}-${y}`, x, y, width, height, boxes: [], pieces: [] };
}

function rightEdge(stack: StackLayout, view: { x: number; zoom: number }): number {
  return (stack.x + stack.width) * view.zoom + view.x;
}

test('a project with no block near the stage opens at full size', () => {
  expect(findOpenView([stackAt(40, 40, 200, 900)], 1, STAGE)).toEqual({ x: 0, y: 0, zoom: 1 });
});

test('a stack the stage would cover opens a little smaller, beside it', () => {
  const stack = stackAt(40, 40, 400, 200);

  const view = findOpenView([stack], 1, STAGE);

  expect(view.zoom).toBeLessThan(1);
  expect(rightEdge(stack, view)).toBeLessThan(STAGE.left);
});

test('stacks too wide to read beside the stage open below it', () => {
  const stacks = [stackAt(0, 0, 200, 100), stackAt(700, 0, 200, 100)];

  const view = findOpenView(stacks, 1, STAGE);

  expect(view.y).toBeGreaterThanOrEqual(STAGE.bottom);
  expect(view.zoom).toBeGreaterThan(0.65);
});

test('with no stage in the way, a project opens from its first stacks at full size', () => {
  expect(findOpenView([stackAt(500, 700, 900, 100)], 1.25, undefined)).toEqual({
    x: -575,
    y: -825,
    zoom: 1.25,
  });
});
