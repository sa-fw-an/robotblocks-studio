/** One step of a temperament above its base pitch: its ratio, how it is written, and its size in cents. */
export type TemperamentStep = { ratio: number; ratioText: string; cents: number };

const CENTS_PER_OCTAVE = 1200;
const CENTS_PER_SEMITONE = 100;
const RATIO_DECIMALS = 4;

// Just intonation and Pythagorean tuning, written as people type music's custom temperament (07 §8).
const WRITTEN_RATIOS: Record<string, string> = {
  just: '1/1 16/15 9/8 6/5 5/4 4/3 45/32 3/2 8/5 5/3 9/5 15/8',
  pythagorean: '1/1 256/243 9/8 32/27 81/64 4/3 729/512 3/2 128/81 27/16 16/9 243/128',
};
const EQUAL_STEPS: Record<string, number> = {
  equal: 12,
  'equal-5': 5,
  'equal-7': 7,
  'equal-17': 17,
  'equal-19': 19,
  'equal-31': 31,
};
// Quarter-comma meantone: each fifth is the fourth root of 5, so four fifths make a pure major third.
const MEANTONE_FIFTH = 5 ** (1 / 4);
// The chain of fifths runs from E♭ (3 below C) to G♯ (8 above), as music's meantone does.
const MEANTONE_LOWEST_FIFTH = -3;
const SEMITONES_IN_FIFTH = 7;

/** The temperaments the tool shows, by music's names, so `set-temperament` takes them as they are. */
export const TEMPERAMENT_NAMES = [
  'equal',
  'just',
  'pythagorean',
  'meantone',
  'equal-5',
  'equal-7',
  'equal-17',
  'equal-19',
  'equal-31',
];

function centsOf(ratio: number): number {
  return CENTS_PER_OCTAVE * Math.log2(ratio);
}

function readRatio(text: string): number {
  const [top, bottom] = text.split('/').map(Number);
  return (top ?? 1) / (bottom ?? 1);
}

function decimalStep(ratio: number): TemperamentStep {
  return { ratio, ratioText: ratio.toFixed(RATIO_DECIMALS), cents: centsOf(ratio) };
}

// Each fifth up the chain, folded back into the octave, lands on one of the 12 semitones.
function meantoneSteps(): TemperamentStep[] {
  const steps: TemperamentStep[] = [];
  for (let fifths = MEANTONE_LOWEST_FIFTH; fifths < MEANTONE_LOWEST_FIFTH + 12; fifths++) {
    const unfolded = MEANTONE_FIFTH ** fifths;
    const semitone = (((fifths * SEMITONES_IN_FIFTH) % 12) + 12) % 12;
    steps[semitone] = decimalStep(unfolded / 2 ** Math.floor(Math.log2(unfolded)));
  }
  return steps;
}

/** The steps of a temperament from its base pitch up to, but not including, the octave. */
export function stepsOf(name: string): TemperamentStep[] {
  const written = WRITTEN_RATIOS[name];
  if (written !== undefined) {
    return written.split(' ').map((text) => ({
      ratio: readRatio(text),
      ratioText: text,
      cents: centsOf(readRatio(text)),
    }));
  }
  if (name === 'meantone') return meantoneSteps();
  const count = EQUAL_STEPS[name] ?? EQUAL_STEPS.equal ?? 12;
  return Array.from({ length: count }, (_unused, step) => decimalStep(2 ** (step / count)));
}

/** How far a step is from the nearest semitone of equal temperament, in cents: below 0 is flat. */
export function centsFromEqual(cents: number): number {
  return cents - CENTS_PER_SEMITONE * Math.round(cents / CENTS_PER_SEMITONE);
}

/** The semitone of equal temperament nearest a step, counted from the base pitch. */
export function nearestSemitone(cents: number): number {
  return Math.round(cents / CENTS_PER_SEMITONE);
}
