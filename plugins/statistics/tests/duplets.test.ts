import type { SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { countDuplets } from '../duplets';
import type { Meter } from '../duplets';

const COMMON_TIME: Meter = { beatsPerBar: 4, beatValue: { top: 1, bottom: 4 } };
const SIX_EIGHT: Meter = { beatsPerBar: 6, beatValue: { top: 1, bottom: 8 } };

function played(
  wholeNotesPlayed: string,
  noteValue: string,
  { thread = 1, pitches = ['sol 4'] } = {},
): SentMessage {
  return {
    name: 'music.notePlayed',
    data: { thread, wholeNotesPlayed, noteValue, pitches, drums: [] },
  };
}

const TWO_DOTTED_NOTES = [played('0', '3/16'), played('3/16', '3/16')];

test('two 3/16 notes in 6/8 are a duplet, and in 4/4 only two dotted notes', () => {
  expect(countDuplets(TWO_DOTTED_NOTES, SIX_EIGHT)).toBe(2);
  expect(countDuplets(TWO_DOTTED_NOTES, COMMON_TIME)).toBe(0);
});

test('6/8 counted as two 3/8 beats has the same duplets', () => {
  const twoBeats = { beatsPerBar: 2, beatValue: { top: 3, bottom: 8 } };

  expect(countDuplets(TWO_DOTTED_NOTES, twoBeats)).toBe(2);
});

test('the two dotted beats of a 6/8 bar are no duplet, but in 3/4 they are', () => {
  const beats = [played('0', '3/8'), played('3/8', '3/8')];

  expect(countDuplets(beats, SIX_EIGHT)).toBe(0);
  expect(countDuplets(beats, { beatsPerBar: 3, beatValue: { top: 1, bottom: 4 } })).toBe(2);
});

test('a meter a block sets counts from there, for its own thread only', () => {
  const toSixEight = {
    name: 'music.meterChanged',
    data: { thread: 1, beatsPerBar: 6, beatValue: '1/8' },
  };
  const other = [played('0', '3/16', { thread: 2 }), played('3/16', '3/16', { thread: 2 })];

  expect(countDuplets([toSixEight, ...TWO_DOTTED_NOTES, ...other], COMMON_TIME)).toBe(2);
});

test('one such note alone, or two with another between, make no duplet', () => {
  const apart = [played('0', '3/16'), played('3/16', '1/8'), played('5/16', '3/16')];

  expect(countDuplets(apart, SIX_EIGHT)).toBe(0);
});

test('a rest in a duplet is not counted, but the note beside it is', () => {
  const withRest = [played('0', '3/16', { pitches: [] }), played('3/16', '3/16')];

  expect(countDuplets(withRest, SIX_EIGHT)).toBe(1);
});
