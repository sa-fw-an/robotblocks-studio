import { expect, test } from 'vitest';
import { findTargetsNear, makeSpotGrid } from '../src/editor/spot-grid';
import { findNearestTarget } from '../src/editor/spot-targets';
import type { SpotTarget } from '../src/editor/spot-targets';

// A spot under each block of 50 stacks of 100 blocks, 40 px apart, 300 px between stacks.
function makeManyTargets(): SpotTarget[] {
  return [...Array(5000).keys()].map((index) => ({
    spot: { kind: 'next', block: `b${index}` },
    point: { x: Math.floor(index / 100) * 300, y: (index % 100) * 40 },
    offset: { x: 0, y: 0 },
  }));
}

test('the grid finds the same closest spot as checking every spot', () => {
  const targets = makeManyTargets();
  const grid = makeSpotGrid(targets);

  for (const corner of [
    { x: 0, y: 0 },
    { x: 905, y: 1213 },
    { x: 14_710, y: 3_975 },
    { x: -20, y: -15 },
  ]) {
    const near = findTargetsNear(grid, corner, 30);
    expect(findNearestTarget(near, corner, 30)).toBe(findNearestTarget(targets, corner, 30));
  }
});

test('the grid offers only the spots near the corner', () => {
  const grid = makeSpotGrid(makeManyTargets());

  const near = findTargetsNear(grid, { x: 905, y: 1213 }, 30);

  expect(near.length).toBeGreaterThan(0);
  expect(near.length).toBeLessThan(20);
});

test('a spot the moving blocks meet with an offset is found by where their corner must be', () => {
  const above: SpotTarget = {
    spot: { kind: 'aboveStack', top: 'r1' },
    point: { x: 500, y: 500 },
    offset: { x: 0, y: 200 },
  };
  const grid = makeSpotGrid([above]);

  expect(findTargetsNear(grid, { x: 500, y: 300 }, 30)).toEqual([above]);
  expect(findTargetsNear(grid, { x: 500, y: 500 }, 30)).toEqual([]);
});
