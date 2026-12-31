import { expect, test } from 'vitest';
import { restoreMade, restoreTune, tuneToSave } from '../tune/saved-tune';
import { lengthText, tuneBlocks } from '../tune/tune-blocks';

const NOTES = [
  { semitone: 48, sixteenths: 6 },
  { semitone: undefined, sixteenths: 4 },
];
const isTempo = (bpm: number) => bpm >= 30 && bpm <= 1000;
const spell = (semitones: number) => ({ name: 'C', octave: semitones / 12 });

test('a kept tune comes back the same, with the blocks made from it', () => {
  const kept = tuneToSave({ notes: NOTES, bpm: 110 }, ['b1']);

  expect(restoreTune(kept, isTempo)).toEqual({ notes: NOTES, bpm: 110 });
  expect(restoreMade(kept)).toEqual(['b1']);
});

test('a kept tune with a note below the lowest key a move reaches still comes back', () => {
  const low = { notes: [{ semitone: 5, sixteenths: 4 }], bpm: 90 };

  expect(restoreTune(low, isTempo)).toEqual(low);
});

test('kept work that makes no sense is left out, as a file can hold anything', () => {
  const broken = [
    undefined,
    'tune',
    { notes: 4, bpm: 90 },
    { notes: [], bpm: 0 },
    { notes: [], bpm: 'fast' },
    { notes: [{ semitone: 48, sixteenths: 0 }], bpm: 90 },
    { notes: [{ semitone: 4000, sixteenths: 4 }], bpm: 90 },
    { notes: [{ semitone: 48.5, sixteenths: 4 }], bpm: 90 },
    { notes: [null], bpm: 90 },
  ];

  for (const kept of broken) expect(restoreTune(kept, isTempo)).toBeUndefined();
  expect(restoreMade(undefined)).toEqual([]);
});

test('lengths are written as note values in their lowest terms', () => {
  expect([1, 2, 4, 6, 16, 20].map(lengthText)).toEqual(['1/16', '1/8', '1/4', '3/8', '1/1', '5/4']);
});

test('the tune becomes a note block for each note or rest', () => {
  expect(tuneBlocks(NOTES, undefined, spell)).toEqual([
    {
      name: 'music.note',
      slots: { value: '3/8' },
      inside: { do: [{ name: 'music.pitch', slots: { pitch: { name: 'C', octave: 4 } } }] },
    },
    { name: 'music.note', slots: { value: '1/4' }, inside: { do: [{ name: 'music.rest' }] } },
  ]);
});

test('a tempo of its own comes first', () => {
  expect(tuneBlocks(NOTES, 120, spell)[0]).toEqual({
    name: 'music.set-tempo',
    slots: { bpm: 120, 'beat-value': '1/4' },
  });
});
