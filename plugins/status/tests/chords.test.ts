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

test('a pitch class counts from C in its octave, below C0 too', () => {
  expect(pitchClass(C4)).toBe(0);
  expect(pitchClass(B3)).toBe(11);
  expect(pitchClass(-1)).toBe(11);
});

test('C E G is a C major triad in root position', () => {
  expect(findChord([C4, E4, G4])).toEqual({
    root: C4,
    bass: C4,
    quality: 'major',
    inversion: 0,
    hasSeventh: false,
  });
});

test('fewer than three pitch classes make no chord, even with doubled octaves', () => {
  expect(findChord([C4, G4])).toBeUndefined();
  expect(findChord([C3, C4, G4])).toBeUndefined();
});

test('the pitches may come in any order and any octave, doubled or not', () => {
  expect(findChord([G4, C3, E4, C4])?.quality).toBe('major');
});

test('E in the bass makes the first inversion, G the second', () => {
  expect(findChord([E3, G3, C4])).toMatchObject({ root: C4, inversion: 1 });
  expect(findChord([G3, C4, E4])).toMatchObject({ root: C4, inversion: 2 });
});

test('every triad quality is named: minor, diminished and augmented', () => {
  expect(findChord([A4 - 12, C4, E4])?.quality).toBe('minor');
  expect(findChord([B3, D4, F4])?.quality).toBe('diminished');
  expect(findChord([C4, E4, GSHARP4])?.quality).toBe('augmented');
});

test('an augmented triad, which any of its pitches could root, is rooted on its bass', () => {
  expect(findChord([E3, GSHARP4 - 12, C4])).toMatchObject({ root: E3, inversion: 0 });
});

test('every seventh chord is named, and the seventh in the bass is the third inversion', () => {
  expect(findChord([G3, B3, D4, F4])).toMatchObject({ quality: 'dominant-7th', hasSeventh: true });
  expect(findChord([C4, E4, G4, B4])?.quality).toBe('major-7th');
  expect(findChord([D4, F4, A4, C4 + 12])?.quality).toBe('minor-7th');
  expect(findChord([B3, D4, F4, A4])?.quality).toBe('half-diminished-7th');
  expect(findChord([B3, D4, F4, GSHARP4 + 12])?.quality).toBe('diminished-7th');
  expect(findChord([F4 - 12, G4 - 12, B3, D4])).toMatchObject({ root: G3, inversion: 3 });
});

test('C E G A is named as A minor seventh with C in the bass', () => {
  expect(findChord([C4, E4, G4, A4])).toMatchObject({
    root: A4,
    quality: 'minor-7th',
    inversion: 1,
  });
});

test('a cluster that is no known chord is not named', () => {
  expect(findChord([C4, D4, E4])).toBeUndefined();
});

test('a chord symbol adds its quality to the root, and its bass after a slash when inverted', () => {
  const dominant = findChord([G3, B3, D4, F4]);
  const sixth = findChord([E3, G3, C4]);
  if (dominant === undefined || sixth === undefined) throw new Error('chords not found');

  expect(chordSymbol(dominant, 'G', 'G')).toBe('G7');
  expect(chordSymbol(sixth, 'C', 'E')).toBe('C/E');
});

test('major and minor triads in root position or first inversion are consonant', () => {
  expect(isConsonant([C4, E4, G4], findChord([C4, E4, G4]))).toBe(true);
  expect(isConsonant([E3, G3, C4], findChord([E3, G3, C4]))).toBe(true);
});

test('a fourth above the bass makes a second-inversion triad dissonant', () => {
  expect(isConsonant([G3, C4, E4], findChord([G3, C4, E4]))).toBe(false);
});

test('a fourth between upper voices stays consonant', () => {
  expect(isConsonant([C3, G4 - 12, C4], undefined)).toBe(true);
});

test('seconds, sevenths and the tritone are dissonant, so are seventh and diminished chords', () => {
  expect(isConsonant([C4, D4], undefined)).toBe(false);
  expect(isConsonant([G3, B3, D4, F4], findChord([G3, B3, D4, F4]))).toBe(false);
  expect(isConsonant([B3, D4, F4], findChord([B3, D4, F4]))).toBe(false);
});

test('the augmented triad is dissonant, though its semitones sound like a minor sixth', () => {
  expect(isConsonant([C4, E4, GSHARP4], findChord([C4, E4, GSHARP4]))).toBe(false);
});
