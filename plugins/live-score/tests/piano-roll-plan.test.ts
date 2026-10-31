import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveNote } from '../live-score';
import { isBlackKey, keyName, keyY, planPianoRoll, rollKeys } from '../piano-roll-plan';
import { planPitchStaff } from '../pitch-staff-plan';

function noteOf(pitches: string[]): LiveNote {
  return {
    thread: 1,
    start: 0,
    length: 0.5,
    wholeNotesPlayed: makeFraction(0, 1),
    noteValue: makeFraction(1, 4),
    block: 'n1',
    pitches: pitches.map((text) => ({ text, block: 'p1' })),
    drums: [],
    bar: 1,
  };
}

function rollOf(pitches: string[]) {
  const staff = planPitchStaff([noteOf(pitches)]);
  if (staff === undefined) throw new Error('no staff');
  return planPianoRoll(staff);
}

const C4 = 48;

test('the roll shows one row per key, from a key above the highest pitch to a key below the lowest', () => {
  const roll = rollOf(['C 4', 'E 4']);

  expect(rollKeys(roll)).toEqual([53, 52, 51, 50, 49, 48, 47]);
});

test('a pitch with cents sits at its true height between two rows, and says how far it is from the key', () => {
  const roll = rollOf(['C 4 +50¢']);
  const bar = roll.bars[0];

  expect(bar?.semitones).toBe(C4 + 0.5);
  expect(keyY(roll, C4 + 0.5)).toBe((keyY(roll, C4) + keyY(roll, C4 + 1)) / 2);
  expect(bar?.centsFromKey).toBe(-50);
});

test('rows are named by key, with sharps for the black keys', () => {
  expect(keyName(C4)).toBe('C4');
  expect(keyName(C4 + 6)).toBe('F♯4');
  expect(isBlackKey(C4 + 1)).toBe(true);
  expect(isBlackKey(C4 + 4)).toBe(false);
});
