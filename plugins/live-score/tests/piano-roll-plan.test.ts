import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { LiveNote } from '../live-score';
import { isBlackKey, keyName, keyY, planPianoRoll, rollKeys } from '../piano-roll-plan';

function noteOf(pitches: string[]): LiveNote {
  return {
    thread: 1,
    instrument: '',
    start: 0,
    length: 0.5,
    wholeNotesPlayed: makeFraction(0, 1),
    noteValue: makeFraction(1, 4),
    block: 'n1',
    pitches: pitches.map((text) => ({
      text,
      block: 'p1',
      isHeld: false,
      shift: 0,
      tiedBlocks: [],
    })),
    drums: [],
    shift: 0,
    bar: 1,
  };
}

function rollOf(notes: LiveNote[]) {
  const roll = planPianoRoll(notes, 440);
  if (roll === undefined) throw new Error('no roll');
  return roll;
}

const C4 = 48;

test('the roll shows one row per key, from a key above the highest pitch to a key below the lowest', () => {
  const roll = rollOf([noteOf(['C 4', 'E 4'])]);

  expect(rollKeys(roll)).toEqual([53, 52, 51, 50, 49, 48, 47]);
});

test('a pitch with cents sits at its true height between two rows, and says how far it is from the key', () => {
  const roll = rollOf([noteOf(['C 4 +50¢'])]);
  const bar = roll.bars[0];

  expect(bar?.semitones).toBe(C4 + 0.5);
  expect(keyY(roll, C4 + 0.5)).toBe((keyY(roll, C4) + keyY(roll, C4 + 1)) / 2);
  expect(bar?.centsFromKey).toBe(-50);
});

test('a pitch that says its hertz sits at the height it really sounds, not at its name', () => {
  const note = noteOf(['E♯ 4']);
  // A 19-step E♯ 4 sounds 6/19 of an octave above C 4, between E and F.
  const hz = 261.6255653 * 2 ** (6 / 19);
  note.pitches = [{ text: 'E♯ 4', block: 'p1', hz, isHeld: false, shift: 0, tiedBlocks: [] }];
  expect(rollOf([note]).bars[0]?.semitones).toBeCloseTo(C4 + (6 * 12) / 19);
});

test('with A4 at 432 Hz, a pitch played at 432 Hz sits right on the A4 row, as the staff spells it', () => {
  const note = noteOf(['la 4']);
  note.pitches = [{ text: 'la 4', block: 'p1', hz: 432, isHeld: false, shift: 0, tiedBlocks: [] }];

  const bar = planPianoRoll([note], 432)?.bars[0];

  expect(bar?.nearestKey).toBe(C4 + 9);
  expect(bar?.centsFromKey).toBe(0);
});

test('rows are named by key, with sharps for the black keys', () => {
  expect(keyName(C4)).toBe('C4');
  expect(keyName(C4 + 6)).toBe('F♯4');
  expect(isBlackKey(C4 + 1)).toBe(true);
  expect(isBlackKey(C4 + 4)).toBe(false);
});

test('a pitch a tie held on is a bar marked held, so it is drawn joined to the bar before', () => {
  const held = noteOf(['C 4']);
  held.pitches = [{ text: 'C 4', block: 'p2', isHeld: true, shift: 0, tiedBlocks: [] }];

  const roll = rollOf([noteOf(['C 4']), held]);

  expect(roll.bars.map((bar) => bar.isHeld)).toEqual([false, true]);
});

test('a pitch in octave 100,000 gives a roll of at most 1,000 keys, from the top', () => {
  const roll = rollOf([noteOf(['C 4', 'C 100000'])]);

  expect(rollKeys(roll)).toHaveLength(1000);
  expect(rollKeys(roll)[0]).toBe(roll.top);
});
