import { expect, test } from 'vitest';
import { intervalInWords } from '../interval-words';

test('intervals are named in words', () => {
  expect(intervalInWords(4, 7)).toBe('Perfect fifth');
  expect(intervalInWords(5, 9)).toBe('Major sixth');
  expect(intervalInWords(4, 6)).toBe('Diminished fifth');
  expect(intervalInWords(-2, -4)).toBe('Major third below');
});

test('octaves are named in words: an octave, two above, one below', () => {
  expect(intervalInWords(7, 12)).toBe('Perfect octave');
  expect(intervalInWords(14, 24)).toBe('Two perfect octaves above');
  expect(intervalInWords(-7, -12)).toBe('Perfect octave below');
});

test('an interval past a thirteenth is named within an octave plus the octaves', () => {
  expect(intervalInWords(18, 31)).toBe('Perfect fifth, plus two octaves');
  expect(intervalInWords(14, 23)).toBe('Diminished octave, plus one octave');
  expect(intervalInWords(21, 35)).toBe('Diminished octave, plus two octaves');
});

test('an interval too big to count down an octave at a time still gets a name', () => {
  expect(intervalInWords(0, 1e17 + 16)).toContain('plus');
});
