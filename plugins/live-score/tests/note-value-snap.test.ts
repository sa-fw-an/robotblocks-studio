import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { nextNoteValue, snapNoteValue } from '../note-value-snap';

test('a length snaps to the nearest of 1, 1/2, 1/4, 1/8, 1/16 and 1/32', () => {
  expect(snapNoteValue(0.3)).toEqual(makeFraction(1, 4));
  expect(snapNoteValue(0.4)).toEqual(makeFraction(1, 2));
  expect(snapNoteValue(3)).toEqual(makeFraction(1, 1));
  expect(snapNoteValue(-1)).toEqual(makeFraction(1, 32));
});

test('the next longer or shorter value skips past a dotted value, and stops at the ends', () => {
  expect(nextNoteValue(0.375, 1)).toEqual(makeFraction(1, 2));
  expect(nextNoteValue(0.375, -1)).toEqual(makeFraction(1, 4));
  expect(nextNoteValue(1, 1)).toBeUndefined();
  expect(nextNoteValue(1 / 32, -1)).toBeUndefined();
});
