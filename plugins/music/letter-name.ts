import { pitchFromSemitone, semitoneOf } from './pitch-hertz';
import type { Tuning } from './pitch-hertz';
import { LETTERS, pitchNameToText, readPitchName, SOLFEGE, writePitchName } from './pitch-names';
import type { PitchValue } from './pitch-names';

/** A named pitch's letter name, keeping its own spelling as v3 does, like G♭ for sol♭. Movable solfège is spelled by the key. */
export function letterNameOf(pitch: PitchValue, tuning: Tuning): string {
  const name = readPitchName(pitch.name);
  if (name === undefined || tuning.isMovableDo) {
    const letter = pitchFromSemitone(semitoneOf(pitch, tuning) ?? 0, 'letters', tuning);
    return pitchNameToText(letter.name);
  }
  const solfegeIndex = SOLFEGE.indexOf(name.base);
  const base = solfegeIndex === -1 ? name.base : (LETTERS[solfegeIndex] ?? name.base);
  return pitchNameToText(writePitchName({ base, accidental: name.accidental }));
}

/** A named pitch as v3 prints a pitch: its letter name and octave, like C4 or F♯4. */
export function printedPitch(pitch: PitchValue, tuning: Tuning): string {
  return `${letterNameOf(pitch, tuning)}${String(pitch.octave)}`;
}
