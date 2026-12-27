import {
  addFractions,
  compareFractions,
  makeFraction,
  multiplyFractions,
  subtractFractions,
} from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

/** One note head's value and dots, and how long it lasts written that way. */
export type NoteHead = { value: Fraction; dots: number; length: Fraction };

const DOTTED = makeFraction(3, 2);
// Nobody hears less than 1/1,048,576 of a whole note. A length that never splits evenly, like 6/7, stops here.
const SHORTEST_BOTTOM = 2 ** 20;
const SHORTEST = makeFraction(1, SHORTEST_BOTTOM);

/** True for 1, 1/2, 1/4 and so on: lengths one plain note head can show. */
export function isPowerOfTwoValue(length: Fraction): boolean {
  return length.top === 1 && Number.isInteger(Math.log2(length.bottom));
}

// The longest plain value, a whole note at most, that still fits.
function longestValueIn(length: Fraction): Fraction {
  let bottom = 1;
  while (bottom < SHORTEST_BOTTOM && compareFractions(length, makeFraction(1, bottom)) < 0) {
    bottom *= 2;
  }
  return makeFraction(1, bottom);
}

// True while there is something left to write. A first head is always written, however short.
function isMoreToWrite(left: Fraction, heads: readonly NoteHead[]): boolean {
  return left.top > 0 && (heads.length === 0 || compareFractions(left, SHORTEST) >= 0);
}

function isMultipleOf(place: Fraction, value: Fraction): boolean {
  return (place.top * value.bottom) % (place.bottom * value.top) === 0;
}

// A place after a tuplet, like 1/12, is on no beat, so no value could line up with it.
function isOnGrid(place: Fraction): boolean {
  return Number.isInteger(Math.log2(place.bottom));
}

// A rest never hides a beat (Gould, "Behind Bars"): 4/4 beats 2 to 4 are a quarter and a half rest.
/** Splits a rest that starts `start` into its bar into plain rests, each starting on a multiple of its own value where it can, with no dots. */
export function restHeadsFor(start: Fraction, length: Fraction): NoteHead[] {
  const heads: NoteHead[] = [];
  let place = start;
  let left = length;
  while (isMoreToWrite(left, heads)) {
    let value = longestValueIn(left);
    while (isOnGrid(place) && value.bottom < SHORTEST_BOTTOM && !isMultipleOf(place, value)) {
      value = makeFraction(1, value.bottom * 2);
    }
    heads.push({ value, dots: 0, length: value });
    place = addFractions(place, value);
    left = subtractFractions(left, value);
  }
  return heads;
}

/** Splits a length whose bottom is a power of two into note heads to be tied, longest first, each with at most one dot. */
export function noteHeadsFor(length: Fraction): NoteHead[] {
  const heads: NoteHead[] = [];
  let left = length;
  while (isMoreToWrite(left, heads)) {
    const value = longestValueIn(left);
    const dotted = multiplyFractions(value, DOTTED);
    const head =
      compareFractions(left, dotted) < 0
        ? { value, dots: 0, length: value }
        : { value, dots: 1, length: dotted };
    heads.push(head);
    left = subtractFractions(left, head.length);
  }
  return heads;
}
