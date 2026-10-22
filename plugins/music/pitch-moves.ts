import type { ChordNote } from './chords';
import type { Inversion } from './memory';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { isSolfege, readPitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { intervalInScale, scaleStepsBetween, stepAlongScale } from './scales';

function styleOf(pitch: PitchValue): 'solfege' | 'letters' {
  const name = readPitchName(pitch.name);
  return name !== undefined && isSolfege(name) ? 'solfege' : 'letters';
}

/** Moves a pitch by steps of the key's scale, as `step-pitch` and `scalar-transpose` do: one step up from `sol` is `la`. */
export function stepPitch(pitch: PitchValue, steps: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  return pitchFromSemitone(stepAlongScale(semitone, tuning.scale, steps), styleOf(pitch), tuning);
}

/** The pitch an interval of scale steps away, as `scalar-interval` and the scalar chords add: a fifth above `do` is `sol`. */
export function intervalPitch(pitch: PitchValue, steps: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  return pitchFromSemitone(intervalInScale(semitone, tuning.scale, steps), styleOf(pitch), tuning);
}

/** Moves a pitch by semitones and spells it to suit the key, as `transpose` does: 2 up from `sol` is `la`. */
export function transposePitch(pitch: PitchValue, semitones: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitones === 0 || semitone === undefined) return pitch;
  return pitchFromSemitone(semitone + semitones, styleOf(pitch), tuning);
}

// Even mirrors around the center; odd around the half step above it; scalar by steps of the scale (11 §5.5).
/** Mirrors a pitch around the center pitch of an `invert`: around sol 4, la 4 becomes fa 4. */
export function invertPitch(pitch: PitchValue, inversion: Inversion, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  const { center, style } = inversion;
  const scaleSteps = scaleStepsBetween(center, semitone, tuning.scale);
  const mirrored = {
    even: 2 * center - semitone,
    odd: 2 * center + 1 - semitone,
    scalar: stepAlongScale(center, tuning.scale, -scaleSteps),
  }[style];
  return pitchFromSemitone(mirrored, styleOf(pitch), tuning);
}

/** Moves a pitch to one note of a chord built on it: scale steps first, then semitones, as v3's chords do. */
export function chordPitch(pitch: PitchValue, chordNote: ChordNote, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  const stepped = intervalInScale(semitone, tuning.scale, chordNote.steps);
  return pitchFromSemitone(stepped + chordNote.semitones, styleOf(pitch), tuning);
}
