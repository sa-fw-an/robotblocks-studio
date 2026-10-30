import { LETTERS, readPitchName, SOLFEGE } from './pitch-names';
import type { Key } from './scales';

/** How a key spells pitches: with sharps, with flats, or "natural", as v3 calls keys like C major that have neither. */
export type Spelling = 'sharp' | 'flat' | 'natural';

// How many fifths above C each letter is, C D E F G A B: F is one below, B five above.
const LETTER_FIFTHS = [0, 2, 4, -1, 1, 3, 5];
const FIFTHS_PER_SHARP = 7;
// How far each mode's key signature sits from its tonic's major, in fifths: D dorian has C major's (-2).
// Harmonic and melodic minor keep the natural minor's signature, as sheet music writes them.
const MODE_FIFTHS: Record<string, number> = {
  major: 0,
  ionian: 0,
  'harmonic-major': 0,
  lydian: 1,
  mixolydian: -1,
  dorian: -2,
  minor: -3,
  aeolian: -3,
  'natural-minor': -3,
  'harmonic-minor': -3,
  'melodic-minor': -3,
  'jazz-minor': -3,
  phrygian: -4,
  locrian: -5,
};
const MINOR_THIRD = 3;
const MAJOR_THIRD = 4;

// Any other mode takes the signature of its tonic's minor key if it has a minor third and no major one, else its major's.
function otherModeFifths(offsets: readonly number[]): number {
  const isMinor = offsets.includes(MINOR_THIRD) && !offsets.includes(MAJOR_THIRD);
  return isMinor ? (MODE_FIFTHS.minor ?? 0) : 0;
}

/** The key's signature in fifths: sharps above 0, flats below, like 1 for G major and -1 for D minor. */
export function keyFifths(key: Key, offsets: readonly number[]): number {
  const tonic = readPitchName(key.tonic);
  if (tonic === undefined) return 0;
  const letter = Math.max(LETTERS.indexOf(tonic.base), SOLFEGE.indexOf(tonic.base));
  const modeFifths = MODE_FIFTHS[key.mode] ?? otherModeFifths(offsets);
  return (LETTER_FIFTHS[letter] ?? 0) + FIFTHS_PER_SHARP * tonic.accidental + modeFifths;
}

// v3 spelled from lists of keys, which put C locrian and F phrygian with the sharp keys; the signature is flats.
/** How a key spells pitches outside its scale: by the sharps or flats of its key signature. */
export function spellingOf(key: Key, offsets: readonly number[]): Spelling {
  const fifths = keyFifths(key, offsets);
  if (fifths === 0) return 'natural';
  return fifths > 0 ? 'sharp' : 'flat';
}
