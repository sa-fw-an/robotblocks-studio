import { expect, test } from 'vitest';
import {
  changeKey,
  emptyBeats,
  fitBeats,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from '../progression';
import type { Key } from '../keys';

const C_MAJOR: Key = { tonic: 'C', mode: 'major' };
const G_SHARP_MINOR: Key = { tonic: 'G#', mode: 'minor' };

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

test('changing to a minor key moves each chord to its minor numeral on the same step', () => {
  const progression = { key: C_MAJOR, beats: ['I', 'IV', undefined, 'V7'] };

  const changed = changeKey(progression, { tonic: 'A', mode: 'minor' });

  expect(changed.beats).toEqual(['i', 'iv', undefined, 'V7']);
});

test('a kept progression reads back as it was', () => {
  const progression = {
    key: G_SHARP_MINOR,
    beats: placeChord(emptyBeats(1), 1, 'ii°'),
  };

  expect(readSavedProgression(progressionToSave(progression))).toEqual(progression);
});

test('kept data with an unknown key or chord reads as nothing', () => {
  expect(readSavedProgression({ tonic: 'H', mode: 'major', beats: [] })).toBeUndefined();
  expect(readSavedProgression({ tonic: 'Gb', mode: 'minor', beats: [] })).toBeUndefined();
  expect(readSavedProgression({ tonic: 'C', mode: 'minor', beats: ['IV'] })).toBeUndefined();
  expect(readSavedProgression('C')).toBeUndefined();
});
