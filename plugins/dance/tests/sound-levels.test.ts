import { expect, test } from 'vitest';
import { heightOf, loudnessAt } from '../sound-levels';

test('height stays between 0 and 100 for pitches below C2 and above C7', () => {
  expect(heightOf(20)).toBe(0);
  expect(heightOf(8000)).toBe(100);
});

test('the loudest sound counts, and one that has ended or not begun does not', () => {
  const quiet = { start: 0, end: 4, volume: 40 };
  const loud = { start: 0, end: 2, volume: 60 };
  const later = { start: 3, end: 4, volume: 100 };

  expect(loudnessAt([quiet, loud, later], 0)).toBe(60);
  expect(loudnessAt([quiet, loud, later], 2)).toBe(20);
  expect(loudnessAt([], 2)).toBe(0);
});
