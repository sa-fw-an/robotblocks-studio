import { expect, test } from 'vitest';
import { wrapIntoRange } from '../wrap-into-range';

test('wrapping into 0 to 360 turns 370 into 10 and -10 into 350', () => {
  expect(wrapIntoRange(370, 0, 360)).toBe(10);
  expect(wrapIntoRange(-10, 0, 360)).toBe(350);
});

test('wrapping into a range that does not start at 0 keeps its low end', () => {
  expect(wrapIntoRange(650, -600, 600)).toBe(-550);
  expect(wrapIntoRange(-600, -600, 600)).toBe(-600);
});
