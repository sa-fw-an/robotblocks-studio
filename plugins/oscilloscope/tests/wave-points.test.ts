import { expect, test } from 'vitest';
import { wavePoints, zoomIn, zoomOut } from '../wave-points';

const SIZE = { width: 100, height: 40 };

test('a sample of 1 is drawn at the top, -1 at the bottom and 0 in the middle', () => {
  const points = wavePoints(new Float32Array([1, 0, -1, 0]), SIZE, 1);

  expect(points.map((point) => point.y)).toEqual([0, 20, 40, 20]);
});

test('zoom 1 spreads the whole wave across the width', () => {
  const points = wavePoints(new Float32Array(4), SIZE, 1);

  expect(points.map((point) => point.x)).toEqual([0, 25, 50, 75]);
});

test('zooming in shows only the first samples that fit, stretched across the width', () => {
  const points = wavePoints(new Float32Array(100), SIZE, 10);

  expect(points).toHaveLength(11);
  expect(points.at(-1)?.x).toBe(100);
});

test('zoom changes by a third each press, and never zooms out past the whole wave', () => {
  expect(zoomIn(3)).toBe(4);
  expect(zoomOut(4)).toBe(3);
  expect(zoomOut(1.2)).toBe(1);
});
