import { expect, test } from 'vitest';
import { notesToSave, restoreNotes } from '../saved-notes';

const PLACE = { project: 'p1', from: 'tool1' };
const NOTES = [
  { keys: [{ kind: 'pitch' as const, semitone: 48 }], sixteenths: 4 },
  { keys: [], sixteenths: 2 },
];

test('kept notes read back only for their own tool block and project', () => {
  const saved = notesToSave(undefined, PLACE, NOTES);

  expect(restoreNotes(saved, PLACE)).toEqual(NOTES);
  expect(restoreNotes(saved, { project: 'p1', from: 'tool2' })).toEqual([]);
  expect(restoreNotes(saved, { project: 'p2', from: 'tool1' })).toEqual([]);
});

test('kept notes with a broken key or length read as none', () => {
  const brokenKey = [{ ...PLACE, notes: [{ keys: [{ kind: 'pitch' }], sixteenths: 4 }] }];
  const brokenLength = [{ ...PLACE, notes: [{ keys: [], sixteenths: 0.5 }] }];

  expect(restoreNotes(brokenKey, PLACE)).toEqual([]);
  expect(restoreNotes(brokenLength, PLACE)).toEqual([]);
});
