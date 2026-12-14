import { edoPitchAt, edoStepsPerOctave } from './edo-steps';
import type { MusicThreadMemory } from './memory';
import { C4_SEMITONE, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE } from './scales';
import { CUSTOM_TEMPERAMENT } from './temperaments';
import { edoStepsOfPitch, stepHertz, stepOfSemitone } from './tuned-hertz';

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

// Its steps have no names, so a pitch number plays the step's own hertz. Undefined in every other temperament.
/** The hertz a pitch number plays at in a custom temperament of other than 12 steps: that many steps above pitch number 0. */
export function customHertzOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number | undefined {
  const { name, ratios } = tuning.temperament;
  if (name !== CUSTOM_TEMPERAMENT || ratios.length === SEMITONES_PER_OCTAVE) return undefined;
  const zeroStep = stepOfSemitone(semitoneOfNumber(0, thread, tuning), tuning);
  return stepHertz(zeroStep + pitchNumber, tuning);
}

/** A pitch as a pitch number of this thread: semitones above its pitch number 0, or steps in an equal temperament like `equal-19`. */
export function pitchNumberOf(
  pitch: PitchValue,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave === undefined) {
    return (semitoneOf(pitch, tuning) ?? 0) - semitoneOfNumber(0, thread, tuning);
  }
  const zeroSteps = edoStepsOfPitch(thread.pitchNumberZero, tuning, stepsPerOctave);
  return edoStepsOfPitch(pitch, tuning, stepsPerOctave) - zeroSteps;
}
