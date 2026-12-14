import { expect, test } from 'vitest';
import { findChord } from '../chords';
import { isMinorMode, leadingNoteOf, romanNumeral } from '../roman-numerals';
import type { HarmonyKey } from '../roman-numerals';

const C_MAJOR: HarmonyKey = { tonic: 48, tonicLetter: 0, isMinor: false };
const A_MINOR: HarmonyKey = { tonic: 57, tonicLetter: 5, isMinor: true };

// The Roman numeral of the chord these pitches (semitones above C0) make.
function numeralOf(semitones: number[], key: HarmonyKey): string {
  const chord = findChord(semitones, leadingNoteOf(key));
  if (chord === undefined) throw new Error('no chord');
  return romanNumeral(chord, key);
}

test('in C major, the triads on C, D and G are I, ii and V', () => {
  expect(numeralOf([48, 52, 55], C_MAJOR)).toBe('I');
  expect(numeralOf([50, 53, 57], C_MAJOR)).toBe('ii');
  expect(numeralOf([43, 47, 50], C_MAJOR)).toBe('V');
});

test('in C major, G B D F is V7 and B D F A is viiø7', () => {
  expect(numeralOf([43, 47, 50, 53], C_MAJOR)).toBe('V7');
  expect(numeralOf([47, 50, 53, 57], C_MAJOR)).toBe('viiø7');
});

test('in C major, the diminished and major seventh chords show their marks', () => {
  expect(numeralOf([47, 50, 53], C_MAJOR)).toBe('vii°');
  expect(numeralOf([48, 52, 55, 59], C_MAJOR)).toBe('Imaj7');
  expect(numeralOf([47, 50, 53, 56], C_MAJOR)).toBe('vii°7');
});

test('a triad in inversion shows its figures: 6 and 64', () => {
  expect(numeralOf([40, 43, 48], C_MAJOR)).toBe('I6');
  expect(numeralOf([43, 48, 52], C_MAJOR)).toBe('I64');
});

test('a seventh chord in inversion shows its figures: 65, 43 and 42', () => {
  expect(numeralOf([47, 50, 53, 55], C_MAJOR)).toBe('V65');
  expect(numeralOf([50, 53, 55, 59], C_MAJOR)).toBe('V43');
  expect(numeralOf([41, 43, 47, 50], C_MAJOR)).toBe('V42');
});

test('a chord borrowed from outside the key is marked with a flat: bVI and bVII in C major', () => {
  expect(numeralOf([44, 48, 51], C_MAJOR)).toBe('♭VI');
  expect(numeralOf([46, 50, 53], C_MAJOR)).toBe('♭VII');
});

test('in A minor, D F A is iv, E G# B is V, and C E G is III', () => {
  expect(numeralOf([50, 53, 57], A_MINOR)).toBe('iv');
  expect(numeralOf([52, 56, 59], A_MINOR)).toBe('V');
  expect(numeralOf([48, 52, 55], A_MINOR)).toBe('III');
});

test('in A minor, A C E is i and E G# B D is V7', () => {
  expect(numeralOf([57, 60, 64], A_MINOR)).toBe('i');
  expect(numeralOf([52, 56, 59, 62], A_MINOR)).toBe('V7');
});

test('in A minor, the chord on the leading note G# is vii° and vii°7, not a sharp numeral', () => {
  expect(numeralOf([56, 59, 62], A_MINOR)).toBe('vii°');
  expect(numeralOf([56, 59, 62, 65], A_MINOR)).toBe('vii°7');
});

test('in A minor, the major chord on G is VII, the subtonic', () => {
  expect(numeralOf([55, 59, 62], A_MINOR)).toBe('VII');
});

test('a mode with a minor third and no major third is minor: natural minor and dorian, not major', () => {
  expect(isMinorMode([0, 2, 3, 5, 7, 8, 10])).toBe(true);
  expect(isMinorMode([0, 2, 3, 5, 7, 9, 10])).toBe(true);
  expect(isMinorMode([0, 2, 4, 5, 7, 9, 11])).toBe(false);
});

test('in C minor, D F Ab B is the leading-note seventh vii°65, not ii°7', () => {
  const C_MINOR: HarmonyKey = { tonic: 48, tonicLetter: 0, isMinor: true };

  expect(numeralOf([50, 53, 56, 59], C_MINOR)).toBe('vii°65');
});
