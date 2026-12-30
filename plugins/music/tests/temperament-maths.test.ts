import { expect, test } from 'vitest';
import { intervalName } from '../interval-names';
import { C4_SEMITONE, hertzOf } from '../pitch-hertz';
import type { Tuning } from '../pitch-hertz';
import type { PitchValue } from '../pitch-names';
import { scaleStepsBetween, semitoneOfDegree } from '../scales';
import { CUSTOM_OCTAVE_SETTING, CUSTOM_TEMPERAMENT_SETTING } from '../settings';
import {
  EQUAL_TEMPERAMENT,
  octaveRatioOf,
  ratiosOf,
  TEMPERAMENT_NAMES,
  writtenRatiosOf,
} from '../temperaments';
import { tunedHertz } from '../tuned-hertz';

const C4: PitchValue = { name: 'C', octave: 4 };
const C_MAJOR = { tonic: 0, offsets: [0, 2, 4, 5, 7, 9, 11] };

function custom(ratios: string, octave = '2/1') {
  return { ratios, octave };
}

function tuningIn(name: string, base = C4, saved = custom('1/1 9/8 5/4')): Tuning {
  const ratios = ratiosOf(name, saved);
  if (ratios === undefined) throw new Error(`${name} is not a temperament`);
  return {
    key: { tonic: 'C', mode: 'major' },
    scale: C_MAJOR,
    isMovableDo: false,
    a4: 440,
    temperament: { name, ratios, octaveRatio: octaveRatioOf(name, saved), base },
  };
}

function hertzIn(name: string, pitchName: string, octave: number, base = C4): number {
  return tunedHertz({ name: pitchName, octave }, tuningIn(name, base));
}

test('the temperaments are the ones we offer, with two meantones: 19 and 21 steps', () => {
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
    'meantone-third',
    'meantone-quarter',
    'custom',
  ]);
  expect(TEMPERAMENT_NAMES.map((name) => ratiosOf(name, custom('1/1 9/8'))?.length)).toEqual([
    12, 12, 12, 12, 5, 7, 17, 19, 31, 19, 21, 2,
  ]);
});

test('equal temperament gives exactly the hertz counted from A4 for every pitch', () => {
  const tuning = { ...tuningIn('equal'), temperament: EQUAL_TEMPERAMENT };
  for (let octave = 0; octave < 10; octave++) {
    expect(tunedHertz({ name: 'G', octave }, tuning)).toBe(hertzOf(octave * 12 + 7, 440));
  }
});

test('just intonation counts from A, so C4 is 264 Hz, with a pure fifth and third above it', () => {
  expect(hertzIn('just', 'C', 4)).toBeCloseTo(264, 9);
  expect(hertzIn('just', 'G', 4)).toBeCloseTo(396, 9);
  expect(hertzIn('just', 'E', 4)).toBeCloseTo(330, 9);
  expect(hertzIn('just', 'A', 5)).toBeCloseTo(880, 9);
});

// B♭ is 16/9, a Pythagorean seventh, not 9/5.
test('just intonation tunes by the interval above the base: B♭ is a five-limit minor seventh, 9/5', () => {
  expect(hertzIn('just', 'Bb', 4)).toBeCloseTo((264 * 9) / 5, 9);
});

test('Pythagorean tuning counts from A, and its major third is 81/64', () => {
  const c4 = (440 * 16) / 27;
  expect(hertzIn('pythagorean', 'C', 4)).toBeCloseTo(c4, 9);
  expect(hertzIn('pythagorean', 'E', 4)).toBeCloseTo((c4 * 81) / 64, 9);
});

// 1/3-comma meantone is close to 19 equal steps, but not the same tuning.
test('1/3-comma meantone tells C♯ from D♭, and its minor third is pure, 6/5', () => {
  const fifth = 1.5 / (81 / 80) ** (1 / 3);
  const c4 = hertzIn('meantone-third', 'C', 4);
  expect(hertzIn('meantone-third', 'G', 4) / c4).toBeCloseTo(fifth, 12);
  expect(hertzIn('meantone-third', 'C#', 4) / c4).toBeCloseTo(fifth ** 7 / 16, 12);
  expect(hertzIn('meantone-third', 'Db', 4) / c4).toBeCloseTo(8 / fifth ** 5, 12);
  expect(hertzIn('meantone-third', 'Eb', 4) / c4).toBeCloseTo(6 / 5, 12);
});

