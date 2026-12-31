import { expect, test } from 'vitest';
import { chordInMode, chordNames, chordNotes } from '../chords';
import type { Mode } from '../chords';

function semitonesOf(mode: Mode, name: string): number[] {
  return chordNotes(mode, name).map((note) => note.semitones);
}

test('the chords of major are triads on the notes of its scale, and V7 adds a minor seventh', () => {
  expect(semitonesOf('major', 'I')).toEqual([0, 4, 7]);
  expect(semitonesOf('major', 'ii')).toEqual([2, 5, 9]);
  expect(semitonesOf('major', 'iii')).toEqual([4, 7, 11]);
  expect(semitonesOf('major', 'IV')).toEqual([5, 9, 12]);
  expect(semitonesOf('major', 'V')).toEqual([7, 11, 14]);
  expect(semitonesOf('major', 'V7')).toEqual([7, 11, 14, 17]);
  expect(semitonesOf('major', 'vi')).toEqual([9, 12, 16]);
  expect(semitonesOf('major', 'vii°')).toEqual([11, 14, 17]);
});

test('the chords of minor are triads on the notes of natural minor', () => {
  expect(semitonesOf('minor', 'i')).toEqual([0, 3, 7]);
  expect(semitonesOf('minor', 'ii°')).toEqual([2, 5, 8]);
  expect(semitonesOf('minor', 'III')).toEqual([3, 7, 10]);
  expect(semitonesOf('minor', 'iv')).toEqual([5, 8, 12]);
  expect(semitonesOf('minor', 'v')).toEqual([7, 10, 14]);
  expect(semitonesOf('minor', 'VI')).toEqual([8, 12, 15]);
  expect(semitonesOf('minor', 'VII')).toEqual([10, 14, 17]);
});

test('V, V7 and vii° in minor use the raised leading tone of harmonic minor', () => {
  expect(semitonesOf('minor', 'V')).toEqual([7, 11, 14]);
  expect(semitonesOf('minor', 'V7')).toEqual([7, 11, 14, 17]);
  expect(semitonesOf('minor', 'vii°')).toEqual([11, 14, 17]);
});

test('a chord moves to the other mode on the same step, keeping its name or size when it can', () => {
  expect(chordInMode('IV', 'minor')).toBe('iv');
  expect(chordInMode('V7', 'minor')).toBe('V7');
  expect(chordInMode('ii°', 'major')).toBe('ii');
  expect(chordInMode('v', 'major')).toBe('V');
  expect(chordInMode('VII', 'major')).toBe('vii°');
  expect(chordInMode('V7', 'dorian')).toBe('v');
});

test('the five other church modes name each triad by its kind on its step', () => {
  expect(chordNames('dorian')).toEqual(['i', 'ii', 'III', 'IV', 'v', 'vi°', 'VII']);
  expect(chordNames('phrygian')).toEqual(['i', 'II', 'III', 'iv', 'v°', 'VI', 'vii']);
  expect(chordNames('lydian')).toEqual(['I', 'II', 'iii', 'iv°', 'V', 'vi', 'vii']);
  expect(chordNames('mixolydian')).toEqual(['I', 'ii', 'iii°', 'IV', 'v', 'vi', 'VII']);
  expect(chordNames('locrian')).toEqual(['i°', 'II', 'iii', 'iv', 'V', 'VI', 'vii']);
});

test('in dorian IV is a major triad from the raised sixth, and in lydian iv° diminished from the raised fourth', () => {
  expect(semitonesOf('dorian', 'IV')).toEqual([5, 9, 12]);
  expect(semitonesOf('lydian', 'iv°')).toEqual([6, 9, 12]);
});
