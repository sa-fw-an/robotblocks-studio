import { expect, test } from 'vitest';
import type { TuneNote } from '../tune/snap-lengths';
import {
  changeLength,
  deleteNote,
  joinNext,
  moveNote,
  moveTune,
  splitNote,
} from '../tune/tune-edits';
import { fitToScale } from '../tune/fit-key';

const C4 = { semitone: 48, sixteenths: 4 };
const E4 = { semitone: 52, sixteenths: 2 };
const REST = { semitone: undefined, sixteenths: 4 };
const TUNE: TuneNote[] = [C4, REST, E4];
// C major from C4, as music's scale gives it.
const C_MAJOR = [48, 50, 52, 53, 55, 57, 59];

test('a tune moves up or down as a whole, and its rests stay', () => {
  expect(moveTune(TUNE, 12)).toEqual([{ ...C4, semitone: 60 }, REST, { ...E4, semitone: 64 }]);
});

test('a tune stays where it is when a note would leave the keys there are', () => {
  expect(moveTune(TUNE, -36)[0]?.semitone).toBe(12);
  expect(moveTune(TUNE, -37)).toEqual(TUNE);
  expect(moveTune(TUNE, 68)).toEqual(TUNE);
});

test('one note moves, but not past the last key, and a rest does not move', () => {
  expect(moveNote(TUNE, 0, 1)[0]?.semitone).toBe(49);
  expect(moveNote([{ semitone: 12, sixteenths: 4 }], 0, -1)[0]?.semitone).toBe(12);
  expect(moveNote(TUNE, 1, 1)).toEqual(TUNE);
});

test('a note kept from below the lowest key can still go up', () => {
  expect(moveNote([{ semitone: 5, sixteenths: 4 }], 0, 1)[0]?.semitone).toBe(6);
  expect(moveNote([{ semitone: 5, sixteenths: 4 }], 0, -1)[0]?.semitone).toBe(5);
});

test('a note changes its length', () => {
  expect(changeLength(TUNE, 2, 6)[2]).toEqual({ ...E4, sixteenths: 6 });
});

test('split keeps the time: an odd length gives the longer part first, and a sixteenth stays', () => {
  expect(splitNote([{ ...C4, sixteenths: 3 }], 0).map(({ sixteenths }) => sixteenths)).toEqual([
    2, 1,
  ]);
  expect(splitNote([{ ...C4, sixteenths: 1 }], 0)).toHaveLength(1);
});

test('join adds the lengths and keeps the first key; the last note has nothing to join', () => {
  expect(joinNext(TUNE, 0)).toEqual([{ ...C4, sixteenths: 8 }, E4]);
  expect(joinNext(TUNE, 1)).toEqual([C4, { ...E4, sixteenths: 6 }]);
  expect(joinNext(TUNE, 2)).toEqual(TUNE);
});

test('delete takes one note out', () => {
  expect(deleteNote(TUNE, 1)).toEqual([C4, E4]);
});

test('a tune hummed in another key moves to the project key by the smallest step', () => {
  const hummed = [49, 51, 53, 54, 56, 49].map((semitone) => ({ semitone, sixteenths: 4 }));

  const fitted = fitToScale(hummed, C_MAJOR);

  expect(fitted.map(({ semitone }) => semitone)).toEqual([48, 50, 52, 53, 55, 48]);
});

test('a tune already in the key stays, and so does one with no notes', () => {
  expect(fitToScale(TUNE, C_MAJOR)).toEqual(TUNE);
  expect(fitToScale([REST], C_MAJOR)).toEqual([REST]);
});
