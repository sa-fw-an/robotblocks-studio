import { expect, test } from 'vitest';
import { listGrassChunks } from '../film/grass';
import { distanceFromHillTop, isInLake, isKeptClear, seeded } from '../film/land';
import { listTreeSpots } from '../film/trees';

const AREA = { left: -70, right: 70, back: -75, front: 12 };
const SIZES = { shapeCount: 5, smallest: 0.8, largest: 1.5 };

test('the trees stand in the same spots on every run, never in the lake or in front of the story', () => {
  const trees = listTreeSpots(seeded(7), 70, AREA, SIZES);

  expect(listTreeSpots(seeded(7), 70, AREA, SIZES)).toEqual(trees);
  expect(trees.some((spot) => isInLake(spot) || isKeptClear(spot))).toBe(false);
});

test("grass grows on the turtle's hill top, and no tree stands there", () => {
  const blades = listGrassChunks(seeded(7)).flat();
  const trees = listTreeSpots(seeded(7), 70, AREA, SIZES);

  expect(blades.some((spot) => distanceFromHillTop(spot) < 1.5)).toBe(true);
  expect(trees.some((spot) => distanceFromHillTop(spot) < 2.5)).toBe(false);
});
