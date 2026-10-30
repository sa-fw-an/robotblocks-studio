import { expect, test } from 'vitest';
import { pitchLabel, splitPitchName } from '../pitches';

test('labels show sharps and flats as ♯ and ♭', () => {
  expect(pitchLabel({ name: 'fa#', octave: 4 })).toBe('fa♯ 4');
  expect(pitchLabel({ name: 'Bb', octave: 3 })).toBe('B♭ 3');
});

test('a pitch name splits into its solfège name and its sign, letters too', () => {
  expect(splitPitchName('fa#')).toEqual({ name: 'fa', sign: '#' });
  expect(splitPitchName('Bb')).toEqual({ name: 'ti', sign: 'b' });
  expect(splitPitchName('hello')).toBeUndefined();
});
