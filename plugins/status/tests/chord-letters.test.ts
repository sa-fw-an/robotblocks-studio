import { expect, test } from 'vitest';
import { chordLetters, letterOf } from '../chord-letters';
import { findChord } from '../chords';
import { leadingNoteOf } from '../roman-numerals';
import type { HarmonyKey } from '../roman-numerals';

const C_MAJOR: HarmonyKey = { tonic: 48, tonicLetter: 0, isMinor: false };
const A_MINOR: HarmonyKey = { tonic: 57, tonicLetter: 5, isMinor: true };
const E_FLAT_MAJOR: HarmonyKey = { tonic: 51, tonicLetter: 2, isMinor: false };
const C_MINOR: HarmonyKey = { tonic: 48, tonicLetter: 0, isMinor: true };

// The root and bass letters of the chord these pitches (semitones above C0) make in a key.
function lettersOf(semitones: number[], key: HarmonyKey) {
  const chord = findChord(semitones, leadingNoteOf(key));
  if (chord === undefined) throw new Error('no chord');
  return chordLetters(chord, key);
}

test('a note name gives its letter, with any sign after it; anything else none', () => {
  expect(letterOf('C')).toBe(0);
  expect(letterOf('Eb')).toBe(2);
  expect(letterOf('f#')).toBe(3);
  expect(letterOf('x')).toBeUndefined();
});

test('in C major, B♭ D F is spelled B♭, not A♯', () => {
  expect(lettersOf([46, 50, 53], C_MAJOR).root).toBe('B♭');
});

test('in C major, the chord on the raised fourth is spelled F♯', () => {
  expect(lettersOf([54, 57, 60], C_MAJOR).root).toBe('F♯');
});

test('in E♭ major, the tonic chord is E♭, not D♯', () => {
  expect(lettersOf([51, 55, 58], E_FLAT_MAJOR).root).toBe('E♭');
});

test('in A minor, the leading-note chord is G♯, not A♭', () => {
  expect(lettersOf([56, 59, 62], A_MINOR).root).toBe('G♯');
});

test('the bass is spelled on its chord note: the third of E♭ major is G, the seventh of vii°7 in C minor is A♭', () => {
  expect(lettersOf([43, 51, 58], E_FLAT_MAJOR)).toEqual({ root: 'E♭', bass: 'G' });
  expect(lettersOf([44, 47, 50, 53], C_MINOR)).toEqual({ root: 'B', bass: 'A♭' });
});
