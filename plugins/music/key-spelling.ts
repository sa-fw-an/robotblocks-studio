import { readPitchName } from './pitch-names';
import { tonicStep, withinOctave } from './scales';
import type { Key } from './scales';

/** How a key spells pitches: with sharps, with flats, or "natural", as v3 calls keys like C major that have neither. */
export type Spelling = 'sharp' | 'flat' | 'natural';

// How far each mode's tonic sits above the major key with the same notes: D dorian is C major (v3 modeMapper).
const SEMITONES_ABOVE_RELATIVE_MAJOR: Record<string, number> = {
  major: 0,
  ionian: 0,
  dorian: 2,
  phrygian: 4,
  lydian: 5,
  mixolydian: 7,
  minor: 9,
  aeolian: 9,
  'natural-minor': 9,
  locrian: 11,
};
// v3 lists flat harmonic minors, D G C F B♭ E♭, but no sharp ones (v3 FLATPREFERENCE).
const HARMONIC_MINOR = 'harmonic-minor';
const HARMONIC_MINOR_ABOVE_RELATIVE_MAJOR = 9;

// The major keys v3 spells with sharps, G D A E B F♯ C♯, and with flats, F B♭ E♭ A♭ D♭ G♭ C♭, as semitones above C (v3 SHARPPREFERENCE, FLATPREFERENCE).
const SHARP_MAJOR_KEYS = [7, 2, 9, 4, 11, 6, 1];
const FLAT_MAJOR_KEYS = [5, 10, 3, 8, 1, 6, 11];

function spellingOfMajor(relativeMajor: number): Spelling {
  if (SHARP_MAJOR_KEYS.includes(relativeMajor)) return 'sharp';
  if (FLAT_MAJOR_KEYS.includes(relativeMajor)) return 'flat';
  return 'natural';
}

// v3 compares with its lists through a table that maps each church mode to its major key; we work that major key out.
/** How a key spells pitches, as v3's key lists say: a tonic with a sharp or flat decides, else the major key with the same notes does. Other modes are natural. */
export function spellingOf(key: Key): Spelling {
  const tonic = readPitchName(key.tonic);
  if (tonic !== undefined && tonic.accidental !== 0) return tonic.accidental > 0 ? 'sharp' : 'flat';
  if (key.mode === HARMONIC_MINOR) {
    const relativeMajor = withinOctave(tonicStep(key) - HARMONIC_MINOR_ABOVE_RELATIVE_MAJOR);
    return spellingOfMajor(relativeMajor) === 'flat' ? 'flat' : 'natural';
  }
  const aboveRelativeMajor = SEMITONES_ABOVE_RELATIVE_MAJOR[key.mode];
  if (aboveRelativeMajor === undefined) return 'natural';
  return spellingOfMajor(withinOctave(tonicStep(key) - aboveRelativeMajor));
}
