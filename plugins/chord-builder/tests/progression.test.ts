import { expect, test } from 'vitest';
import {
  emptyBeats,
  fitBeats,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from '../progression';

test('a bar has 4 empty beats to start with', () => {
  expect(emptyBeats(2)).toHaveLength(8);
  expect(emptyBeats(2).every((beat) => beat === undefined)).toBe(true);
});

test('placing a chord puts it on that beat only', () => {
  expect(placeChord(emptyBeats(1), 2, 'IV')).toEqual([undefined, undefined, 'IV', undefined]);
});

test('placing the chord a beat already holds empties the beat', () => {
  expect(placeChord(['V', undefined, undefined, undefined], 0, 'V')[0]).toBeUndefined();
});

test('placing a different chord on a full beat swaps it', () => {
  expect(placeChord(['V', undefined, undefined, undefined], 0, 'vi')[0]).toBe('vi');
});

test('fitting beats to more bars adds empty beats, and to fewer bars cuts the last ones', () => {
  const beats = placeChord(emptyBeats(1), 3, 'I');

  expect(fitBeats(beats, 2)).toHaveLength(8);
  expect(fitBeats(beats, 2)[3]).toBe('I');
  expect(fitBeats([...beats, 'V', 'V', 'V', 'V'], 1)).toEqual(beats);
});

test('a kept progression reads back as it was', () => {
  const progression = { tonic: 'G', beats: placeChord(emptyBeats(1), 1, 'vii°') };

  expect(readSavedProgression(progressionToSave(progression))).toEqual(progression);
});

test('kept data with an unknown key or chord reads as nothing', () => {
  expect(readSavedProgression({ tonic: 'H', beats: [] })).toBeUndefined();
  expect(readSavedProgression({ tonic: 'C', beats: ['IX'] })).toBeUndefined();
  expect(readSavedProgression('C')).toBeUndefined();
});
