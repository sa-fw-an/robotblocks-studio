import type { ChordNote } from './chords';
import { edoPitchAt, edoStepsPerOctave } from './edo-steps';
import type { Inversion } from './memory';
import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import {
  isSolfege,
  letterIndexOf,
  LETTERS,
  MOST_ACCIDENTALS,
  NAME_STEPS,
  readPitchName,
  SOLFEGE,
  writePitchName,
} from './pitch-names';
import type { PitchValue } from './pitch-names';
import { pitchAtPlace, placeOnScale } from './scale-places';
import { edoStepsOfPitch } from './tuned-hertz';
import {
  intervalInScale,
  scaleStepsBetween,
  SEMITONES_PER_OCTAVE,
  stepAlongScale,
  withinSteps,
} from './scales';

function styleOf(pitch: PitchValue): 'solfege' | 'letters' {
  const name = readPitchName(pitch.name);
  return name !== undefined && isSolfege(name) ? 'solfege' : 'letters';
}

/** Moves a pitch by steps of the key's scale, as `step-pitch` and `scalar-transpose` do: one step up from `sol` is `la`. */
export function stepPitch(pitch: PitchValue, steps: number, tuning: Tuning): PitchValue {
  const place = placeOnScale(pitch, tuning);
  if (place === undefined) return pitch;
  return pitchAtPlace(stepAlongScale(place, tuning.scale, steps), styleOf(pitch), tuning);
}

/** The pitch an interval of scale steps away, as `scalar-interval` and the scalar chords add: a fifth above `do` is `sol`. */
export function intervalPitch(pitch: PitchValue, steps: number, tuning: Tuning): PitchValue {
  const place = placeOnScale(pitch, tuning);
  if (place === undefined) return pitch;
  return pitchAtPlace(intervalInScale(place, tuning.scale, steps), styleOf(pitch), tuning);
}

/** Moves a pitch by semitones and spells it to suit the key, as `transpose` does: 2 up from `sol` is `la`. */
export function transposePitch(pitch: PitchValue, semitones: number, tuning: Tuning): PitchValue {
  const semitone = semitoneOf(pitch, tuning);
  if (semitones === 0 || semitone === undefined) return pitch;
  return pitchFromSemitone(semitone + semitones, styleOf(pitch), tuning);
}

/** Raises or lowers a pitch's own letter, as a sharp or flat sign does: sharp `mi` is `mi♯`, flat `ti` is `ti♭`. */
export function alterPitch(pitch: PitchValue, semitones: number, tuning: Tuning): PitchValue {
  const name = readPitchName(pitch.name);
  if (name === undefined) return pitch;
  const accidental = name.accidental + semitones;
  // Past a double sharp or flat there is no sign to write, so the pitch is named by the key.
  if (Math.abs(accidental) > MOST_ACCIDENTALS) return transposePitch(pitch, semitones, tuning);
  return { name: writePitchName({ base: name.base, accidental }), octave: pitch.octave };
}

/** Sets the sign on a pitch's own letter, as an accidental in front of a note does: natural `fa♯` is `fa`. */
export function withAccidental(pitch: PitchValue, accidental: number): PitchValue {
  const name = readPitchName(pitch.name);
  if (name === undefined) return pitch;
  return { name: writePitchName({ base: name.base, accidental }), octave: pitch.octave };
}

// Counted in places, so a mode made in a temperament like `equal-19` mirrors by its own steps.
function scalarInvertPitch(pitch: PitchValue, center: number, tuning: Tuning): PitchValue {
  const place = placeOnScale(pitch, tuning);
  if (place === undefined) return pitch;
  const scaleSteps = scaleStepsBetween(center, place, tuning.scale);
  const mirrored = stepAlongScale(center, tuning.scale, -scaleSteps);
  return pitchAtPlace(mirrored, styleOf(pitch), tuning);
}

// Each step is named by its letter, so in 19 steps do♯ mirrored around do is do♭, not ti.
function edoInvertPitch(
  pitch: PitchValue,
  inversion: Inversion,
  tuning: Tuning,
  stepsPerOctave: number,
): PitchValue {
  const steps = edoStepsOfPitch(pitch, tuning, stepsPerOctave);
  const center = edoStepsOfPitch(inversion.centerPitch, tuning, stepsPerOctave);
  const mirrored = inversion.style === 'even' ? 2 * center - steps : 2 * center + 1 - steps;
  return edoPitchAt(mirrored, styleOf(pitch), tuning, stepsPerOctave);
}

// Even mirrors around the center; odd around the half step (or the temperament's step) above it; scalar by steps of the scale.
/** Mirrors a pitch around the center pitch of an `invert`: around sol 4, la 4 becomes fa 4. */
export function invertPitch(pitch: PitchValue, inversion: Inversion, tuning: Tuning): PitchValue {
  const { center, style } = inversion;
  if (style === 'scalar') return scalarInvertPitch(pitch, center, tuning);
  const stepsPerOctave = edoStepsPerOctave(tuning.temperament);
  if (stepsPerOctave !== undefined) return edoInvertPitch(pitch, inversion, tuning, stepsPerOctave);
  const semitone = semitoneOf(pitch, tuning);
  if (semitone === undefined) return pitch;
  const mirrored = style === 'even' ? 2 * center - semitone : 2 * center + 1 - semitone;
  return pitchFromSemitone(mirrored, styleOf(pitch), tuning);
}

// The letter so many letters above the pitch's, with the accidental the semitones need: B♭ and a major third make D.
// Movable solfège, or a spelling past a double sharp or flat, is named by the key instead.
function spelledAbove(
  pitch: PitchValue,
  letters: number,
  semitone: number,
  tuning: Tuning,
): PitchValue | undefined {
  const name = readPitchName(pitch.name);
  if (name === undefined || (isSolfege(name) && tuning.isMovableDo)) return undefined;
  const names = isSolfege(name) ? SOLFEGE : LETTERS;
  const letterSteps = letterIndexOf(name.base) + letters;
  const letter = withinSteps(letterSteps, LETTERS.length);
  const octave = pitch.octave + Math.floor(letterSteps / LETTERS.length);
  const accidental = semitone - octave * SEMITONES_PER_OCTAVE - (NAME_STEPS[letter] ?? 0);
  if (Math.abs(accidental) > MOST_ACCIDENTALS) return undefined;
  return { name: writePitchName({ base: names[letter] ?? 'C', accidental }), octave };
}

// Semitones are spelled by letters, so in a temperament like `equal-19` a major third above C is its own E.
/** Moves a pitch to one note of a chord built on it: scale steps as `intervalPitch` does, then semitones spelled as their interval. */
export function chordPitch(pitch: PitchValue, chordNote: ChordNote, tuning: Tuning): PitchValue {
  const stepped = chordNote.steps === 0 ? pitch : intervalPitch(pitch, chordNote.steps, tuning);
  const semitone = semitoneOf(stepped, tuning);
  if (chordNote.semitones === 0 || semitone === undefined) return stepped;
  const moved = semitone + chordNote.semitones;
  const spelled = spelledAbove(stepped, chordNote.letters, moved, tuning);
  return spelled ?? pitchFromSemitone(moved, styleOf(stepped), tuning);
}
