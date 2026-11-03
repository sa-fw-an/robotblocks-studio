import { expect, test } from 'vitest';
import { findMergeSpot } from '../src/index';

function stackAt(x: number, y: number, width: number, height: number) {
  return { top: 'b1', x, y, width, height, boxes: [], pieces: [] };
}

test('a merged project starts right of every stack, level with the highest, so it covers none of them', () => {
  const layouts = [stackAt(40, 200, 300, 100), stackAt(500, 60, 120, 400)];

  expect(findMergeSpot(layouts)).toEqual({ x: 700, y: 60 });
});

test('with no stacks, a merged project starts at the corner', () => {
  expect(findMergeSpot([])).toEqual({ x: 0, y: 0 });
});
