import { expect, test } from 'vitest';
import { spelledPitchWords, splitPitchName } from '../pitches';
import { F_MAJOR_KEY, G_MAJOR_KEY, PITCHES } from './pitches-stand-in';

test('in F major a row typed la sharp is named ti flat, as it is written', () => {
  expect(spelledPitchWords(PITCHES, F_MAJOR_KEY)({ name: 'la#', octave: 4 })).toBe('ti♭ 4');
});

test('in G major a row of fa sharp is still named fa sharp', () => {
  expect(spelledPitchWords(PITCHES, G_MAJOR_KEY)({ name: 'fa#', octave: 4 })).toBe('fa♯ 4');
});

test('a row name music cannot read is shown as typed', () => {
  expect(spelledPitchWords(PITCHES, F_MAJOR_KEY)({ name: 'hello', octave: 4 })).toBe('hello 4');
});

test('a pitch name splits into its solfège name and its sign, letters too', () => {
  expect(splitPitchName('fa#')).toEqual({ name: 'fa', sign: '#' });
  expect(splitPitchName('Bb')).toEqual({ name: 'ti', sign: 'b' });
  expect(splitPitchName('hello')).toBeUndefined();
});
