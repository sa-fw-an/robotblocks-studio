import { expect, test } from 'vitest';
import {
  changeKey,
  emptyBeats,
  fitBars,
  placeChord,
  progressionToSave,
  readSavedProgression,
} from '../progression';
import type { Key } from '../keys';

const C_MAJOR: Key = { tonic: 'C', mode: 'major' };
const G_SHARP_MINOR: Key = { tonic: 'G#', mode: 'minor' };

test('a bar has 4 empty beats to start with', () => {
  expect(emptyBeats(2, 4)).toHaveLength(8);
  expect(emptyBeats(2, 4).every((beat) => beat === undefined)).toBe(true);
});

test('placing a chord puts it on that beat only', () => {
  expect(placeChord(emptyBeats(1, 4), 2, 'IV')).toEqual([undefined, undefined, 'IV', undefined]);
});

test('placing the chord a beat already holds empties the beat', () => {
  expect(placeChord(['V', undefined, undefined, undefined], 0, 'V')[0]).toBeUndefined();
});

test('placing a different chord on a full beat swaps it', () => {
  expect(placeChord(['V', undefined, undefined, undefined], 0, 'vi')[0]).toBe('vi');
});

test('fewer bars cut off the last chords, and more bars bring them back', () => {
  const progression = { key: C_MAJOR, beatsPerBar: 2, beats: ['I', 'IV', 'V', 'vi'], cutOff: [] };

  const small = fitBars(progression, 1, 2);

  expect(small.beats).toEqual(['I', 'IV']);
  expect(small.cutOff).toEqual(['V', 'vi']);
  expect(fitBars(small, 3, 2).beats).toEqual(['I', 'IV', 'V', 'vi', undefined, undefined]);
});

test('changing to a minor key moves each chord to its minor numeral on the same step', () => {
  const progression = { key: C_MAJOR, beatsPerBar: 4, beats: ['I', 'IV'], cutOff: ['V7'] };

  const changed = changeKey(progression, { tonic: 'A', mode: 'minor' });

  expect(changed.beats).toEqual(['i', 'iv']);
  expect(changed.cutOff).toEqual(['V7']);
});

test('a kept progression reads back as it was', () => {
  const progression = {
    key: G_SHARP_MINOR,
    beatsPerBar: 3,
    beats: placeChord(emptyBeats(1, 3), 1, 'ii°'),
    cutOff: [],
  };

  expect(readSavedProgression(progressionToSave(progression, []))).toEqual(progression);
});

test('kept data with an unknown key or chord reads as nothing', () => {
  expect(readSavedProgression({ tonic: 'H', mode: 'major', beats: [] })).toBeUndefined();
  expect(readSavedProgression({ tonic: 'Gb', mode: 'minor', beats: [] })).toBeUndefined();
  expect(readSavedProgression({ tonic: 'C', mode: 'minor', beats: ['IV'] })).toBeUndefined();
  expect(readSavedProgression('C')).toBeUndefined();
});

test('changing to 3 beats a bar keeps the chords in order and the number of bars', () => {
  const progression = {
    key: C_MAJOR,
    beatsPerBar: 4,
    beats: ['I', 'IV', 'V', 'I', 'vi', 'ii', 'V', 'I'],
    cutOff: [],
  };

  const changed = fitBars(progression, 2, 3);

  expect(changed.beatsPerBar).toBe(3);
  expect(changed.beats).toEqual(['I', 'IV', 'V', 'I', 'vi', 'ii']);
});

test('a progression kept with no beats a bar has 4', () => {
  expect(readSavedProgression({ tonic: 'C', mode: 'major', beats: [''] })?.beatsPerBar).toBe(4);
});
