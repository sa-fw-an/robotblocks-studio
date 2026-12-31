import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import {
  isSolfege,
  LETTERS,
  NOTES_PER_OCTAVE,
  pitchNameToText,
  readPitchName,
  SOLFEGE,
} from './pitch-names';
import type { PitchValue } from './pitch-names';

/** A pitch as a letter name with ♯ and ♭, like `E♭`: movable solfège is spelled by the key first. */
export function letterPitch(pitch: PitchValue, tuning: Tuning): PitchValue {
  const name = readPitchName(pitch.name);
  if (name === undefined || !isSolfege(name))
    return { ...pitch, name: pitchNameToText(pitch.name) };
  if (tuning.isMovableDo)
    return letterPitch(
      pitchFromSemitone(semitoneOf(pitch, tuning) ?? 0, 'letters', tuning),
      tuning,
    );
  const letter = LETTERS[SOLFEGE.indexOf(name.base)] ?? 'C';
  return {
    name: pitchNameToText(letter + pitch.name.slice(name.base.length)),
    octave: pitch.octave,
  };
}

/** Which letter a letter pitch is on, counted up from C0, so C4 to E4 is 2. */
export function letterSteps(pitch: PitchValue): number {
  return pitch.octave * NOTES_PER_OCTAVE + LETTERS.indexOf(readPitchName(pitch.name)?.base ?? 'C');
}

/** A named pitch as print shows it: its letter name and octave, like C4 or F♯4. */
export function printedPitch(pitch: PitchValue, tuning: Tuning): string {
  const { name, octave } = letterPitch(pitch, tuning);
  return `${name}${String(octave)}`;
}
