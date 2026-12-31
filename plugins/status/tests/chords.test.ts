import { expect, test } from 'vitest';
import { chordSymbol, findChord, isConsonant, pitchClass } from '../chords';

// Semitones above C0 of the pitches of octave 3 and 4.
const C3 = 36;
const E3 = 40;
const G3 = 43;
const B3 = 47;
const C4 = 48;
const D4 = 50;
const E4 = 52;
const F4 = 53;
const G4 = 55;
const A4 = 57;
const B4 = 59;
const GSHARP4 = 56;
const AFLAT4 = 56;
// B, the leading note of C major and C minor.
const LEADING_NOTE_OF_C = 11;

test('a pitch class counts from C in its octave, below C0 too', () => {
  expect(pitchClass(C4)).toBe(0);
  expect(pitchClass(B3)).toBe(11);
  expect(pitchClass(-1)).toBe(11);
});

test('C E G is a C major triad in root position, in any order and octave, doubled or not', () => {
  const triad = { root: C4, bass: C4, quality: 'major', inversion: 0, hasSeventh: false };
  expect(findChord([C4, E4, G4], LEADING_NOTE_OF_C)).toEqual(triad);
  expect(findChord([G4, C3, E4, C4], LEADING_NOTE_OF_C)).toMatchObject({
    quality: 'major',
    inversion: 0,
  });
});

test('fewer than three pitch classes make no chord, even with doubled octaves', () => {
  expect(findChord([C4, G4], LEADING_NOTE_OF_C)).toBeUndefined();
  expect(findChord([C3, C4, G4], LEADING_NOTE_OF_C)).toBeUndefined();
});

test('E in the bass makes the first inversion, G the second', () => {
  expect(findChord([E3, G3, C4], LEADING_NOTE_OF_C)).toMatchObject({ root: C4, inversion: 1 });
  expect(findChord([G3, C4, E4], LEADING_NOTE_OF_C)).toMatchObject({ root: C4, inversion: 2 });
});

test('every triad quality is named: minor, diminished and augmented', () => {
  expect(findChord([A4 - 12, C4, E4], LEADING_NOTE_OF_C)?.quality).toBe('minor');
  expect(findChord([B3, D4, F4], LEADING_NOTE_OF_C)?.quality).toBe('diminished');
  expect(findChord([C4, E4, GSHARP4], LEADING_NOTE_OF_C)?.quality).toBe('augmented');
});

test('an augmented triad, which any of its pitches could root, is rooted on its bass', () => {
  expect(findChord([E3, GSHARP4 - 12, C4], LEADING_NOTE_OF_C)).toMatchObject({
    root: E3,
    inversion: 0,
  });
});

test('every seventh chord is named, and the seventh in the bass is the third inversion', () => {
  expect(findChord([G3, B3, D4, F4], LEADING_NOTE_OF_C)).toMatchObject({
    quality: 'dominant-7th',
    hasSeventh: true,
  });
  expect(findChord([C4, E4, G4, B4], LEADING_NOTE_OF_C)?.quality).toBe('major-7th');
  expect(findChord([D4, F4, A4, C4 + 12], LEADING_NOTE_OF_C)?.quality).toBe('minor-7th');
  expect(findChord([B3, D4, F4, A4], LEADING_NOTE_OF_C)?.quality).toBe('half-diminished-7th');
  expect(findChord([B3, D4, F4, GSHARP4 + 12], LEADING_NOTE_OF_C)?.quality).toBe('diminished-7th');
  expect(findChord([F4 - 12, G4 - 12, B3, D4], LEADING_NOTE_OF_C)).toMatchObject({
    root: G3,
    inversion: 3,
  });
});

test('C E G A is named as A minor seventh with C in the bass', () => {
  expect(findChord([C4, E4, G4, A4], LEADING_NOTE_OF_C)).toMatchObject({
    root: A4,
    quality: 'minor-7th',
    inversion: 1,
  });
});

test('a cluster that is no known chord is not named', () => {
  expect(findChord([C4, D4, E4], LEADING_NOTE_OF_C)).toBeUndefined();
});

test('a chord symbol adds its quality to the root, and its bass after a slash when inverted', () => {
  const dominant = findChord([G3, B3, D4, F4], LEADING_NOTE_OF_C);
  const sixth = findChord([E3, G3, C4], LEADING_NOTE_OF_C);
  if (dominant === undefined || sixth === undefined) throw new Error('chords not found');

  expect(chordSymbol(dominant, 'G', 'G')).toBe('G7');
  expect(chordSymbol(sixth, 'C', 'E')).toBe('C/E');
});

test.each([
  ['a triad in root position', [C4, E4, G4], true],
  ['a triad in first inversion', [E3, G3, C4], true],
  ['a fourth between upper voices', [C3, G3, C4], true],
  ['a fourth above the bass, as in second inversion', [G3, C4, E4], false],
  ['a second', [C4, D4], false],
  ['a seventh chord', [G3, B3, D4, F4], false],
  ['a diminished triad, for its tritone', [B3, D4, F4], false],
  ['an augmented triad, though its semitones sound like a minor sixth', [C4, E4, GSHARP4], false],
])('%s: is it consonant?', (_name, semitones, expected) => {
  expect(isConsonant(semitones, findChord(semitones, LEADING_NOTE_OF_C))).toBe(expected);
});

test('a diminished seventh takes its root on the leading note: D F Ab B in C minor is rooted on B, D in the bass', () => {
  expect(findChord([D4, F4, AFLAT4, B4], LEADING_NOTE_OF_C)).toMatchObject({
    root: B4,
    quality: 'diminished-7th',
    inversion: 1,
  });
});

test('without the leading note in the chord, a diminished seventh is rooted on its bass', () => {
  const LEADING_NOTE_OF_D_FLAT = 0;

  expect(findChord([D4, F4, AFLAT4, B4], LEADING_NOTE_OF_D_FLAT)?.root).toBe(D4);
});
