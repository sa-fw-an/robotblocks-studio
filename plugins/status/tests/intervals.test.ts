import { expect, test } from 'vitest';
import { findChord } from '../chords';
import { listIntervals } from '../intervals';
import { leadingNoteOf } from '../roman-numerals';
import type { HarmonyKey } from '../roman-numerals';

const C_MINOR: HarmonyKey = { tonic: 48, tonicLetter: 0, isMinor: true };

function namesOf(semitones: number[], spelling: Record<number, string> = {}): string[] {
  const chord = findChord(semitones, leadingNoteOf(C_MINOR));
  const spell = (pitch: number) => ({ name: spelling[pitch] ?? 'C', octave: 4 });
  return listIntervals(semitones, chord, C_MINOR, spell).map(({ name }) => name);
}

test('B D F A♭ is spelled up from B: a diminished fifth and a diminished seventh', () => {
  expect(namesOf([59, 62, 65, 68])).toEqual(['minor3', 'diminished5', 'diminished7']);
});

test('the same sounds on A♭ make an augmented second and an augmented fourth', () => {
  expect(namesOf([56, 59, 62, 65])).toEqual(['augmented2', 'augmented4', 'major6']);
});

test('two notes are named by their letters: F to B is an augmented fourth, B to F a diminished fifth', () => {
  expect(namesOf([53, 59], { 53: 'F', 59: 'B' })).toEqual(['augmented4']);
  expect(namesOf([59, 65], { 59: 'B', 65: 'F' })).toEqual(['diminished5']);
});

test('an augmented or diminished interval keeps its name: C to C♯, C to A♯ and D♭ to F♯', () => {
  expect(namesOf([48, 49], { 48: 'C', 49: 'C#' })).toEqual(['augmented1']);
  expect(namesOf([49, 51], { 49: 'C#', 51: 'Eb' })).toEqual(['diminished3']);
  expect(namesOf([49, 54], { 49: 'Db', 54: 'F#' })).toEqual(['augmented3']);
  expect(namesOf([49, 56], { 49: 'C#', 56: 'Ab' })).toEqual(['diminished6']);
  expect(namesOf([48, 58], { 48: 'C', 58: 'A#' })).toEqual(['augmented6']);
  expect(namesOf([49, 60], { 49: 'C#', 60: 'C' })).toEqual(['diminished8']);
});

test('letters that make no usual interval give the name of the size', () => {
  expect(namesOf([49, 53], { 49: 'C#', 53: 'F' })).toEqual(['diminished4']);
  expect(namesOf([49, 55], { 49: 'C#', 55: 'G#' })).toEqual(['diminished5']);
  expect(namesOf([49, 55], { 49: 'C#', 55: 'Abb' })).toEqual(['tritone']);
});
