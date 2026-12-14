import { expect, test } from 'vitest';
import { chordInMode, chordNotes } from '../chords';
import type { Mode } from '../chords';

function semitonesOf(mode: Mode, name: string): number[] {
  return chordNotes(mode, name).map((note) => note.semitones);
}

test('I is a major triad on the tonic: root, major third, fifth', () => {
  expect(semitonesOf('major', 'I')).toEqual([0, 4, 7]);
});

test('in major, ii, iii and vi are minor triads, and IV and V major', () => {
  expect(semitonesOf('major', 'ii')).toEqual([2, 5, 9]);
  expect(semitonesOf('major', 'iii')).toEqual([4, 7, 11]);
  expect(semitonesOf('major', 'vi')).toEqual([9, 12, 16]);
  expect(semitonesOf('major', 'IV')).toEqual([5, 9, 12]);
  expect(semitonesOf('major', 'V')).toEqual([7, 11, 14]);
});

test('V7 adds a minor seventh above the root of V: a dominant seventh', () => {
  expect(semitonesOf('major', 'V7')).toEqual([7, 11, 14, 17]);
});

test('vii° in major is a diminished triad: two minor thirds stacked', () => {
  expect(semitonesOf('major', 'vii°')).toEqual([11, 14, 17]);
});

test('in minor, i, iv and v are minor triads and III, VI and VII major', () => {
  expect(semitonesOf('minor', 'i')).toEqual([0, 3, 7]);
  expect(semitonesOf('minor', 'iv')).toEqual([5, 8, 12]);
  expect(semitonesOf('minor', 'v')).toEqual([7, 10, 14]);
  expect(semitonesOf('minor', 'III')).toEqual([3, 7, 10]);
  expect(semitonesOf('minor', 'VI')).toEqual([8, 12, 15]);
  expect(semitonesOf('minor', 'VII')).toEqual([10, 14, 17]);
});

test('ii° in minor is diminished', () => {
  expect(semitonesOf('minor', 'ii°')).toEqual([2, 5, 8]);
});

test('V, V7 and vii° in minor use the raised leading tone of harmonic minor', () => {
  expect(semitonesOf('minor', 'V')).toEqual([7, 11, 14]);
  expect(semitonesOf('minor', 'V7')).toEqual([7, 11, 14, 17]);
  expect(semitonesOf('minor', 'vii°')).toEqual([11, 14, 17]);
});

test('a chord moves to the other mode on the same step, keeping its name when it has one there', () => {
  expect(chordInMode('IV', 'minor')).toBe('iv');
  expect(chordInMode('V7', 'minor')).toBe('V7');
  expect(chordInMode('ii°', 'major')).toBe('ii');
  expect(chordInMode('v', 'major')).toBe('V');
  expect(chordInMode('VII', 'major')).toBe('vii°');
});
