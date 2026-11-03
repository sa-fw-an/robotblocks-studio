import { addFractions, makeFraction, multiplyFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';

function greatestCommonDivisor(first: number, second: number): number {
  return second === 0 ? first : greatestCommonDivisor(second, first % second);
}

function isPowerOfTwo(count: number): boolean {
  return Number.isInteger(Math.log2(count));
}

/** True when a note value is already in a tuplet: the bottom of its fraction has an odd part, like 1/12. */
export function isTupletValue(value: Fraction): boolean {
  return !isPowerOfTwo(value.bottom);
}

// The shortest value every note is a whole number of, like 1/8 for a quarter and an eighth.
function commonUnit(values: readonly Fraction[]): Fraction {
  const bottom = Math.max(...values.map((value) => value.bottom));
  const tops = values.map((value) => (value.top * bottom) / value.bottom);
  return makeFraction(tops.reduce(greatestCommonDivisor), bottom);
}

/** The value a `tuplet` block needs to fit these plain note values in the time of fewer: three eighths in the time of two (1/4), five sixteenths in the time of four.
 * The notes count in their shortest common value, and play in the time of the largest power of two below that count, as sheet music writes tuplets. Undefined when the count is a power of two, which needs no tuplet. */
export function tupletValueFor(values: readonly Fraction[]): Fraction | undefined {
  const total = values.reduce(addFractions, makeFraction(0, 1));
  const unit = commonUnit(values);
  const count = (total.top * unit.bottom) / (total.bottom * unit.top);
  if (isPowerOfTwo(count)) return undefined;
  const normal = 2 ** Math.floor(Math.log2(count));
  return multiplyFractions(total, makeFraction(normal, count));
}
