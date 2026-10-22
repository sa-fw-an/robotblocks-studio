import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { isSolfege, readPitchName, writePitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { stepInScale } from './scales';

const MOST_ACCIDENTALS = 2;

function styleOf(pitch: PitchValue): 'solfege' | 'letters' {
  const name = readPitchName(pitch.name);
  return name !== undefined && isSolfege(name) ? 'solfege' : 'letters';
}

/** Moves a pitch up (or down) by semitones, as `sharp` and `flat` do: `sol` becomes `sol#` (11 §5.5). */
export function shiftPitch(pitch: PitchValue, semitones: number, tuning: Tuning): PitchValue {
  const name = readPitchName(pitch.name);
  const semitone = semitoneOf(pitch, tuning);
  if (semitones === 0 || name === undefined || semitone === undefined) return pitch;
  const accidental = name.accidental + semitones;
  if (Math.abs(accidental) <= MOST_ACCIDENTALS) {
    return { name: writePitchName({ base: name.base, accidental }), octave: pitch.octave };
  }
  return pitchFromSemitone(semitone + semitones, styleOf(pitch), tuning);
}

/** Moves a pitch by steps of the key's scale, as `step-pitch` and `scalar-interval` do: one step up from `sol` is `la`. */
export function stepPitch(pitch: PitchValue, steps: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  return pitchFromSemitone(stepInScale(semitone, tuning.key, steps), styleOf(pitch), tuning);
}
