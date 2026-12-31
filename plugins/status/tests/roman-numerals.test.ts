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

test.each([
  ['C E G', [48, 52, 55], 'I'],
  ['D F A', [50, 53, 57], 'ii'],
  ['G B D', [43, 47, 50], 'V'],
  ['B D F', [47, 50, 53], 'vii°'],
  ['G B D F', [43, 47, 50, 53], 'V7'],
  ['C E G B', [48, 52, 55, 59], 'Imaj7'],
  ['B D F A', [47, 50, 53, 57], 'viiø7'],
  ['B D F Ab', [47, 50, 53, 56], 'vii°7'],
  ['Ab C Eb, borrowed from outside the key', [44, 48, 51], '♭VI'],
  ['Bb D F, borrowed from outside the key', [46, 50, 53], '♭VII'],
])('in C major, %s has its Roman numeral', (_notes, semitones, numeral) => {
  expect(numeralOf(semitones, C_MAJOR)).toBe(numeral);
});

test('a chord in inversion shows its figures: 6 and 64 for a triad, 65, 43 and 42 for a seventh', () => {
  const triads = [
    [40, 43, 48],
    [43, 48, 52],
  ];
  const sevenths = [
    [47, 50, 53, 55],
    [50, 53, 55, 59],
    [41, 43, 47, 50],
  ];
  const figured = [...triads, ...sevenths].map((semitones) => numeralOf(semitones, C_MAJOR));

  expect(figured).toEqual(['I6', 'I64', 'V65', 'V43', 'V42']);
});

test.each([
  ['A C E', [57, 60, 64], 'i'],
  ['D F A', [50, 53, 57], 'iv'],
  ['C E G', [48, 52, 55], 'III'],
  ['E G# B', [52, 56, 59], 'V'],
  ['E G# B D', [52, 56, 59, 62], 'V7'],
  ['G# B D, on the leading note,', [56, 59, 62], 'vii°'],
  ['G# B D F, on the leading note,', [56, 59, 62, 65], 'vii°7'],
  ['G B D, on the subtonic,', [55, 59, 62], 'VII'],
])('in A minor, %s has its Roman numeral', (_notes, semitones, numeral) => {
  expect(numeralOf(semitones, A_MINOR)).toBe(numeral);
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
