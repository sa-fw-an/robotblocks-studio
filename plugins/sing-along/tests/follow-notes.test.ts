import { expect, test } from 'vitest';
import type { SungNote } from '../../score/services';
import { followNotes } from '../follow-notes';
import { sharedStart } from '../notes-ahead';
import { sungNotes } from './sung-notes';

const AHEAD = sungNotes('sing with me now');

function later(notes: readonly SungNote[], seconds: number): SungNote[] {
  return notes.map((note) => ({ ...note, at: note.at + seconds }));
}

test('a run that plays what was read ahead keeps the very same notes', () => {
  expect(followNotes(sungNotes('sing with'), AHEAD)).toBe(AHEAD);
  expect(followNotes([], AHEAD)).toBe(AHEAD);
});

test('a run that is late moves the notes to come by as much', () => {
  const played = later(sungNotes('sing with'), 2.5);

  expect(followNotes(played, AHEAD).map((note) => note.at)).toEqual([2.5, 3.5, 4.5, 5.5]);
});

test('a run that waited in the middle keeps the times it played and moves the rest', () => {
  const played = [...sungNotes('sing'), ...later(sungNotes('sing with').slice(1), 3)];

  expect(followNotes(played, AHEAD).map((note) => note.at)).toEqual([0, 4, 5, 6]);
});

test('a run that plays something else shows only what it played', () => {
  const played = sungNotes('sing loud');

  expect(followNotes(played, AHEAD)).toBe(played);
});

test('a run that goes on past what was read ahead shows what it plays', () => {
  const played = sungNotes('sing with me now again');

  expect(followNotes(played, AHEAD)).toBe(played);
});

test('two runs share their notes up to where they part', () => {
  expect(sharedStart(AHEAD, sungNotes('sing with you now'))).toHaveLength(2);
  expect(sharedStart(AHEAD, sungNotes('sing'))).toHaveLength(1);
  expect(sharedStart(AHEAD, AHEAD)).toBe(AHEAD);
});
