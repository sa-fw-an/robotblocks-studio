import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { MusicTuningService } from '../music/services';

/** One step of a temperament above its base pitch: its ratio, how it is written, and its size in cents. */
export type TemperamentStep = { ratio: number; ratioText: string; cents: number };

const CENTS_PER_OCTAVE = 1200;
const CENTS_PER_SEMITONE = 100;
const SEMITONES_PER_OCTAVE = 12;
const RATIO_DECIMALS = 4;
const OCTAVE_TEXT = '2/1';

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

/** The steps of the temperament shown, and the octave it repeats at, as a step above the last. */
export type ShownTemperament = { steps: readonly TemperamentStep[]; octave: TemperamentStep };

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
  'meantone-third',
  'meantone-quarter',
  'custom',
];

/** Music's name for the temperament the tool can change. */
export const CUSTOM_TEMPERAMENT = 'custom';

function centsOf(ratio: number): number {
  return CENTS_PER_OCTAVE * Math.log2(ratio);
}

/** A step from a ratio as people write it, like `3/2` or `1.5`; one that can't be read is 1/1. Music checks what is saved. */
export function writtenStep(text: string): TemperamentStep {
  const fraction = readFraction(text);
  const ratio = fraction === undefined ? 1 : fractionToNumber(fraction);
  return { ratio, ratioText: text, cents: centsOf(ratio) };
}

function decimalStep(ratio: number): TemperamentStep {
  return { ratio, ratioText: ratio.toFixed(RATIO_DECIMALS), cents: centsOf(ratio) };
}

/** A count of semitones folded into one octave, 0 to 11, below 0 included. */
export function wrapSemitone(semitone: number): number {
  return ((semitone % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

// Each fifth up the chain, folded back into the octave, lands on one of the 12 semitones.
function meantoneSteps(): TemperamentStep[] {
  const steps: TemperamentStep[] = [];
  const highestFifth = MEANTONE_LOWEST_FIFTH + SEMITONES_PER_OCTAVE;
  for (let fifths = MEANTONE_LOWEST_FIFTH; fifths < highestFifth; fifths++) {
    const unfolded = MEANTONE_FIFTH ** fifths;
    const semitone = wrapSemitone(fifths * SEMITONES_IN_FIFTH);
    steps[semitone] = decimalStep(unfolded / 2 ** Math.floor(Math.log2(unfolded)));
  }
  return steps;
}

function equalSteps(count: number): TemperamentStep[] {
  return Array.from({ length: count }, (_unused, step) => decimalStep(2 ** (step / count)));
}

/** The steps of a temperament from its base pitch up to, but not including, the octave. */
export function stepsOf(name: string, tuning: MusicTuningService): TemperamentStep[] {
  if (name === CUSTOM_TEMPERAMENT) return tuning.customTemperament().ratios.map(writtenStep);
  const written = WRITTEN_RATIOS[name];
  if (written !== undefined) return written.split(' ').map(writtenStep);
  if (name === 'meantone') return meantoneSteps();
  const count = EQUAL_STEPS[name];
  if (count !== undefined) return equalSteps(count);
  // The 1/3 and 1/4 comma meantones are tables that only music keeps.
  return (tuning.ratiosOf(name) ?? []).map(decimalStep);
}

/** The ratio a temperament repeats at, as a step above the last: the custom octave for the custom one, else 2/1. */
export function octaveOf(name: string, tuning: MusicTuningService): TemperamentStep {
  if (name === CUSTOM_TEMPERAMENT) return writtenStep(tuning.customTemperament().octave);
  return writtenStep(OCTAVE_TEXT);
}

/** How far a step is from the nearest semitone of equal temperament, in cents: below 0 is flat. */
export function centsFromEqual(cents: number): number {
  return cents - CENTS_PER_SEMITONE * Math.round(cents / CENTS_PER_SEMITONE);
}

/** The semitone of equal temperament nearest a step, counted from the base pitch. */
export function nearestSemitone(cents: number): number {
  return Math.round(cents / CENTS_PER_SEMITONE);
}
