import { expect, test } from 'vitest';
import {
  restoreAddedKeys,
  restoreInstrument,
  restoreNotes,
  restoreTempo,
  workToSave,
} from '../saved-notes';
import { isTempo } from './is-tempo';

const NOTES = [
  { keys: [{ kind: 'pitch' as const, semitone: 48 }], sixteenths: 4 },
  { keys: [], sixteenths: 2 },
];
const ADDED = [{ kind: 'hertz' as const, hertz: 330 }];
const WORK = { notes: NOTES, addedKeys: ADDED, bpm: 72, instrument: 'sound.flute', made: ['b1'] };

test('kept notes read back as they were', () => {
  expect(restoreNotes(workToSave(WORK))).toEqual(NOTES);
});

test('kept added keys read back as they were', () => {
  expect(restoreAddedKeys(workToSave(WORK))).toEqual(ADDED);
});

test('notes kept as a plain list, before keys could be added, still read back', () => {
  const plainList = NOTES.map((note) => ({ ...note }));

  expect(restoreNotes(plainList)).toEqual(NOTES);
  expect(restoreAddedKeys(plainList)).toEqual([]);
});

test('kept notes with a broken key or length read as none', () => {
  const brokenKey = [{ keys: [{ kind: 'pitch' }], sixteenths: 4 }];
  const brokenLength = [{ keys: [], sixteenths: 0.5 }];

  expect(restoreNotes(brokenKey)).toEqual([]);
  expect(restoreNotes(brokenLength)).toEqual([]);
});

test('the kept tempo and instrument read back, but not an instrument no plugin has now', () => {
  const kept = workToSave(WORK);

  expect(restoreTempo(kept, isTempo)).toBe(72);
  expect(restoreInstrument(kept, ['sound.flute'])).toBe('sound.flute');
  expect(restoreInstrument(kept, ['sound.piano'])).toBeUndefined();
  expect(restoreTempo({ bpm: 5 }, isTempo)).toBeUndefined();
});
