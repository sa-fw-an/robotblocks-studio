import { fractionToNumber, makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

// A length changed on the score snaps to one of these, longest first: 1, 1/2 … 1/32 (11 §6.4).
const SNAP_VALUES = [1, 2, 4, 8, 16, 32].map((bottom) => makeFraction(1, bottom));
const SHORTEST_VALUE = makeFraction(1, 32);

/** The snap value nearest to a note value, measured as a musician hears it: halving is one step. Nothing or less is the shortest. */
export function snapNoteValue(value: number): Fraction {
  if (value <= 0) return SHORTEST_VALUE;
  const distance = (snap: Fraction) => Math.abs(Math.log2(fractionToNumber(snap) / value));
  return SNAP_VALUES.reduce((nearest, snap) =>
    distance(snap) < distance(nearest) ? snap : nearest,
  );
}

/** The next snap value longer (1) or shorter (-1) than a note value; undefined past 1 or 1/32. */
export function nextNoteValue(value: number, direction: 1 | -1): Fraction | undefined {
  if (direction === 1) return SNAP_VALUES.findLast((snap) => fractionToNumber(snap) > value);
  return SNAP_VALUES.find((snap) => fractionToNumber(snap) < value);
}
