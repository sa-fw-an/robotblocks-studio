import { MODES } from './chords';
import type { ChordNote, Mode } from './chords';

/** A key by music's names, as `set-key` saves it, like `{ tonic: 'F#', mode: 'minor' }`. */
export type Key = { tonic: string; mode: Mode };

// The keys with at most 7 sharps or flats, so every note has a plain spelling, whose tonic
// `set-key` can name: so E♯ phrygian, F♭ lydian and B♯ and E♯ locrian are left out.
const TONICS_OF_MODE: Record<Mode, readonly string[]> = {
  major: ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'Cb'],
  minor: ['C', 'C#', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'],
  dorian: ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'Ab', 'A', 'Bb', 'B'],
  phrygian: ['C', 'C#', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'Bb', 'B'],
  lydian: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B', 'Cb'],
  mixolydian: ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'Bb', 'B'],
  locrian: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'Bb', 'B'],
};

function keysOf(mode: Mode): Key[] {
  return TONICS_OF_MODE[mode].map((tonic) => ({ tonic, mode }));
}

/** Every key the tool offers: the major keys, then the minor keys, then each other mode's. */
export const KEYS: readonly Key[] = MODES.flatMap(keysOf);

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
// Semitones above C of each letter, in the same order.
const LETTER_SEMITONES = [0, 2, 4, 5, 7, 9, 11];
const SEMITONES_PER_OCTAVE = 12;
// The tonic is in octave 4, and each chord is built up from it.
const TONIC_OCTAVE = 4;

export function isKey(tonic: unknown, mode: unknown): boolean {
  return KEYS.some((key) => key.tonic === tonic && key.mode === mode);
}

function letterIndexOf(tonic: string): number {
  return LETTERS.indexOf(tonic.charAt(0));
}

/** Semitones above C0 of the key's tonic in octave 4, like 55 for G. */
export function tonicSemitones(tonic: string): number {
  const sign = tonic.slice(1);
  const accidental = sign === '#' ? 1 : sign === 'b' ? -1 : 0;
  const letterSemitones = LETTER_SEMITONES[letterIndexOf(tonic)] ?? 0;
  return TONIC_OCTAVE * SEMITONES_PER_OCTAVE + letterSemitones + accidental;
}

/** A chord note as a pitch slot saves it, in letters spelled for the key, like `{ name: 'F##', octave: 5 }`. */
export function spellNote(key: Key, note: ChordNote): { name: string; octave: number } {
  // Each scale step moves one letter, then sharps or flats reach its semitones: G♯ minor's leading tone is F𝄪.
  const letterIndex = letterIndexOf(key.tonic) + note.step;
  const place = letterIndex % LETTERS.length;
  const octave = TONIC_OCTAVE + Math.floor(letterIndex / LETTERS.length);
  const natural = octave * SEMITONES_PER_OCTAVE + (LETTER_SEMITONES[place] ?? 0);
  const accidental = tonicSemitones(key.tonic) + note.semitones - natural;
  const signs = accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental);
  return { name: `${LETTERS[place] ?? 'C'}${signs}`, octave };
}
