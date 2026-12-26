import { expect, test } from 'vitest';
import { roundToKeys } from '../listen/round-to-keys';
import { steadyOffset } from '../listen/steady-offset';

function keysOf(pitches: readonly number[]): number[] {
  const notes = pitches.map((pitch, index) => ({ start: index, end: index + 0.9, pitch }));
  return roundToKeys(notes).map(({ semitone }) => semitone);
}

test('the offset is how far the pitches sit from the keys, whichever keys they are', () => {
  const pitches = [48.2, 55.2, 57.2].map((semitone) => ({ semitone, weight: 1 }));

  expect(steadyOffset(pitches)).toBeCloseTo(0.2);
});

test('a pitch almost between two keys goes to the one in the scale of the tune', () => {
  // A C major scale, with an E sung so flat that E flat is as close.
  expect(keysOf([48, 50, 51.55, 53, 55, 57, 59, 60])).toEqual([48, 50, 52, 53, 55, 57, 59, 60]);
});

test('a note clearly outside the scale stays: a tune may have one', () => {
  expect(keysOf([48, 50, 52, 54, 55, 57, 59, 60, 53, 48])).toContain(54);
});
