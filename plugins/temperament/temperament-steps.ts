import { fractionToNumber, readFraction } from '@rbs/plugin-api';
import type { MusicTuningService } from '../music/services';
import { CENTS_PER_OCTAVE } from './custom-ratios';

/** One step of a temperament above its base pitch: its ratio, how it is written, and its size in cents. */
export type TemperamentStep = { ratio: number; ratioText: string; cents: number };

const CENTS_PER_SEMITONE = 100;
const SEMITONES_PER_OCTAVE = 12;
const RATIO_DECIMALS = 4;
const OCTAVE_TEXT = '2/1';

/** The steps of the temperament shown, and the octave it repeats at, as a step above the last. */
export type ShownTemperament = { steps: readonly TemperamentStep[]; octave: TemperamentStep };

/** Music's name for the temperament the tool can change. */
export const CUSTOM_TEMPERAMENT = 'custom';

/** The size of a ratio in cents. */
export function centsOf(ratio: number): number {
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

/** Whether the tool can change this temperament: the custom one, or one of the project's named ones. */
export function isEditable(name: string, tuning: MusicTuningService): boolean {
  return name === CUSTOM_TEMPERAMENT || tuning.namedTemperaments().includes(name);
}

/** The steps of a temperament from its base pitch up to, but not including, the octave. */
export function stepsOf(name: string, tuning: MusicTuningService): TemperamentStep[] {
  if (isEditable(name, tuning)) return tuning.customTemperament(name).ratios.map(writtenStep);
  const written = tuning.writtenRatiosOf(name);
  if (written !== undefined) return written.map(writtenStep);
  return (tuning.ratiosOf(name) ?? []).map(decimalStep);
}

/** The ratio a temperament repeats at, as a step above the last: its own octave for one the tool can change, else 2/1. */
export function octaveOf(name: string, tuning: MusicTuningService): TemperamentStep {
  if (isEditable(name, tuning)) return writtenStep(tuning.customTemperament(name).octave);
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
