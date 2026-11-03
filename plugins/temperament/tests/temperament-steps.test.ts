import { expect, test } from 'vitest';
import { baseHertz, readBasePitch } from '../base-pitch';
import { playAllOrder } from '../play-steps';
import type { MusicTuningService } from '../../music/services';
import { centsFromEqual, octaveOf, stepsOf } from '../temperament-steps';
import { PITCHES } from './pitches-stand-in';

// These temperaments are worked out by the tool itself, so music's service is never asked.
const NO_TUNING: MusicTuningService = {
  ratiosOf: () => undefined,
  customTemperament: () => ({ ratios: [], octave: '2/1' }),
  customTemperamentChanges: () => undefined,
};

test('equal temperament has 12 steps of exactly 100 cents', () => {
  const steps = stepsOf('equal', NO_TUNING);

  expect(steps).toHaveLength(12);
  expect(steps[7]?.cents).toBeCloseTo(700);
});

test('just intonation’s fifth is 3/2, about 2 cents above the equal fifth', () => {
  const fifth = stepsOf('just', NO_TUNING)[7];

  expect(fifth?.ratioText).toBe('3/2');
  expect(centsFromEqual(fifth?.cents ?? 0)).toBeCloseTo(1.955, 3);
});

test('quarter-comma meantone’s major third is a pure 5/4', () => {
  expect(stepsOf('meantone', NO_TUNING)[4]?.ratio).toBeCloseTo(5 / 4, 10);
});

test('equal-19 has 19 steps, the first one 1200/19 cents', () => {
  const steps = stepsOf('equal-19', NO_TUNING);

  expect(steps).toHaveLength(19);
  expect(steps[1]?.cents).toBeCloseTo(1200 / 19);
});

test('a set-temperament base pitch reads as a letter; anything else is C4', () => {
  expect(readBasePitch({ name: 'sol', octave: 3 }, PITCHES)).toEqual({ name: 'G', octave: 3 });
  expect(readBasePitch({ name: 'Bb', octave: 2 }, PITCHES)).toEqual({ name: 'A#', octave: 2 });
  expect(readBasePitch({ name: 'nope', octave: 3 }, PITCHES)).toEqual({ name: 'C', octave: 4 });
  expect(readBasePitch('C4', PITCHES)).toEqual({ name: 'C', octave: 4 });
});

test('a base pitch spelled across the octave line keeps the octave it sounds in: Cb 4 is B 3, B# 3 is C 4', () => {
  expect(readBasePitch({ name: 'Cb', octave: 4 }, PITCHES)).toEqual({ name: 'B', octave: 3 });
  expect(readBasePitch({ name: 'B#', octave: 3 }, PITCHES)).toEqual({ name: 'C', octave: 4 });
});

test('the base pitch’s hertz is equal temperament from A4 at 440 Hz', () => {
  expect(baseHertz({ name: 'A', octave: 4 }, PITCHES)).toBe(440);
  expect(baseHertz({ name: 'C', octave: 4 }, PITCHES)).toBeCloseTo(261.63, 2);
});

test('Play all goes up every step, plays the octave, then comes back down', () => {
  expect(playAllOrder([1, 1.5], 2)).toEqual([1, 1.5, 2, 1.5, 1]);
});

test("custom steps are music's custom ratios as written, decimals included", () => {
  const tuning = {
    ...NO_TUNING,
    customTemperament: () => ({ ratios: ['1/1', '1.25'], octave: '2/1' }),
  };

  expect(stepsOf('custom', tuning).map((step) => step.ratio)).toEqual([1, 1.25]);
});

test("the custom temperament repeats at music's custom octave, every other one at 2/1", () => {
  const tuning = {
    ...NO_TUNING,
    customTemperament: () => ({ ratios: ['1/1', '5/2'], octave: '3/1' }),
  };

  expect(octaveOf('custom', tuning).ratio).toBe(3);
  expect(octaveOf('just', tuning).ratioText).toBe('2/1');
});

test('Play all goes up to the octave the temperament repeats at, like 3/1', () => {
  expect(playAllOrder([1, 2.5], 3)).toEqual([1, 2.5, 3, 2.5, 1]);
});
