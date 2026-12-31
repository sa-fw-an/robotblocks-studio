import type { ProjectSlotValue } from './project';
import type { Value } from './values';

/** An exact fraction, like 1/3: a whole-number top and bottom, always reduced, so it never rounds. */
export type Fraction = { readonly top: number; readonly bottom: number };

const LARGEST_PART = 1_000_000_000;
const ROUNDING_STEPS = 100_000; // round to the nearest 1/100,000
const LARGEST_BOTTOM_FROM_NUMBER = 10_000;
const LARGEST_READ_PART = 1e300; // small enough that rounding can still multiply it

const WHOLE_OR_DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;
const HUGE_WHOLE = /^-?\d(?:\.\d+)?e\+\d+$/; // how JavaScript writes a very long whole number, like 1e+25
const PLAIN_OR_MIXED = /^(-?)(?:(\d+)\s+)?(\d+)\/(\d+)$/;

/** The biggest whole number that divides both numbers with nothing left over, like 4 for 8 and 12. */
export function greatestCommonDivisor(first: number, second: number): number {
  let larger = Math.abs(first);
  let smaller = Math.abs(second);
  while (smaller !== 0) {
    const remainder = larger % smaller;
    larger = smaller;
    smaller = remainder;
  }
  return larger;
}

function reduce(top: number, bottom: number): Fraction {
  if (top === 0) return { top: 0, bottom: 1 };
  const sign = bottom < 0 ? -1 : 1;
  const divisor = greatestCommonDivisor(top, bottom);
  return { top: (sign * top) / divisor, bottom: (sign * bottom) / divisor };
}

/** Makes a reduced fraction from a whole-number top and bottom. A bottom of 0 is a bug and throws. */
export function makeFraction(top: number, bottom: number): Fraction {
  if (!Number.isInteger(top) || !Number.isInteger(bottom)) {
    throw new Error(`A fraction needs whole numbers, but got ${top}/${bottom}`);
  }
  if (bottom === 0) throw new Error(`A fraction can't have 0 as its bottom: ${top}/0`);
  const reduced = reduce(top, bottom);
  if (Math.abs(reduced.top) <= LARGEST_PART && reduced.bottom <= LARGEST_PART) return reduced;
  const value = top / bottom;
  // Past here every number is whole already, and multiplying a huge one could go past the biggest number there is.
  if (Math.abs(value) > Number.MAX_SAFE_INTEGER) return { top: value, bottom: 1 };
  return reduce(Math.round(value * ROUNDING_STEPS), ROUNDING_STEPS);
}

/** Turns any number into the nearest fraction with a bottom of at most 10,000. */
export function fractionFromNumber(value: number): Fraction {
  if (!Number.isFinite(value)) throw new Error(`${value} can't be made into a fraction`);
  let bestTop = Math.round(value);
  let bestBottom = 1;
  for (let bottom = 1; bottom <= LARGEST_BOTTOM_FROM_NUMBER; bottom++) {
    const top = Math.round(value * bottom);
    if (Math.abs(value - top / bottom) < Math.abs(value - bestTop / bestBottom)) {
      bestTop = top;
      bestBottom = bottom;
    }
    if (top / bottom === value) break;
  }
  return makeFraction(bestTop, bestBottom);
}

/** The fraction with a bottom of at most 10,000 that equals this number exactly, if there is one. */
export function exactFraction(value: number): Fraction | undefined {
  if (!Number.isFinite(value) || Math.abs(value) > LARGEST_PART) return undefined;
  for (let bottom = 1; bottom <= LARGEST_BOTTOM_FROM_NUMBER; bottom++) {
    const top = Math.round(value * bottom);
    if (top / bottom === value) return makeFraction(top, bottom);
  }
  return undefined;
}

/** A fraction slot's value as a fraction: a plain number becomes its nearest fraction, for exact timing. */
export function nearestFraction(value: Fraction | number): Fraction {
  return typeof value === 'number' ? fractionFromNumber(value) : value;
}