// Quarter-comma meantone is not pure five-limit ratios like 9/8 and 3/2, which would be just intonation.
test('quarter-comma meantone narrows every fifth to 5^(1/4), so its major third is pure and its tone half of it', () => {
  const fifth = 5 ** (1 / 4);
  const c4 = hertzIn('meantone-quarter', 'C', 4);
  expect(hertzIn('meantone-quarter', 'G', 4) / c4).toBeCloseTo(fifth, 12);
  expect(hertzIn('meantone-quarter', 'E', 4) / c4).toBeCloseTo(5 / 4, 12);
  expect(hertzIn('meantone-quarter', 'D', 4) / c4).toBeCloseTo(Math.sqrt(5) / 2, 12);
  expect(hertzIn('meantone-quarter', 'C#', 4) / c4).toBeCloseTo(fifth ** 7 / 16, 12);
  expect(hertzIn('meantone-quarter', 'Fb', 4) / c4).toBeCloseTo(32 / 25, 12);
  expect(hertzIn('meantone-quarter', 'A', 4)).toBeCloseTo(440, 9);
});

// Just and Pythagorean tuning each tell C♯ and D♭ apart.
test('just intonation and Pythagorean tuning tell a chromatic semitone from a diatonic one', () => {
  const justC4 = hertzIn('just', 'C', 4);
  expect(hertzIn('just', 'C#', 4) / justC4).toBeCloseTo(25 / 24, 12);
  expect(hertzIn('just', 'Db', 4) / justC4).toBeCloseTo(16 / 15, 12);
  expect(hertzIn('just', 'Gb', 4) / justC4).toBeCloseTo(64 / 45, 12);
  expect(hertzIn('just', 'G#', 4) / justC4).toBeCloseTo(25 / 16, 12);
  const pythagoreanC4 = hertzIn('pythagorean', 'C', 4);
  expect(hertzIn('pythagorean', 'C#', 4) / pythagoreanC4).toBeCloseTo(2187 / 2048, 12);
  expect(hertzIn('pythagorean', 'Db', 4) / pythagoreanC4).toBeCloseTo(256 / 243, 12);
  expect(hertzIn('pythagorean', 'Bbb', 4) / pythagoreanC4).toBeCloseTo(2 ** 15 / 3 ** 9, 12);
});

test('B♯3 is a little below C4 in just intonation, by a diesis, 128/125', () => {
  expect(hertzIn('just', 'C', 4) / hertzIn('just', 'B#', 3)).toBeCloseTo(128 / 125, 12);
});

test('our quarter-comma meantone has a pure major third, from four fifths of 5^(1/4)', () => {
  const c4 = hertzIn('meantone', 'C', 4);
  expect(c4).toBeCloseTo(hertzOf(C4_SEMITONE, 440), 9);
  expect(hertzIn('meantone', 'E', 4) / c4).toBeCloseTo(5 / 4, 12);
  expect(hertzIn('meantone', 'G', 4) / c4).toBeCloseTo(5 ** (1 / 4), 12);
});

test('equal temperaments keep A4 at the A4 setting and step by each name: 19 steps tell C♯ from D♭', () => {
  expect(hertzIn('equal-19', 'A', 4)).toBeCloseTo(440, 9);
  expect(hertzIn('equal-19', 'C#', 5) / hertzIn('equal-19', 'C', 5)).toBeCloseTo(2 ** (1 / 19), 12);
  expect(hertzIn('equal-19', 'Db', 5) / hertzIn('equal-19', 'C', 5)).toBeCloseTo(2 ** (2 / 19), 12);
  expect(hertzIn('equal-5', 'A', 4)).toBeCloseTo(440, 9);
});

// Each step count names its notes by its own fifth (7 of 12, 10 of 17, 11 of 19, 18 of 31), not by hand.
test.each([
  { steps: 17, name: 'C#', above: 2 },
  { steps: 17, name: 'Db', above: 1 },
  { steps: 19, name: 'E#', above: 7 },
  { steps: 19, name: 'Cb', above: -1 },
  { steps: 31, name: 'C#', above: 2 },
  { steps: 31, name: 'Db', above: 3 },
  { steps: 31, name: 'E#', above: 12 },
  { steps: 31, name: 'Fb', above: 11 },
  { steps: 31, name: 'B#', above: 30 },
])('in $steps equal steps, $name is $above steps above C', ({ steps, name, above }) => {
  const c4 = hertzIn(`equal-${String(steps)}`, 'C', 4);
  const ratio = hertzIn(`equal-${String(steps)}`, name, 4) / c4;
  expect(Math.log2(ratio) * steps).toBeCloseTo(above, 9);
});

