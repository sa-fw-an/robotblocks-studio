import { addFractions, compareFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { GraceGroup } from './services';

// An acciaccatura is crushed in quickly: each of its notes plays a 32nd note from the main note's start.
const CRUSHED_LENGTH = makeFraction(1, 32);
// Crushed notes take at most half the main note, so a short main note is still heard.
const MOST_CRUSHED = makeFraction(1, 2);
// An appoggiatura leans on the beat and takes half its main note, or two thirds of a dotted one.
const LEANING_SHARE = makeFraction(1, 2);
const DOTTED_LEANING_SHARE = makeFraction(2, 3);

function eachOf(total: Fraction, count: number): Fraction[] {
  return Array.from({ length: count }, () => multiplyFractions(total, makeFraction(1, count)));
}

function crushedLengths(mainLength: Fraction, count: number): Fraction[] {
  const most = multiplyFractions(mainLength, MOST_CRUSHED);
  const total = multiplyFractions(CRUSHED_LENGTH, makeFraction(count, 1));
  return eachOf(compareFractions(total, most) > 0 ? most : total, count);
}

// Written lengths are kept when the file gives every one and they leave the main note some time.
function writtenLengths(
  mainLength: Fraction,
  written: GraceGroup['written'],
): Fraction[] | undefined {
  const lengths = written.filter((length) => length !== undefined);
  if (lengths.length !== written.length) return undefined;
  const total = lengths.reduce(addFractions, makeFraction(0, 1));
  return compareFractions(total, mainLength) < 0 ? lengths : undefined;
}

// A dotted note's length is three of some smaller note, like 3/8 for a dotted quarter.
function leaningLengths(mainLength: Fraction, count: number): Fraction[] {
  const share = mainLength.top === 3 ? DOTTED_LEANING_SHARE : LEANING_SHARE;
  return eachOf(multiplyFractions(mainLength, share), count);
}

/** How long each grace note of a group plays, taken from the start of the main note it comes before. */
export function graceLengths(mainLength: Fraction, group: GraceGroup): Fraction[] {
  const count = group.written.length;
  if (count === 0) return [];
  if (group.isSlashed) return crushedLengths(mainLength, count);
  return writtenLengths(mainLength, group.written) ?? leaningLengths(mainLength, count);
}
