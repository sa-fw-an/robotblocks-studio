import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { isTupletValue, tupletValueFor } from '../tuplet-value';

function valuesOf(...bottoms: number[]) {
  return bottoms.map((bottom) => makeFraction(1, bottom));
}

test('three eighths make a triplet in the time of a quarter note', () => {
  expect(tupletValueFor(valuesOf(8, 8, 8))).toEqual(makeFraction(1, 4));
});

test('three quarter notes make a triplet in the time of a half note', () => {
  expect(tupletValueFor(valuesOf(4, 4, 4))).toEqual(makeFraction(1, 2));
});

test('a quarter and an eighth count as three eighths: a triplet in the time of a quarter', () => {
  expect(tupletValueFor(valuesOf(4, 8))).toEqual(makeFraction(1, 4));
});

test('five sixteenths make a quintuplet in the time of four', () => {
  expect(tupletValueFor(valuesOf(16, 16, 16, 16, 16))).toEqual(makeFraction(1, 4));
});

test('six eighths make a sextuplet in the time of four eighths', () => {
  expect(tupletValueFor(valuesOf(8, 8, 8, 8, 8, 8))).toEqual(makeFraction(1, 2));
});

test('four eighths already fill a plain value, so they make no tuplet', () => {
  expect(tupletValueFor(valuesOf(8, 8, 8, 8))).toBeUndefined();
});

test('a value like 1/12 is already in a tuplet, and 3/8 is not', () => {
  expect(isTupletValue(makeFraction(1, 12))).toBe(true);
  expect(isTupletValue(makeFraction(3, 8))).toBe(false);
});
