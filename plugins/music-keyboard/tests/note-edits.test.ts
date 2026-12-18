import { expect, test } from 'vitest';
import { addCopyAfter, canSplit, splitNote } from '../note-edits';
import { pitchKey } from '../tool-keys';

const DOTTED_EIGHTH = { keys: [pitchKey(48)], sixteenths: 3 };

test('a note of an odd number of sixteenths does not split, since its halves would not be whole sixteenths', () => {
  expect(canSplit(DOTTED_EIGHTH)).toBe(false);
  expect(splitNote([DOTTED_EIGHTH], 0)).toEqual([DOTTED_EIGHTH]);
});

test('adding a note puts a copy of it just after it', () => {
  const rest = { keys: [], sixteenths: 2 };

  expect(addCopyAfter([DOTTED_EIGHTH, rest], 0)).toEqual([DOTTED_EIGHTH, DOTTED_EIGHTH, rest]);
});
