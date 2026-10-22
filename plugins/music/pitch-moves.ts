import type { ChordNote } from './chords';
import type { Inversion } from './memory';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { isSolfege, readPitchName, writePitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';
import { scaleStepsBetween, stepInScale } from './scales';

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
  return pitchFromSemitone(stepInScale(semitone, tuning.scale, steps), styleOf(pitch), tuning);
}

/** Moves a pitch by semitones and spells it to suit the key, as `transpose` does: 2 up from `sol` is `la`. */
export function transposePitch(pitch: PitchValue, semitones: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitones === 0 || semitone === undefined) return pitch;
  return pitchFromSemitone(semitone + semitones, styleOf(pitch), tuning);
}

/** Gives a pitch these sharps (more than 0) or flats instead of its own, as `accidental` does: 0 makes it natural. */
export function withAccidental(pitch: PitchValue, accidental: number): PitchValue {
  const name = readPitchName(pitch.name);
  if (name === undefined) return pitch;
  return { name: writePitchName({ base: name.base, accidental }), octave: pitch.octave };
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
    scalar: stepInScale(center, tuning.scale, -scaleSteps),
  }[style];
  return pitchFromSemitone(mirrored, styleOf(pitch), tuning);
}

/** Moves a pitch to one note of a chord built on it: scale steps first, then semitones, as v3's chords do. */
export function chordPitch(pitch: PitchValue, chordNote: ChordNote, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  const stepped = stepInScale(semitone, tuning.scale, chordNote.steps);
  return pitchFromSemitone(stepped + chordNote.semitones, styleOf(pitch), tuning);
}
