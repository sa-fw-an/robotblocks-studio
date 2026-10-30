import { edoPitchAt, edoStepsPerOctave } from './edo-steps';
import type { MusicThreadMemory } from './memory';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import type { PitchValue } from './pitch-names';
import { edoStepsOfPitch } from './tuned-hertz';

// Pitch number 0 is kept in semitones, so it is named first, with flats as pitch numbers are.
function zeroSteps(thread: MusicThreadMemory, tuning: Tuning, stepsPerOctave: number): number {
  const zero = pitchFromSemitone(thread.pitchNumberZero, 'letters', tuning, 'flat');
  return edoStepsOfPitch(zero, tuning, stepsPerOctave);
}

/** The pitch a pitch number names in an equal temperament like `equal-19`: that many of its steps above pitch number 0. */
export function edoPitchOfNumber(
  pitchNumber: number,
  thread: MusicThreadMemory,
  tuning: Tuning,
  stepsPerOctave: number,
): PitchValue {
  const steps = zeroSteps(thread, tuning, stepsPerOctave) + pitchNumber;
  return edoPitchAt(steps, 'solfege', tuning, stepsPerOctave);
}

/** A pitch as a pitch number of this thread: semitones above its pitch number 0, or steps in an equal temperament like `equal-19`. */
export function pitchNumberOf(
  pitch: PitchValue,
  thread: MusicThreadMemory,
  tuning: Tuning,
): number {
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave === undefined) {
    return (semitoneOf(pitch, tuning) ?? 0) - thread.pitchNumberZero;
  }
  return edoStepsOfPitch(pitch, tuning, stepsPerOctave) - zeroSteps(thread, tuning, stepsPerOctave);
}
