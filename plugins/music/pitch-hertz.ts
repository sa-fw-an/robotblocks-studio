import {
  isSolfege,
  LETTERS,
  NAME_STEPS,
  readPitchName,
  SOLFEGE,
  writePitchName,
} from './pitch-names';
import type { PitchValue } from './pitch-names';
import { SEMITONES_PER_OCTAVE, tonicStep, withinOctave } from './scales';
import type { Key } from './scales';

// Pitches are counted in semitones from C0, so A4 is 57 and C4 is 48.
const A4_SEMITONE = 57;
/** Pitch number 0 is C4, as in v3. */
export const C4_SEMITONE = 48;

// Which of the seven names spells each of the 12 semitones, with sharps or with flats.
const SHARP_DEGREES = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const FLAT_DEGREES = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

/** What turning a pitch into hertz depends on: the key, movable do and the tuning of A4. */
export type Tuning = { key: Key; isMovableDo: boolean; a4: number };

/** Semitones from C0. Solfège starts from C, or from the key's tonic when movable do is on (11 §9). */
export function semitoneOf(pitch: PitchValue, tuning: Tuning): number | undefined {
  const name = readPitchName(pitch.name);
  if (name === undefined) return undefined;
  const names = isSolfege(name) ? SOLFEGE : LETTERS;
  const step = NAME_STEPS[names.indexOf(name.base)] ?? 0;
  const tonic = isSolfege(name) && tuning.isMovableDo ? tonicStep(tuning.key) : 0;
  return pitch.octave * SEMITONES_PER_OCTAVE + tonic + step + name.accidental;
}

/** Equal temperament, 12 steps to the octave: the only tuning in the first release (07 §8). */
export function hertzOf(semitone: number, a4: number): number {
  return a4 * 2 ** ((semitone - A4_SEMITONE) / SEMITONES_PER_OCTAVE);
}

/** The nearest semitone (from C0) to a number of hertz. */
export function semitoneFromHertz(hz: number, a4: number): number {
  return Math.round(A4_SEMITONE + SEMITONES_PER_OCTAVE * Math.log2(hz / a4));
}

function usesFlats(key: Key): boolean {
  return key.tonic === 'F' || key.tonic.endsWith('b');
}

/** Names a semitone count as solfège or letters, spelled with sharps or flats to suit the key. */
export function pitchFromSemitone(
  semitone: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
): PitchValue {
  const tonic = style === 'solfege' && tuning.isMovableDo ? tonicStep(tuning.key) : 0;
  const fromDo = semitone - tonic;
  const step = withinOctave(fromDo);
  const degree = (usesFlats(tuning.key) ? FLAT_DEGREES : SHARP_DEGREES)[step] ?? 0;
  const names = style === 'solfege' ? SOLFEGE : LETTERS;
  const base = names[degree] ?? '';
  const accidental = step - (NAME_STEPS[degree] ?? 0);
  return {
    name: writePitchName({ base, accidental }),
    octave: Math.floor(fromDo / SEMITONES_PER_OCTAVE),
  };
}
