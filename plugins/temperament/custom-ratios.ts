// Changes to the custom temperament's written ratios, each giving a new list. Music checks the list when it is saved.

export const CENTS_PER_OCTAVE = 1200;
// Six decimals keep a ratio typed in cents within a thousandth of a cent.
const SAVED_DECIMALS = 6;

/** The ratio this many cents above the base pitch makes. */
export function ratioOfCents(cents: number): number {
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

/** Each step's cents above the base pitch, and the octave's, where the custom temperament repeats. */
export type StepCents = { steps: readonly number[]; octave: number };

// The gap above a step, in cents, up to the next step, or to the octave after the last one.
function gapAfter(cents: StepCents, step: number): number {
  return (cents.steps[step + 1] ?? cents.octave) - (cents.steps[step] ?? 0);
}

// With no step picked, a new step goes in the widest gap.
function widestGapStep(cents: StepCents): number {
  let widest = 0;
  for (let step = 1; step < cents.steps.length; step++) {
    if (gapAfter(cents, step) > gapAfter(cents, widest)) widest = step;
  }
  return widest;
}

/** The list with a new step after the picked one, or in the widest gap when none is picked. */
export function withStepAdded(
  ratios: readonly string[],
  cents: StepCents,
  picked: number | undefined,
): { ratios: string[]; added: number } {
  // The step goes halfway, in cents, across the gap.
  const after = picked ?? widestGapStep(cents);
  const added = after + 1;
  const halfway = (cents.steps[after] ?? 0) + gapAfter(cents, after) / 2;
  const ratio = writeRatio(ratioOfCents(halfway));
  return { ratios: ratios.toSpliced(added, 0, ratio), added };
}

/** Which steps the equal-division edit divides: from one step to another (the octave is the step after the last), into this many. */
export type EqualDivision = { from: number; to: number; divisions: number };

// From a step to itself makes a fresh equal temperament of the whole octave.
function equalOctave(divisions: number, octaveCents: number): string[] {
  const above = Array.from({ length: divisions - 1 }, (_unused, step) =>
    writeRatio(ratioOfCents(((step + 1) * octaveCents) / divisions)),
  );
  return ['1/1', ...above];
}

/** The list with the steps between two steps replaced by equal steps in cents, or a fresh equal octave. */
export function withEqualDivisions(
  ratios: readonly string[],
  cents: StepCents,
  { from, to, divisions }: EqualDivision,
): string[] {
  if (from === to) return equalOctave(divisions, cents.octave);
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const lowCents = cents.steps[low] ?? 0;
  const gap = (cents.steps[high] ?? cents.octave) - lowCents;
  const between = Array.from({ length: divisions - 1 }, (_unused, step) =>
    writeRatio(ratioOfCents(lowCents + (gap * (step + 1)) / divisions)),
  );
  return [...ratios.slice(0, low + 1), ...between, ...ratios.slice(high)];
}

/** The list for a new octave, each step keeping its share of the octave in cents. */
export function withOctave(
  ratios: readonly string[],
  cents: StepCents,
  octaveCents: number,
): string[] {
  return ratios.map((ratio, step) => {
    if (step === 0) return ratio;
    const share = (cents.steps[step] ?? 0) / cents.octave;
    return writeRatio(ratioOfCents(share * octaveCents));
  });
}

/** The list without one step. */
export function withoutStep(ratios: readonly string[], step: number): string[] {
  return ratios.toSpliced(step, 1);
}
