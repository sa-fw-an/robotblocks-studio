import { exactFraction, fractionToNumber, readFraction } from '@rbs/plugin-api';
import { INTERVAL_TEMPERAMENTS } from './interval-temperaments';
import type { Temperament } from './pitch-hertz';
import { FIFTH_SEMITONES, OCTAVE_RATIO, SEMITONES_PER_OCTAVE, withinOctave } from './scales';

/** The name of the temperament made from the custom ratios setting. */
export const CUSTOM_TEMPERAMENT = 'custom';

function equalRatios(stepsPerOctave: number): number[] {
  return Array.from({ length: stepsPerOctave }, (_ratio, step) => {
    return OCTAVE_RATIO ** (step / stepsPerOctave);
  });
}

// Our own quarter-comma meantone, 12 notes: four fifths of 5^(1/4) make a pure major third (5/4). The chain runs from E♭ to G♯.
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

// The temperaments we offer, with two meantones. `equal` (12 steps) is the default.
const BUILT_IN_RATIOS: Record<string, readonly number[]> = {
  equal: equalRatios(SEMITONES_PER_OCTAVE),
  just: INTERVAL_TEMPERAMENTS.just?.ratios ?? [],
  pythagorean: INTERVAL_TEMPERAMENTS.pythagorean?.ratios ?? [],
  meantone: meantoneRatios(),
  'equal-5': equalRatios(5),
  'equal-7': equalRatios(7),
  'equal-17': equalRatios(17),
  'equal-19': equalRatios(19),
  'equal-31': equalRatios(31),
  'meantone-third': INTERVAL_TEMPERAMENTS['meantone-third']?.ratios ?? [],
  'meantone-quarter': INTERVAL_TEMPERAMENTS['meantone-quarter']?.ratios ?? [],
};

export const TEMPERAMENT_NAMES = [...Object.keys(BUILT_IN_RATIOS), CUSTOM_TEMPERAMENT];

/** Equal temperament, 12 steps to the octave, from C4: the default. */
export const EQUAL_TEMPERAMENT: Temperament = {
  name: 'equal',
  ratios: equalRatios(SEMITONES_PER_OCTAVE),
  octaveRatio: OCTAVE_RATIO,
  base: { name: 'C', octave: 4 },
};

function isInOrder(ratios: readonly number[]): boolean {
  return ratios.every((ratio, index) => index === 0 || ratio > (ratios[index - 1] ?? 0));
}

/** The custom temperament as its two settings save it, as people write them: the step ratios, and the octave. */
export type CustomTemperamentText = { ratios: string; octave: string };

function readRatio(word: string): number | undefined {
  const fraction = readFraction(word);
  return fraction === undefined ? undefined : fractionToNumber(fraction);
}

/** The ratio the custom temperament repeats at, the octave space: above 1/1, like `2/1` or `3/1`. Undefined when it can't be read. */
export function readCustomOctave(text: string): number | undefined {
  const ratio = readRatio(text);
  return ratio !== undefined && ratio > 1 ? ratio : undefined;
}

// Every pitch reads the custom temperament, so the last list read is kept until its text changes.
let lastRead: { custom: CustomTemperamentText; ratios: readonly number[] | undefined } | undefined;

/** Reads a custom list of ratios. People type it, so it is checked here: 1/1 first, each ratio bigger than the last, all below the custom octave. */
export function readCustomRatios(custom: CustomTemperamentText): readonly number[] | undefined {
  if (lastRead !== undefined && isSameText(lastRead.custom, custom)) return lastRead.ratios;
  const ratios = checkCustomRatios(custom);
  lastRead = { custom, ratios };
  return ratios;
}

function isSameText(first: CustomTemperamentText, second: CustomTemperamentText): boolean {
  return first.ratios === second.ratios && first.octave === second.octave;
}

/** Reads a typed list of ratios, like `1/1 9/8 5/4`: 1/1 first, each one bigger than the last. Undefined when it can't be read. */
export function readRatioList(text: string): number[] | undefined {
  const words = text.trim().split(/[\s,]+/);
  const ratios = words.map((word) => readRatio(word) ?? 0);
  return ratios[0] === 1 && isInOrder(ratios) ? ratios : undefined;
}

function checkCustomRatios(custom: CustomTemperamentText): number[] | undefined {
  const octave = readCustomOctave(custom.octave);
  const ratios = readRatioList(custom.ratios);
  if (octave === undefined || ratios === undefined) return undefined;
  return (ratios.at(-1) ?? octave) < octave ? ratios : undefined;
}

/** A temperament's step ratios: a built-in one, or the custom list. Undefined for an unknown name or an unreadable list. */
export function ratiosOf(
  name: string,
  custom: CustomTemperamentText,
): readonly number[] | undefined {
  if (name === CUSTOM_TEMPERAMENT) return readCustomRatios(custom);
  return BUILT_IN_RATIOS[name];
}

/** A built-in temperament's step ratios as fractions, like `3/2`, when every step is one. Undefined when any step isn't. */
export function writtenRatiosOf(name: string): string[] | undefined {
  const written: string[] = [];
  for (const ratio of BUILT_IN_RATIOS[name] ?? []) {
    const fraction = exactFraction(ratio);
    if (fraction === undefined) return undefined;
    written.push(`${fraction.top}/${fraction.bottom}`);
  }
  return written.length === 0 ? undefined : written;
}

/** The ratio a temperament repeats at: the custom octave for the custom one, else 2/1. */
export function octaveRatioOf(name: string, custom: CustomTemperamentText): number {
  if (name !== CUSTOM_TEMPERAMENT) return OCTAVE_RATIO;
  return readCustomOctave(custom.octave) ?? OCTAVE_RATIO;
}
