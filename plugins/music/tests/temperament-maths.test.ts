import { expect, test } from 'vitest';
import { intervalName } from '../interval-names';
import { C4_SEMITONE, hertzOf } from '../pitch-hertz';
import { scaleStepsBetween, semitoneOfDegree } from '../scales';
import {
  EQUAL_TEMPERAMENT,
  ratiosOf,
  readCustomRatios,
  TEMPERAMENT_NAMES,
  tunedHertz,
} from '../temperaments';

const C4_HZ = hertzOf(C4_SEMITONE, 440);
const C_MAJOR = { tonic: 0, offsets: [0, 2, 4, 5, 7, 9, 11] };

function temperament(name: string) {
  const ratios = ratiosOf(name, '');
  if (ratios === undefined) throw new Error(`${name} is not a temperament`);
  return { name, ratios, base: C4_SEMITONE };
}

function ratioAbove(name: string, semitones: number): number {
  return tunedHertz(C4_SEMITONE + semitones, temperament(name), 440) / C4_HZ;
}

test('the temperaments are the ones 07 §8 lists: equal (12, 5, 7, 17, 19, 31 steps), just, Pythagorean, meantone and custom', () => {
  expect(TEMPERAMENT_NAMES).toEqual([
    'equal',
    'just',
    'pythagorean',
    'meantone',
    'equal-5',
    'equal-7',
    'equal-17',
    'equal-19',
    'equal-31',
    'custom',
  ]);
  expect(TEMPERAMENT_NAMES.map((name) => ratiosOf(name, '1/1 9/8')?.length)).toEqual([
    12, 12, 12, 12, 5, 7, 17, 19, 31, 2,
  ]);
});

test('equal temperament gives exactly the first-release hertz for every pitch', () => {
  for (let semitone = 0; semitone < 120; semitone++) {
    expect(tunedHertz(semitone, EQUAL_TEMPERAMENT, 440)).toBe(hertzOf(semitone, 440));
  }
});

test('just intonation has a pure fifth (3/2) and a pure major third (5/4) above its base', () => {
  expect(ratioAbove('just', 7)).toBeCloseTo(3 / 2, 12);
  expect(ratioAbove('just', 4)).toBeCloseTo(5 / 4, 12);
  expect(ratioAbove('just', 12 + 9)).toBeCloseTo(2 * (5 / 3), 12);
});

test('Pythagorean tuning has pure fifths, and its major third is 81/64', () => {
  expect(ratioAbove('pythagorean', 7)).toBeCloseTo(3 / 2, 12);
  expect(ratioAbove('pythagorean', 4)).toBeCloseTo(81 / 64, 12);
});

test('quarter-comma meantone has a pure major third, from four fifths of 5^(1/4)', () => {
  expect(ratioAbove('meantone', 4)).toBeCloseTo(5 / 4, 12);
  expect(ratioAbove('meantone', 7)).toBeCloseTo(5 ** (1 / 4), 12);
  expect(ratioAbove('meantone', 12)).toBeCloseTo(2, 12);
});

test('a temperament with other than 12 steps plays each named pitch at its nearest step', () => {
  expect(ratioAbove('equal-19', 1)).toBeCloseTo(2 ** (2 / 19), 12);
  expect(ratioAbove('equal-19', 7)).toBeCloseTo(2 ** (11 / 19), 12);
  expect(ratioAbove('equal-5', -12)).toBeCloseTo(1 / 2, 12);
});

test('the base pitch keeps its equal-temperament hertz, so a temperament can start from any pitch', () => {
  const fromG4 = { ...temperament('just'), base: C4_SEMITONE + 7 };

  expect(tunedHertz(C4_SEMITONE + 7, fromG4, 440)).toBeCloseTo(hertzOf(C4_SEMITONE + 7, 440), 12);
  expect(tunedHertz(C4_SEMITONE + 14, fromG4, 440)).toBeCloseTo(
    (hertzOf(C4_SEMITONE + 7, 440) * 3) / 2,
    12,
  );
});

test('a custom temperament reads ratios starting at 1/1, each bigger than the last, all below 2/1', () => {
  expect(readCustomRatios('1/1 9/8 5/4 3/2')).toEqual([1, 9 / 8, 5 / 4, 3 / 2]);
  expect(readCustomRatios(' 1, 1.2, 1.5 ')).toEqual([1, 1.2, 1.5]);
  expect(readCustomRatios('9/8 5/4')).toBeUndefined();
  expect(readCustomRatios('1/1 5/4 9/8')).toBeUndefined();
  expect(readCustomRatios('1/1 3/2 2/1')).toBeUndefined();
  expect(readCustomRatios('1/1 lots')).toBeUndefined();
  expect(readCustomRatios('')).toBeUndefined();
  expect(ratiosOf('custom', '1/1 6/5')).toEqual([1, 6 / 5]);
  expect(ratiosOf('no-such-tuning', '1/1')).toBeUndefined();
});

test('scale degrees count from the tonic in octave 0, and scale steps can be measured', () => {
  expect(semitoneOfDegree(4 * 7 + 4, C_MAJOR)).toBe(C4_SEMITONE + 7);
  expect(semitoneOfDegree(-1, C_MAJOR)).toBe(-1);
  expect(scaleStepsBetween(C4_SEMITONE + 7, C4_SEMITONE + 12, C_MAJOR)).toBe(3);
  expect(scaleStepsBetween(C4_SEMITONE + 12, C4_SEMITONE, C_MAJOR)).toBe(-7);
});

test('intervals are named in music notation from their scale steps and semitones', () => {
  expect(intervalName(0, 0)).toBe('P1');
  expect(intervalName(2, 4)).toBe('M3');
  expect(intervalName(2, 3)).toBe('m3');
  expect(intervalName(3, 6)).toBe('A4');
  expect(intervalName(4, 6)).toBe('d5');
  expect(intervalName(4, 7)).toBe('P5');
  expect(intervalName(-4, -7)).toBe('P5');
  expect(intervalName(7, 12)).toBe('P8');
  expect(intervalName(9, 16)).toBe('M10');
});
