import { expect, test } from 'vitest';
import {
  MAX_ZOOM,
  MIN_ZOOM,
  clampZoom,
  scrollAfterZoom,
  zoomedByWheel,
  zoomedIn,
  zoomedOut,
} from '../zoom';

test('a zoom stays between the smallest and the largest', () => {
  expect(clampZoom(0.1)).toBe(MIN_ZOOM);
  expect(clampZoom(10)).toBe(MAX_ZOOM);
  expect(clampZoom(1.5)).toBe(1.5);
});

test('+ then − comes back to the same zoom', () => {
  expect(zoomedIn(1)).toBeGreaterThan(1);
  expect(zoomedOut(zoomedIn(1))).toBeCloseTo(1);
});

test('turning the wheel up zooms in, and down zooms out', () => {
  expect(zoomedByWheel(1, -100)).toBeGreaterThan(1);
  expect(zoomedByWheel(1, 100)).toBeLessThan(1);
});

test('after zooming, the point under the pointer is still under it', () => {
  // The point 50 pixels into the view, scrolled 200, is 250 into the score at zoom 1.
  const scroll = scrollAfterZoom(200, 50, 1, 2);

  expect((scroll + 50) / 2).toBe(250);
});
