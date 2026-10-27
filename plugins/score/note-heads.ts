import { makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** One note head's value and dots, and how long it lasts written that way. */
export type NoteHead = { value: Fraction; dots: number; length: Fraction };

const DOTTED = makeFraction(3, 2);

/** True when `first` is less than `second`. */
export function isLess(first: Fraction, second: Fraction): boolean {
  return first.top * second.bottom < second.top * first.bottom;
}

/** True for 1, 1/2, 1/4 and so on: lengths one plain note head can show. */
export function isPowerOfTwoValue(length: Fraction): boolean {
  return length.top === 1 && Number.isInteger(Math.log2(length.bottom));
}

// The longest plain value, a whole note at most, that still fits.
function longestValueIn(length: Fraction): Fraction {
  let bottom = 1;
  while (isLess(length, makeFraction(1, bottom))) bottom *= 2;
  return makeFraction(1, bottom);
}

/** Splits a length whose bottom is a power of two into note heads to be tied, longest first, each with at most one dot. */
export function noteHeadsFor(length: Fraction): NoteHead[] {
  const heads: NoteHead[] = [];
  let left = length;
  while (left.top > 0) {
    const value = longestValueIn(left);
    const dotted = multiplyFractions(value, DOTTED);
    const head = isLess(left, dotted)
      ? { value, dots: 0, length: value }
      : { value, dots: 1, length: dotted };
    heads.push(head);
    left = subtractFractions(left, head.length);
  }
  return heads;
}
