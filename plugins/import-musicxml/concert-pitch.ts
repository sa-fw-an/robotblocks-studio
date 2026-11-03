import { childNumber, childText } from './xml-elements';

/** How far a transposing instrument sounds from its written notes, as MusicXML's `<transpose>`
 * writes it: in letters (`diatonic`), in semitones (`chromatic`), and in octaves. */
export type Transpose = { diatonic: number; chromatic: number; octaveChange: number };

/** A pitch as written: its letter, sharps (above 0) or flats (below 0), and octave. */
export type SpelledPitch = { step: string; alter: number; octave: number };

/** A key for `set-key`, like `{ tonic: 'Bb', mode: 'dorian' }`. */
export type SongKey = { tonic: string; mode: string };

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_STEPS = [0, 2, 4, 5, 7, 9, 11];
const LETTERS_PER_OCTAVE = 7;
const SEMITONES_PER_OCTAVE = 12;
// The modes MusicXML names, and how many fifths each one's signature is from its tonic's major key.
const MODE_FIFTHS: Record<string, number> = {
  major: 0,
  ionian: 0,
  mixolydian: -1,
  dorian: -2,
  minor: -3,
  aeolian: -3,
  phrygian: -4,
  lydian: 1,
  locrian: -5,
};
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];
const MOST_SHARPS = 7;
const ACCIDENTAL_SIGNS: Record<number, string> = { [-1]: 'b', 0: '', 1: '#' };

function wrapLetter(letters: number): number {
  return ((letters % LETTERS_PER_OCTAVE) + LETTERS_PER_OCTAVE) % LETTERS_PER_OCTAVE;
}

/** Reads a `<transpose>`. Without `<diatonic>`, the letters are the nearest to its semitones. */
export function readTranspose(element: Element): Transpose {
  const chromatic = childNumber(element, 'chromatic') ?? 0;
  const diatonic =
    childNumber(element, 'diatonic') ??
    Math.round((chromatic * LETTERS_PER_OCTAVE) / SEMITONES_PER_OCTAVE);
  return { diatonic, chromatic, octaveChange: childNumber(element, 'octave-change') ?? 0 };
}

/** The pitch a transposing instrument sounds for a written pitch, spelled by the interval:
 * a B♭ clarinet (down a letter and 2 semitones) sounds C4 for a written D4, and E♭4 for F4. */
export function concertPitch(pitch: SpelledPitch, transpose: Transpose | undefined): SpelledPitch {
  const index = LETTERS.indexOf(pitch.step);
  const steps = LETTER_STEPS[index];
  if (transpose === undefined || steps === undefined) return pitch;
  const letters = index + transpose.diatonic + LETTERS_PER_OCTAVE * transpose.octaveChange;
  const octave = pitch.octave + Math.floor(letters / LETTERS_PER_OCTAVE);
  const newIndex = wrapLetter(letters);
  const semitones =
    pitch.octave * SEMITONES_PER_OCTAVE +
    steps +
    pitch.alter +
    transpose.chromatic +
    SEMITONES_PER_OCTAVE * transpose.octaveChange;
  const alter = semitones - (octave * SEMITONES_PER_OCTAVE + (LETTER_STEPS[newIndex] ?? 0));
  return { step: LETTERS[newIndex] ?? pitch.step, alter, octave };
}

/** The key a `<key>` gives by its sharps or flats (`fifths`) and mode, sounding as the instrument
 * plays it. A mode MusicXML doesn't name is major. A key past 7 sharps or flats is left out. */
export function readKey(key: Element, transpose: Transpose | undefined): SongKey | undefined {
  const fifths = childNumber(key, 'fifths');
  if (fifths === undefined || !Number.isInteger(fifths) || Math.abs(fifths) > MOST_SHARPS) {
    return undefined;
  }
  const written = childText(key, 'mode');
  const mode = Object.hasOwn(MODE_FIFTHS, written) ? written : 'major';
  const tonicFifths = fifths - (MODE_FIFTHS[mode] ?? 0);
  const step = SHARP_ORDER[wrapLetter(tonicFifths + 1)] ?? 'C';
  const alter = Math.floor((tonicFifths + 1) / LETTERS_PER_OCTAVE);
  const tonic = concertPitch({ step, alter, octave: 4 }, transpose);
  const sign = ACCIDENTAL_SIGNS[tonic.alter];
  return sign === undefined ? undefined : { tonic: tonic.step + sign, mode };
}
