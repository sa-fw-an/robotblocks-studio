import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveNote } from '../live-score';
import { noteAfterKey } from '../note-keys';
import { moveLabel, pitchLabel, valueWords } from '../note-labels';
import english from '../text/en.json' with { type: 'json' };

// Three staves: notes at x 10, 50 and 90; none; and notes at 40 and 80.
const STAVES = [[10, 50, 90], [], [40, 80]];

test('Left and Right move note to note in time, and stop at the ends', () => {
  expect(noteAfterKey(STAVES, { staff: 0, index: 1 }, 'ArrowRight')).toEqual({
    staff: 0,
    index: 2,
  });
  expect(noteAfterKey(STAVES, { staff: 0, index: 1 }, 'ArrowLeft')).toEqual({ staff: 0, index: 0 });
  expect(noteAfterKey(STAVES, { staff: 0, index: 2 }, 'ArrowRight')).toBeUndefined();
});

test('Up and Down move to the nearest note in time on the next staff with notes', () => {
  expect(noteAfterKey(STAVES, { staff: 0, index: 2 }, 'ArrowDown')).toEqual({ staff: 2, index: 1 });
  expect(noteAfterKey(STAVES, { staff: 2, index: 0 }, 'ArrowUp')).toEqual({ staff: 0, index: 1 });
  expect(noteAfterKey(STAVES, { staff: 0, index: 0 }, 'ArrowUp')).toBeUndefined();
});

function findWord(key: string): string {
  let found: unknown = english;
  for (const part of key.split('.')) found = (found as Record<string, unknown>)[part];
  return typeof found === 'string' ? found : key;
}

function noteOf(value: string, bar: number): LiveNote {
  const [top = 1, bottom = 1] = value.split('/').map(Number);
  return {
    thread: 1,
    instrument: '',
    start: 0,
    length: 0.5,
    wholeNotesPlayed: makeFraction(0, 1),
    noteValue: makeFraction(top, bottom),
    block: 'n1',
    pitches: [],
    drums: [],
    shift: 0,
    bar,
  };
}

const LABELS = {
  words: findWord,
  threadName: 'turtle 1',
  meterNumbers: () => ({ top: 4, bottom: 4 }),
};

test('a pitch reads out what it is and where, like "C 4, quarter note, bar 2, turtle 1"', () => {
  expect(pitchLabel(LABELS, 'C 4', noteOf('1/4', 2))).toBe('C 4, quarter note, bar 2, turtle 1');
});

test('a dotted value says so, and a value no head shows reads as its fraction', () => {
  expect(valueWords(noteOf('3/8', 1), findWord)).toBe('dotted quarter note');
  expect(valueWords(noteOf('1/256', 1), findWord)).toBe('1/256 note');
  expect(valueWords(noteOf('1/12', 1), findWord)).toBe('1/12 note');
  expect(valueWords(noteOf('5/16', 1), findWord)).toBe('5/16 note');
  expect(valueWords(noteOf('7/16', 1), findWord)).toBe('double-dotted quarter note');
});

test('a move reads out what it did and when', () => {
  const move = {
    thread: 1,
    at: 1.5,
    block: 't1',
    kind: 'forward' as const,
    amount: 100,
    isPenDown: true,
  };

  expect(moveLabel(LABELS, move)).toBe('forward 100, 1.5 seconds, turtle 1');
});
