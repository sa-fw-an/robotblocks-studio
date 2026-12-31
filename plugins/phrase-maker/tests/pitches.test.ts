import { expect, test } from 'vitest';
import { spelledPitchWords } from '../pitches';
import { F_MAJOR_KEY, G_MAJOR_KEY, PITCHES } from './pitches-stand-in';

test('a row is named as the key spells it, and one music cannot read as it was typed', () => {
  const inF = spelledPitchWords(PITCHES, F_MAJOR_KEY);
  const inG = spelledPitchWords(PITCHES, G_MAJOR_KEY);

  expect(inF({ name: 'la#', octave: 4 })).toBe('ti♭ 4');
  expect(inG({ name: 'fa#', octave: 4 })).toBe('fa♯ 4');
  expect(inF({ name: 'hello', octave: 4 })).toBe('hello 4');
});
