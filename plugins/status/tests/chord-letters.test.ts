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

test.each([
  ['B♭ D F in C major is B♭, not A♯', [46, 50, 53], C_MAJOR, 'Bb'],
  ['the raised fourth of C major is F♯', [54, 57, 60], C_MAJOR, 'F#'],
  ['the tonic of E♭ major is E♭, not D♯', [51, 55, 58], E_FLAT_MAJOR, 'Eb'],
  ['the leading note of A minor is G♯, not A♭', [56, 59, 62], A_MINOR, 'G#'],
])('a chord is spelled in its key: %s', (_name, semitones, key, root) => {
  expect(lettersOf(semitones, key).root).toBe(root);
});

test('the bass is spelled on its chord note: the third of E♭ major is G, the seventh of vii°7 in C minor is A♭', () => {
  expect(lettersOf([43, 51, 58], E_FLAT_MAJOR)).toEqual({ root: 'Eb', bass: 'G' });
  expect(lettersOf([44, 47, 50, 53], C_MINOR)).toEqual({ root: 'B', bass: 'Ab' });
});
