import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import { C4_SEMITONE, hertzOf } from './pitch-hertz';
import type { Temperament } from './pitch-hertz';
import { SEMITONES_PER_OCTAVE, withinOctave } from './scales';

const OCTAVE_RATIO = 2;
const FIFTH_SEMITONES = 7;
const CUSTOM_TEMPERAMENT = 'custom';

function equalRatios(stepsPerOctave: number): number[] {
  return Array.from({ length: stepsPerOctave }, (_ratio, step) => {
    return OCTAVE_RATIO ** (step / stepsPerOctave);
  });
}

// Pure ratios from small whole numbers, one for each semitone above the base pitch.
const JUST_RATIOS = [
  1,
  16 / 15,
  9 / 8,
  6 / 5,
  5 / 4,
  4 / 3,
  45 / 32,
  3 / 2,
  8 / 5,
  5 / 3,
  9 / 5,
  15 / 8,
];

// Every step is a chain of pure fifths (3/2), brought back into one octave.
const PYTHAGOREAN_RATIOS = [
  1,
  256 / 243,
  9 / 8,
  32 / 27,
  81 / 64,
  4 / 3,
  729 / 512,
  3 / 2,
  128 / 81,
  27 / 16,
  16 / 9,
  243 / 128,
];

// Quarter-comma meantone: four fifths of 5^(1/4) make a pure major third (5/4). The chain runs from E♭ to G♯.
const MEANTONE_FIFTH = 5 ** (1 / 4);
const MEANTONE_FIFTHS_BELOW_BASE = 3;

function meantoneRatios(): number[] {
  const ratios: number[] = [];
  const lowest = -MEANTONE_FIFTHS_BELOW_BASE;
  for (let fifths = lowest; fifths < lowest + SEMITONES_PER_OCTAVE; fifths++) {
    const ratio = MEANTONE_FIFTH ** fifths;
    ratios[withinOctave(fifths * FIFTH_SEMITONES)] =
      ratio / OCTAVE_RATIO ** Math.floor(Math.log2(ratio));
  }
  return ratios;
}

// The temperaments 07 §8 lists. `equal` (12 steps) is the default.
const BUILT_IN_RATIOS: Record<string, readonly number[]> = {
  equal: equalRatios(SEMITONES_PER_OCTAVE),
  just: JUST_RATIOS,
  pythagorean: PYTHAGOREAN_RATIOS,
  meantone: meantoneRatios(),
  'equal-5': equalRatios(5),
  'equal-7': equalRatios(7),
  'equal-17': equalRatios(17),
  'equal-19': equalRatios(19),
  'equal-31': equalRatios(31),
};

export const TEMPERAMENT_NAMES = [...Object.keys(BUILT_IN_RATIOS), CUSTOM_TEMPERAMENT];

/** Equal temperament, 12 steps to the octave, from C4: the default (07 §8). */
export const EQUAL_TEMPERAMENT: Temperament = {
  name: 'equal',
  ratios: equalRatios(SEMITONES_PER_OCTAVE),
  base: C4_SEMITONE,
};

function isInOrder(ratios: readonly number[]): boolean {
  return ratios.every((ratio, index) => index === 0 || ratio > (ratios[index - 1] ?? 0));
}

// The custom list is typed by people, so it is checked here (04 §6.1).
/** Reads a custom temperament like `1/1 9/8 5/4`: 1/1 first, each ratio bigger than the last, all below 2/1. */
export function readCustomRatios(text: string): number[] | undefined {
  const words = text.trim().split(/[\s,]+/);
  const fractions = words.map((word) => readFraction(word));
  const ratios = fractions.map((fraction) =>
    fraction === undefined ? 0 : fractionToNumber(fraction),
  );
  if (ratios[0] !== 1 || !isInOrder(ratios)) return undefined;
  return (ratios.at(-1) ?? OCTAVE_RATIO) < OCTAVE_RATIO ? ratios : undefined;
}

/** A temperament's step ratios: a built-in one, or the custom list. Undefined for an unknown name or an unreadable list. */
export function ratiosOf(name: string, customText: string): readonly number[] | undefined {
  if (name === CUSTOM_TEMPERAMENT) return readCustomRatios(customText);
  return BUILT_IN_RATIOS[name];
}

// A temperament with other than 12 steps plays each named pitch at its nearest step.
/** The hertz of a pitch, in semitones from C0, in a temperament that starts from its base pitch (07 §8). */
export function tunedHertz(semitone: number, temperament: Temperament, a4: number): number {
  if (temperament.name === 'equal') return hertzOf(semitone, a4);
  const stepsPerOctave = temperament.ratios.length;
  const fromBase = semitone - temperament.base;
  const step = Math.round((fromBase * stepsPerOctave) / SEMITONES_PER_OCTAVE);
  const octaves = Math.floor(step / stepsPerOctave);
  const ratio = temperament.ratios[step - octaves * stepsPerOctave] ?? 1;
  return hertzOf(temperament.base, a4) * OCTAVE_RATIO ** octaves * ratio;
}
