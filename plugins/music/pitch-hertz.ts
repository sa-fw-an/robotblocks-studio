import {
  isSolfege,
  LETTERS,
  NAME_STEPS,
  readPitchName,
  SOLFEGE,
  writePitchName,
} from './pitch-names';
import type { PitchValue } from './pitch-names';
import { spellingOf } from './key-spelling';
import { SEMITONES_PER_OCTAVE, tonicStep, withinOctave } from './scales';
import type { Key, Scale } from './scales';

// Pitches are counted in semitones from C0, so A4 is 57 and C4 is 48.
const A4_SEMITONE = 57;
/** Pitch number 0 is C4, as in v3. */
export const C4_SEMITONE = 48;

// Which of the seven names spells each of the 12 semitones, with sharps or with flats.
const SHARP_DEGREES = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const FLAT_DEGREES = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

/** A tuning system: the ratio above its base pitch of each step in one octave (07 §8). */
export type Temperament = { name: string; ratios: readonly number[]; base: number };

/** What turning a pitch into hertz depends on: the key and its scale, movable do, A4 and the temperament. */
export type Tuning = {
  key: Key;
  // Worked out from the key, or from a mode made with `define-mode` (11 §5.5).
  scale: Scale;
  isMovableDo: boolean;
  a4: number;
  temperament: Temperament;
};

/** Semitones from C0. Solfège starts from C, or from the key's tonic when movable do is on (11 §9). */
export function semitoneOf(pitch: PitchValue, tuning: Tuning): number | undefined {
  const name = readPitchName(pitch.name);
  if (name === undefined) return undefined;
  const names = isSolfege(name) ? SOLFEGE : LETTERS;
  const step = NAME_STEPS[names.indexOf(name.base)] ?? 0;
  const tonic = isSolfege(name) && tuning.isMovableDo ? tonicStep(tuning.key) : 0;
  return pitch.octave * SEMITONES_PER_OCTAVE + tonic + step + name.accidental;
}

/** Equal temperament, 12 steps to the octave: the default tuning (07 §8). */
export function hertzOf(semitone: number, a4: number): number {
  return a4 * 2 ** ((semitone - A4_SEMITONE) / SEMITONES_PER_OCTAVE);
}

/** The nearest semitone (from C0) to a number of hertz. */
export function semitoneFromHertz(hz: number, a4: number): number {
  return Math.round(A4_SEMITONE + SEMITONES_PER_OCTAVE * Math.log2(hz / a4));
}

// A natural key, like C major, spells a moved pitch with sharps, but v3 spells a pitch number with flats.
function spellsWithFlats(tuning: Tuning, naturalSpelling: 'sharp' | 'flat'): boolean {
  const spelling = spellingOf(tuning.key);
  return spelling === 'flat' || (spelling === 'natural' && naturalSpelling === 'flat');
}

/** Names a semitone count as solfège or letters, spelled with sharps or flats to suit the key, as v3 does. */
export function pitchFromSemitone(
  semitone: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
  naturalSpelling: 'sharp' | 'flat' = 'sharp',
): PitchValue {
  const tonic = style === 'solfege' && tuning.isMovableDo ? tonicStep(tuning.key) : 0;
  const fromDo = semitone - tonic;
  const step = withinOctave(fromDo);
  const degrees = spellsWithFlats(tuning, naturalSpelling) ? FLAT_DEGREES : SHARP_DEGREES;
  const degree = degrees[step] ?? 0;
  const names = style === 'solfege' ? SOLFEGE : LETTERS;
  const base = names[degree] ?? '';
  const accidental = step - (NAME_STEPS[degree] ?? 0);
  return {
    name: writePitchName({ base, accidental }),
    octave: Math.floor(fromDo / SEMITONES_PER_OCTAVE),
  };
}
