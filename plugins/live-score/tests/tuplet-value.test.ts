import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { isTupletValue, tupletValueFor } from '../tuplet-value';

function valuesOf(...bottoms: number[]) {
  return bottoms.map((bottom) => makeFraction(1, bottom));
}

test('notes that do not fill a plain value make a tuplet in the time of the largest plain value below them', () => {
  const quarter = makeFraction(1, 4);

  expect(tupletValueFor(valuesOf(8, 8, 8))).toEqual(quarter);
  expect(tupletValueFor(valuesOf(4, 8))).toEqual(quarter);
  expect(tupletValueFor(valuesOf(16, 16, 16, 16, 16))).toEqual(quarter);
  expect(tupletValueFor(valuesOf(8, 8, 8, 8, 8, 8))).toEqual(makeFraction(1, 2));
});

test('four eighths already fill a plain value, so they make no tuplet', () => {
  expect(tupletValueFor(valuesOf(8, 8, 8, 8))).toBeUndefined();
});

test('a value like 1/12 is already in a tuplet, and 3/8 is not', () => {
  expect(isTupletValue(makeFraction(1, 12))).toBe(true);
  expect(isTupletValue(makeFraction(3, 8))).toBe(false);
});
