import { expect, test } from 'vitest';
import { restoreAddedKeys, restoreNotes, workToSave } from '../saved-notes';

const NOTES = [
  { keys: [{ kind: 'pitch' as const, semitone: 48 }], sixteenths: 4 },
  { keys: [], sixteenths: 2 },
];
const ADDED = [{ kind: 'hertz' as const, hertz: 330 }];

test('kept notes read back as they were', () => {
  expect(restoreNotes(workToSave(NOTES, ADDED))).toEqual(NOTES);
});

test('kept added keys read back as they were', () => {
  expect(restoreAddedKeys(workToSave(NOTES, ADDED))).toEqual(ADDED);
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
