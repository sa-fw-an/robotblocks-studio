import { expect, test } from 'vitest';
import { chordSemitones } from '../chords';

test('I is a major triad on the tonic: root, major third, fifth', () => {
  expect(chordSemitones('I')).toEqual([0, 4, 7]);
});

test('ii, iii and vi are minor triads on the second, third and sixth steps', () => {
  expect(chordSemitones('ii')).toEqual([2, 5, 9]);
  expect(chordSemitones('iii')).toEqual([4, 7, 11]);
  expect(chordSemitones('vi')).toEqual([9, 12, 16]);
});

test('IV and V are major triads on the fourth and fifth steps', () => {
  expect(chordSemitones('IV')).toEqual([5, 9, 12]);
  expect(chordSemitones('V')).toEqual([7, 11, 14]);
});

test('V7 adds a minor seventh above the root of V: a dominant seventh', () => {
  expect(chordSemitones('V7')).toEqual([7, 11, 14, 17]);
});

test('vii° is a diminished triad: two minor thirds stacked', () => {
  expect(chordSemitones('vii°')).toEqual([11, 14, 17]);
});
