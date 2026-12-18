// The "ratio repeated" change: stack one ratio again and again, like 3/2 to build a scale of fifths.
import { readFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { ratioOfCents, writeRatio } from './custom-ratios';
import type { StepCents } from './custom-ratios';

const CENTS_PER_OCTAVE = 1200;
// Two steps this close, in cents, count as the same step.
const SAME_CENTS = 0.001;
// A fraction with a part bigger than this is written as a decimal instead, so it stays readable.
const LARGEST_PART = 1_000_000;

/** How many times a ratio may be stacked. */
export const MOST_TIMES = 56;

function greatestDivisor(first: number, second: number): number {
  return second === 0 ? first : greatestDivisor(second, first % second);
}

// The fraction raised to a power, folded into one octave of 2/1 by halving or doubling, in lowest terms.
function foldedPower({ top, bottom }: Fraction, times: number): string | undefined {
  let up = top ** times;
  let down = bottom ** times;
  if (up > Number.MAX_SAFE_INTEGER / 2 || down > Number.MAX_SAFE_INTEGER / 2) return undefined;
  while (up >= 2 * down) down *= 2;
  while (up < down) up *= 2;
  const divisor = greatestDivisor(up, down);
  if (up / divisor > LARGEST_PART || down / divisor > LARGEST_PART) return undefined;
  return `${String(up / divisor)}/${String(down / divisor)}`;
}

// One stacked step, folded into the octave: an exact fraction when the octave is 2/1 and it stays small, else a decimal.
function stackedStep(ratio: Fraction, octaveCents: number, times: number) {
  const ratioCents = CENTS_PER_OCTAVE * Math.log2(ratio.top / ratio.bottom);
  const cents = (ratioCents * times) % octaveCents;
  const isOctaveTwo = Math.abs(octaveCents - CENTS_PER_OCTAVE) < SAME_CENTS;
  const exact = isOctaveTwo ? foldedPower(ratio, times) : undefined;
  return { text: exact ?? writeRatio(ratioOfCents(cents)), cents };
}

/** The ratio typed, when it is above 1/1 and below the octave, so stacking it climbs. */
export function readStackRatio(typed: string, octaveCents: number): Fraction | undefined {
  const ratio = readFraction(typed);
  if (ratio === undefined || ratio.top <= ratio.bottom) return undefined;
  return CENTS_PER_OCTAVE * Math.log2(ratio.top / ratio.bottom) < octaveCents ? ratio : undefined;
}

/** The list with the ratio stacked `times` times added, each folded into the octave, steps already there kept. */
export function withStackedRatio(
  ratios: readonly string[],
  cents: StepCents,
  ratio: Fraction,
  times: number,
): string[] {
  const steps = ratios.map((text, place) => ({ text, cents: cents.steps[place] ?? 0 }));
  for (let time = 1; time <= times; time++) {
    const step = stackedStep(ratio, cents.octave, time);
    const isThere = steps.some((found) => Math.abs(found.cents - step.cents) < SAME_CENTS);
    if (!isThere) steps.push(step);
  }
  return steps.sort((first, second) => first.cents - second.cents).map((step) => step.text);
}