/** Gives the fraction as a normal number, which may round. */
export function fractionToNumber(fraction: Fraction): number {
  return fraction.top / fraction.bottom;
}

// Typed text can have hundreds of digits, more than a number holds.
function fractionInRange(top: number, bottom: number): Fraction | undefined {
  if (Math.abs(top) > LARGEST_READ_PART || bottom > LARGEST_READ_PART) return undefined;
  return makeFraction(top, bottom);
}

function readDecimal(text: string): Fraction | undefined {
  if (HUGE_WHOLE.test(text)) return fractionInRange(Number(text), 1);
  const match = WHOLE_OR_DECIMAL.exec(text);
  if (!match) return undefined;
  const [, minus = '', whole = '', digits = ''] = match;
  return fractionInRange(Number(minus + whole + digits), 10 ** digits.length);
}

function readPlainOrMixed(text: string): Fraction | undefined {
  const match = PLAIN_OR_MIXED.exec(text);
  if (!match) return undefined;
  const [, minus = '', whole = '0', top = '', bottom = ''] = match;
  if (Number(bottom) === 0) return undefined;
  const sign = minus === '-' ? -1 : 1;
  return fractionInRange(sign * (Number(whole) * Number(bottom) + Number(top)), Number(bottom));
}

/** Reads text like `3`, `-2.5`, `1/4` or `1 1/2` exactly. Gives undefined if it doesn't read as a number. */
export function readFraction(text: string): Fraction | undefined {
  const trimmed = text.trim();
  return readDecimal(trimmed) ?? readPlainOrMixed(trimmed);
}

/** Writes the fraction as text, like `1/3`, or `3` when it is whole. This is how project files save it. */
export function fractionToText(fraction: Fraction): string {
  if (fraction.bottom === 1) return String(fraction.top);
  return `${fraction.top}/${fraction.bottom}`;
}

/** Reads a saved fraction slot, like `0.5` or `'3/8'`. Undefined for anything else, like a plugged block. */
export function readFractionSlot(slot: ProjectSlotValue | undefined): Fraction | undefined {
  if (typeof slot === 'number' && Number.isFinite(slot)) return fractionFromNumber(slot);
  return typeof slot === 'string' ? readFraction(slot) : undefined;
}

/** The fraction as a fraction slot saves it: a whole one as a number, any other as text like `3/8`. */
export function fractionSlotValue(fraction: Fraction): number | string {
  return fraction.bottom === 1 ? fraction.top : fractionToText(fraction);
}

/** Tells whether a running value is an exact fraction. */
export function isFraction(value: Value): value is Fraction {
  if (typeof value !== 'object') return false;
  return typeof value.top === 'number' && typeof value.bottom === 'number';
}

/** Adds two fractions exactly. */
export function addFractions(left: Fraction, right: Fraction): Fraction {
  return makeFraction(
    left.top * right.bottom + right.top * left.bottom,
    left.bottom * right.bottom,
  );
}

/** Takes the right fraction away from the left one, exactly. */
export function subtractFractions(left: Fraction, right: Fraction): Fraction {
  return makeFraction(
    left.top * right.bottom - right.top * left.bottom,
    left.bottom * right.bottom,
  );
}

/** Multiplies two fractions exactly. */
export function multiplyFractions(left: Fraction, right: Fraction): Fraction {
  return makeFraction(left.top * right.top, left.bottom * right.bottom);
}

/** Divides the left fraction by the right one, exactly. Dividing by 0 is a bug and throws. */
export function divideFractions(left: Fraction, right: Fraction): Fraction {
  return makeFraction(left.top * right.bottom, left.bottom * right.top);
}

/** Compares two fractions exactly: negative when the left is smaller, 0 when equal, positive when larger. Works as a sort order. */
export function compareFractions(left: Fraction, right: Fraction): number {
  return left.top * right.bottom - right.top * left.bottom;
}
