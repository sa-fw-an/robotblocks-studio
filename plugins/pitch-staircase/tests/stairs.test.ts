import { expect, test } from 'vitest';
import { nearestPitch } from '../stair-pitch';
import { isInRange, nextStair, readRatioNumber, readSetupStairs } from '../stairs';
import { chordSteps, scaleSteps } from '../use-stair-player';
import { PITCHES } from './pitches-stand-in';

const SOL_3 = {
  id: 'b1',
  block: { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 3 } } },
};
const HERTZ_440 = { id: 'b2', block: { name: 'music.hertz', slots: { hz: 440 } } };

test('each pitch or hertz block inside gives a stair, highest first', () => {
  const stairs = readSetupStairs([SOL_3, HERTZ_440], PITCHES);

  expect(stairs.map((stair) => Math.round(stair.hz))).toEqual([440, 196]);
});

test('with nothing inside there is one stair at sol 3, as v3’s block holds', () => {
  expect(readSetupStairs([], PITCHES).map((stair) => Math.round(stair.hz))).toEqual([196]);
});

test('a stair made by 3/2 twice has the ratio 9/4, and 2/3 back gives 3/2', () => {
  const [sol] = readSetupStairs([SOL_3], PITCHES);
  if (sol === undefined) throw new Error('no stair');
  const twice = nextStair(nextStair(sol, { top: 3, bottom: 2 }), { top: 3, bottom: 2 });
  const back = nextStair(twice, { top: 2, bottom: 3 });

  expect([twice.top, twice.bottom]).toEqual([9, 4]);
  expect([back.top, back.bottom]).toEqual([3, 2]);
  expect(back.hz).toBeCloseTo(sol.hz * 1.5);
});

test('a stair is in range from A0 (27.5 Hz) to C10 (16744.04 Hz)', () => {
  const stair = { fromHz: 440, top: 1, bottom: 1 };

  expect(isInRange({ ...stair, hz: 27.5 })).toBe(true);
  expect(isInRange({ ...stair, hz: 20 })).toBe(false);
  expect(isInRange({ ...stair, hz: 17000 })).toBe(false);
});

test('a fifth above sol 3 is near re 4, two cents sharp', () => {
  const sol = PITCHES.hertzOfSemitones(43);

  expect(nearestPitch(sol * 1.5)).toEqual({ name: 're', octave: 4, cents: 2 });
  expect(nearestPitch(sol * 2)).toEqual({ name: 'sol', octave: 4, cents: 0 });
});

test('a pitch block whose name music cannot read gives no stair', () => {
  const unknown = {
    id: 'b3',
    block: { name: 'music.pitch', slots: { pitch: { name: 'H', octave: 4 } } },
  };

  expect(readSetupStairs([unknown, HERTZ_440], PITCHES).map((stair) => stair.hz)).toEqual([440]);
});

test('a typed ratio number must be a whole number above 0', () => {
  expect(readRatioNumber('5', 3)).toBe(5);
  expect(readRatioNumber('0', 3)).toBe(3);
  expect(readRatioNumber('', 2)).toBe(2);
});

test('the scale plays from the lowest stair up to the highest and back down; the chord plays all at once', () => {
  expect(scaleSteps(3)).toEqual([[2], [1], [0], [1], [2]]);
  expect(chordSteps(3)).toEqual([[0, 1, 2]]);
});
