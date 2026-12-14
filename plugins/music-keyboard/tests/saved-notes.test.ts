import { expect, test } from 'vitest';
import { notesToSave, restoreNotes } from '../saved-notes';

const NOTES = [
  { keys: [{ kind: 'pitch' as const, semitone: 48 }], sixteenths: 4 },
  { keys: [], sixteenths: 2 },
];

test('kept notes read back as they were', () => {
  expect(restoreNotes(notesToSave(NOTES))).toEqual(NOTES);
});

test('kept notes with a broken key or length read as none', () => {
  const brokenKey = [{ keys: [{ kind: 'pitch' }], sixteenths: 4 }];
  const brokenLength = [{ keys: [], sixteenths: 0.5 }];

  expect(restoreNotes(brokenKey)).toEqual([]);
  expect(restoreNotes(brokenLength)).toEqual([]);
});
