import {
  isSolfege,
  LETTERS,
  NAME_STEPS,
  readPitchName,
  SOLFEGE,
  writePitchName,
} from './pitch-names';
import type { PitchName, PitchValue } from './pitch-names';
import { spellingOf, spellScale } from './key-spelling';
import { movableSolfege, movableSyllableSteps } from './movable-do';
import { SEMITONES_PER_OCTAVE, withinOctave } from './scales';
import type { Key, Scale } from './scales';

// Pitches are counted in semitones from C0, so A4 is 57 and C4 is 48.
const A4_SEMITONE = 57;
/** Pitch number 0 is C4, as in v3. */
export const C4_SEMITONE = 48;

// Which of the seven names spells each of the 12 semitones, with sharps or with flats.
const SHARP_DEGREES = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const FLAT_DEGREES = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];

/** A tuning system: the ratio above its base pitch of each step in one octave, and the ratio it repeats at (07 §8). */
export type Temperament = {
  name: string;
  ratios: readonly number[];
  octaveRatio: number;
  base: PitchValue;
};

/** What turning a pitch into hertz depends on: the key and its scale, movable do, A4 and the temperament. */
export type Tuning = {
  key: Key;
  // Worked out from the key, or from a mode made with `define-mode` (11 §5.5).
  scale: Scale;
  isMovableDo: boolean;
  a4: number;
  temperament: Temperament;
};

// Fixed do is always C; movable do follows the key as v3 does, so in A minor la is A and do is C (11 §9).
function stepOfName(name: PitchName, tuning: Tuning): number {
  if (!isSolfege(name)) return NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0;
  const syllable = SOLFEGE.indexOf(name.base);
  if (!tuning.isMovableDo) return NAME_STEPS[syllable] ?? 0;
  return movableSyllableSteps(tuning.key, tuning.scale)[syllable] ?? 0;
}

/** Semitones from C0 of a pitch, read as letters, fixed solfège, or movable solfège when movable do is on. */
export function semitoneOf(pitch: PitchValue, tuning: Tuning): number | undefined {
  const name = readPitchName(pitch.name);
  if (name === undefined) return undefined;
  return pitch.octave * SEMITONES_PER_OCTAVE + stepOfName(name, tuning) + name.accidental;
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
  const spelling = spellingOf(tuning.key, tuning.scale.offsets);
  return spelling === 'flat' || (spelling === 'natural' && naturalSpelling === 'flat');
}

function stepOfLetter(name: PitchName): number {
  return (NAME_STEPS[LETTERS.indexOf(name.base)] ?? 0) + name.accidental;
}

// A note of the key's seven-note scale keeps its letter there; any other is spelled with sharps or flats.
function letterName(step: number, tuning: Tuning, isSpelledWithFlats: boolean): PitchName {
  const scaleNames = spellScale(tuning.key, tuning.scale) ?? [];
  const inScale = scaleNames.find((name) => withinOctave(stepOfLetter(name)) === step);
  if (inScale !== undefined) return inScale;
  const degree = (isSpelledWithFlats ? FLAT_DEGREES : SHARP_DEGREES)[step] ?? 0;
  return { base: LETTERS[degree] ?? 'C', accidental: step - (NAME_STEPS[degree] ?? 0) };
}

/** Names a semitone count as solfège or letters, spelled to suit the key: E♯ in F♯ major, else sharps or flats. B♯3 is C4's semitone. */
export function pitchFromSemitone(
  semitone: number,
  style: 'solfege' | 'letters',
  tuning: Tuning,
  naturalSpelling: 'sharp' | 'flat' = 'sharp',
): PitchValue {
  const isSpelledWithFlats = spellsWithFlats(tuning, naturalSpelling);
  if (style === 'solfege' && tuning.isMovableDo) {
    return movableSolfege(
      semitone,
      movableSyllableSteps(tuning.key, tuning.scale),
      isSpelledWithFlats,
    );
  }
  const name = letterName(withinOctave(semitone), tuning, isSpelledWithFlats);
  const letter = LETTERS.indexOf(name.base);
  const base = style === 'solfege' ? (SOLFEGE[letter] ?? 'do') : name.base;
  return {
    name: writePitchName({ base, accidental: name.accidental }),
    octave: Math.floor((semitone - stepOfLetter(name)) / SEMITONES_PER_OCTAVE),
  };
}
