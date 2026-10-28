// Changes to the custom temperament's written ratios, each giving a new list. Music checks the list when it is saved.

const CENTS_PER_OCTAVE = 1200;
// Six decimals keep a ratio typed in cents within a thousandth of a cent.
const SAVED_DECIMALS = 6;

function ratioOfCents(cents: number): number {
  return 2 ** (cents / CENTS_PER_OCTAVE);
}

/** A ratio worked out from cents, written as the custom list saves it. */
export function writeRatio(ratio: number): string {
  return String(Number(ratio.toFixed(SAVED_DECIMALS)));
}

/** The list with one step's ratio written anew, as typed. */
export function withRatio(ratios: readonly string[], step: number, typed: string): string[] {
  return ratios.with(step, typed.trim());
}

/** The list with one step moved to this many cents above the base pitch. */
export function withCents(ratios: readonly string[], step: number, cents: number): string[] {
  return ratios.with(step, writeRatio(ratioOfCents(cents)));
}

// The gap above a step, in cents, up to the next step, or to the octave after the last one.
function gapAfter(cents: readonly number[], step: number): number {
  return (cents[step + 1] ?? CENTS_PER_OCTAVE) - (cents[step] ?? 0);
}

// With no step picked, v3 adds one in the widest gap.
function widestGapStep(cents: readonly number[]): number {
  let widest = 0;
  for (let step = 1; step < cents.length; step++) {
    if (gapAfter(cents, step) > gapAfter(cents, widest)) widest = step;
  }
  return widest;
}

/** The list with a new step after the picked one, or in the widest gap when none is picked. */
export function withStepAdded(
  ratios: readonly string[],
  cents: readonly number[],
  picked: number | undefined,
): { ratios: string[]; added: number } {
  // v3 adds the step halfway, in cents, across the gap.
  const after = picked ?? widestGapStep(cents);
  const added = after + 1;
  const halfway = (cents[after] ?? 0) + gapAfter(cents, after) / 2;
  const ratio = writeRatio(ratioOfCents(halfway));
  return { ratios: ratios.toSpliced(added, 0, ratio), added };
}

/** The list without one step. */
export function withoutStep(ratios: readonly string[], step: number): string[] {
  return ratios.toSpliced(step, 1);
}