test('a base pitch other than C takes its hertz from A too: G4 is 396 in just intonation, and D5 a fifth above', () => {
  const g4 = { name: 'G', octave: 4 };
  expect(hertzIn('just', 'G', 4, g4)).toBeCloseTo(396, 9);
  expect(hertzIn('just', 'D', 5, g4)).toBeCloseTo(594, 9);
});

test('a custom temperament reads ratios starting at 1/1, each bigger than the last, all below 2/1', () => {
  expect(ratiosOf('custom', custom('1/1 9/8 5/4 3/2'))).toEqual([1, 9 / 8, 5 / 4, 3 / 2]);
  expect(ratiosOf('custom', custom(' 1, 1.2, 1.5 '))).toEqual([1, 1.2, 1.5]);
  expect(ratiosOf('custom', custom('9/8 5/4'))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1 5/4 9/8'))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1 3/2 2/1'))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1 lots'))).toBeUndefined();
  expect(ratiosOf('custom', custom(''))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1 6/5'))).toEqual([1, 6 / 5]);
  expect(ratiosOf('no-such-tuning', custom('1/1'))).toBeUndefined();
});

test('a custom octave of 3/1 lets the steps go above 2/1, but not up to it, and must be above 1/1', () => {
  expect(ratiosOf('custom', custom('1/1 3/2 5/2', '3/1'))).toEqual([1, 3 / 2, 5 / 2]);
  expect(ratiosOf('custom', custom('1/1 3/2 3/1', '3/1'))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1', '1/1'))).toBeUndefined();
  expect(ratiosOf('custom', custom('1/1', 'wide'))).toBeUndefined();
});

test('a custom octave of 3/1 plays a step three times higher an octave up, and a third an octave down', () => {
  const tritave = tuningIn('custom', C4, custom('1/1 3/2', '3/1'));
  const c4 = tunedHertz({ name: 'C', octave: 4 }, tritave);

  expect(c4).toBeCloseTo(hertzOf(C4_SEMITONE, 440), 9);
  expect(tunedHertz({ name: 'C', octave: 5 }, tritave)).toBeCloseTo(c4 * 3, 9);
  expect(tunedHertz({ name: 'C', octave: 3 }, tritave)).toBeCloseTo(c4 / 3, 9);
  expect(tunedHertz({ name: 'F#', octave: 5 }, tritave)).toBeCloseTo(c4 * 3 * 1.5, 9);
});

test('every other temperament repeats at 2/1, whatever the custom octave', () => {
  const tritave = custom('1/1 3/2', '3/1');

  expect(octaveRatioOf('custom', tritave)).toBe(3);
  expect(TEMPERAMENT_NAMES.filter((name) => octaveRatioOf(name, tritave) !== 2)).toEqual([
    'custom',
  ]);
  expect(octaveRatioOf('custom', custom('1/1'))).toBe(2);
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

test('just and Pythagorean are written as fractions; equal and meantone have none', () => {
  expect(writtenRatiosOf('just')?.[7]).toBe('3/2');
  expect(writtenRatiosOf('pythagorean')).toEqual([
    ...['1/1', '256/243', '9/8', '32/27', '81/64', '4/3'],
    ...['729/512', '3/2', '128/81', '27/16', '16/9', '243/128'],
  ]);
  expect(writtenRatiosOf('equal')).toBeUndefined();
  expect(writtenRatiosOf('meantone-third')).toBeUndefined();
  expect(writtenRatiosOf('no-such-temperament')).toBeUndefined();
});

test('Settings refuses a custom temperament or octave that can not be read, and takes the ones it starts with', () => {
  const { isReadable: isListReadable, default: list } = CUSTOM_TEMPERAMENT_SETTING;
  const { isReadable: isOctaveReadable, default: octave } = CUSTOM_OCTAVE_SETTING;

  expect(['banana', '', '3/2 1/1', '1/1 5/4 0'].filter(isListReadable)).toEqual([]);
  expect(['banana', '', '1/1'].filter(isOctaveReadable)).toEqual([]);
  expect([isListReadable(list), isOctaveReadable(octave)]).toEqual([true, true]);
});
