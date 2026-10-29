import { expect, test } from 'vitest';
import { canSplit, splitNote } from '../note-edits';
import { pitchKey } from '../tool-keys';

const DOTTED_EIGHTH = { keys: [pitchKey(48)], sixteenths: 3 };

test('a note of an odd number of sixteenths does not split, since its halves would not be whole sixteenths', () => {
  expect(canSplit(DOTTED_EIGHTH)).toBe(false);
  expect(splitNote([DOTTED_EIGHTH], 0)).toEqual([DOTTED_EIGHTH]);
});
