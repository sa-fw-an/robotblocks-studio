import { expect, test } from 'vitest';
import { hertzOfSemitone, pitchLabel, semitoneOf, splitPitchName } from '../pitches';

test('solfège is fixed do, so do 4 and C4 are the same semitone', () => {
  expect(semitoneOf({ name: 'do', octave: 4 })).toBe(semitoneOf({ name: 'C', octave: 4 }));
});

test('sharps and flats move a pitch a semitone, written with # or b', () => {
  const sol = semitoneOf({ name: 'sol', octave: 4 }) ?? 0;
  expect(semitoneOf({ name: 'sol#', octave: 4 })).toBe(sol + 1);
  expect(semitoneOf({ name: 'Bb', octave: 4 })).toBe(
    (semitoneOf({ name: 'B', octave: 4 }) ?? 0) - 1,
  );
});

test('la 4 sounds at 440 Hz and do 4 at about 261.63 Hz', () => {
  expect(hertzOfSemitone(semitoneOf({ name: 'la', octave: 4 }) ?? 0)).toBe(440);
  expect(hertzOfSemitone(semitoneOf({ name: 'do', octave: 4 }) ?? 0)).toBeCloseTo(261.63, 2);
});

test('a name that is not a pitch has no semitone', () => {
  expect(semitoneOf({ name: 'hello', octave: 4 })).toBeUndefined();
});

test('labels show sharps and flats as ♯ and ♭', () => {
  expect(pitchLabel({ name: 'fa#', octave: 4 })).toBe('fa♯ 4');
  expect(pitchLabel({ name: 'Bb', octave: 3 })).toBe('B♭ 3');
});

test('a pitch name splits into its solfège name and its sign, letters too', () => {
  expect(splitPitchName('fa#')).toEqual({ name: 'fa', sign: '#' });
  expect(splitPitchName('Bb')).toEqual({ name: 'ti', sign: 'b' });
  expect(splitPitchName('hello')).toBeUndefined();
});
