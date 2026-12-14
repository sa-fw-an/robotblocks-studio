import { edoPitchAt, edoStepsPerOctave } from './edo-steps';
import type { MusicThreadMemory } from './memory';
import { C4_SEMITONE, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';
import { CUSTOM_TEMPERAMENT } from './temperaments';
import { edoStepsOfPitch, stepHertz, stepOfHertz, stepOfSemitone, tunedHertz } from './tuned-hertz';

/** The semitone (from C0) a pitch number names outside an equal temperament like `equal-19`: that many above pitch number 0. */
export function semitoneOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  return (semitoneOf(thread.pitchNumberZero, tuning) ?? C4_SEMITONE) + pitchNumber;
}

/** The pitch a pitch number names in an equal temperament like `equal-19`: that many of its steps above pitch number 0. */
export function edoPitchOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
  stepsPerOctave: number,
): PitchValue {
  const steps = edoStepsOfPitch(thread.pitchNumberZero, tuning, stepsPerOctave) + pitchNumber;
  return edoPitchAt(steps, 'solfege', tuning, stepsPerOctave);
}

/** The steps in one octave of the custom temperament when they are not 12. Undefined for every other temperament. */
export function customStepsPerOctave(tuning: Tuning): number | undefined {
  const { name, ratios } = tuning.temperament;
  if (name !== CUSTOM_TEMPERAMENT || ratios.length === SEMITONES_PER_OCTAVE) return undefined;
  return ratios.length;
}

function customStepOfZero(thread: MusicThreadMemory, tuning: Tuning): number {
  return stepOfSemitone(semitoneOfNumber(0, thread, tuning), tuning);
}

// The custom temperament's steps have no names, so a pitch number there is the step's own hertz.
/** The hertz a pitch number plays at in a custom temperament of other than 12 steps: that many steps above pitch number 0. */
export function customHertzOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  return stepHertz(customStepOfZero(thread, tuning) + pitchNumber, tuning);
}

/** The octave of a pitch number in a custom temperament of other than 12 steps: one more for each octave of steps above the base pitch. */
export function customOctaveOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  const step = customStepOfZero(thread, tuning) + pitchNumber;
  return tuning.temperament.base.octave + Math.floor(step / tuning.temperament.ratios.length);
}

/** Some hertz as a pitch number of this thread in a custom temperament of other than 12 steps: its nearest step above pitch number 0. */
export function customNumberOfHertz(hz: number, thread: MusicThreadMemory, tuning: Tuning): number {
  return stepOfHertz(hz, tuning) - customStepOfZero(thread, tuning);
}

/** A pitch as a pitch number of this thread: semitones above its pitch number 0, or steps in an equal temperament like
 * `equal-19` or a custom temperament of other than 12 steps. */
export function pitchNumberOf(
  pitch: PitchValue,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  if (customStepsPerOctave(tuning) !== undefined) {
    return customNumberOfHertz(tunedHertz(pitch, tuning), thread, tuning);
  }
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave === undefined) {
    return (semitoneOf(pitch, tuning) ?? 0) - semitoneOfNumber(0, thread, tuning);
  }
  const zeroSteps = edoStepsOfPitch(thread.pitchNumberZero, tuning, stepsPerOctave);
  return edoStepsOfPitch(pitch, tuning, stepsPerOctave) - zeroSteps;
}
