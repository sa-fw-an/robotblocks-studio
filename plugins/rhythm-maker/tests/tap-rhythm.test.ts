import { fractionToText } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { cellsFromTaps } from '../tap-rhythm';

// The pieces as words, a rest with a minus before it.
function tapped(taps: number[], endBeats: number, smallestLength: number): string[] {
  return cellsFromTaps(taps, endBeats, smallestLength).map(
    (cell) => `${cell.isRest ? '-' : ''}${fractionToText(cell.value)}`,
  );
}

test('each tap starts a piece that lasts until the next one, tidied to the smallest length', () => {
  expect(tapped([0.02, 0.97, 1.52, 2.04], 2.1, 8)).toEqual(['1/4', '1/8', '1/8', '1/4']);
});

test('the same taps with a bigger smallest length give a plainer rhythm', () => {
  expect(tapped([0, 1, 1.4, 2], 2.1, 4)).toEqual(['1/4', '1/4', '1/4']);
});

test('three even taps in a beat are triplets when the smallest length is 1/12', () => {
  expect(tapped([0, 0.35, 0.66], 0.8, 12)).toEqual(['1/12', '1/12', '1/12']);
});

test('steady taps a little late do not drift, as each one is rounded, not each gap', () => {
  expect(tapped([0, 1.1, 2.1, 3.1], 3.2, 16)).toEqual(['1/4', '1/4', '1/4', '1/4']);
});

test('the last tap held for two beats is a half note', () => {
  expect(tapped([0, 1, 2], 3.9, 16)).toEqual(['1/4', '1/4', '1/2']);
});

test('a first tap after the first beat leaves a rest before it, and an early one starts on it', () => {
  expect(tapped([1], 1.1, 16)).toEqual(['-1/4', '1/4']);
  expect(tapped([-0.2, 1], 1.1, 16)).toEqual(['1/4', '1/4']);
});

test('no taps make no pieces', () => {
  expect(tapped([], 4, 16)).toEqual([]);
});
