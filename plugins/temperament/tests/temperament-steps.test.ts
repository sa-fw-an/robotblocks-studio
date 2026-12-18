import { expect, test } from 'vitest';
import { readBasePitch } from '../base-pitch';
import { playAllOrder } from '../play-steps';
import type { MusicTuningService } from '../../music/services';
import { centsFromEqual, octaveOf, stepsOf } from '../temperament-steps';
import { PITCHES } from './pitches-stand-in';

const NO_TUNING: MusicTuningService = {
  temperamentNames: () => [],
  namedTemperaments: () => [],
  writtenRatiosOf: () => undefined,
  ratiosOf: () => undefined,
  customTemperament: () => ({ ratios: [], octave: '2/1' }),
  customTemperamentChanges: () => undefined,
  newTemperamentChanges: () => undefined,
  renameTemperamentChanges: () => undefined,
  baseHertz: () => 0,
};

test("a temperament music writes as fractions keeps music's words, like 3/2", () => {
  const tuning = { ...NO_TUNING, writtenRatiosOf: () => ['1/1', '3/2'] };
  const fifth = stepsOf('just', tuning)[1];

  expect(fifth?.ratioText).toBe('3/2');
  expect(centsFromEqual(fifth?.cents ?? 0)).toBeCloseTo(1.955, 3);
});

test("any other temperament shows music's ratios as decimals with their cents", () => {
  const tuning = { ...NO_TUNING, ratiosOf: () => [1, 2 ** (1 / 19)] };
  const steps = stepsOf('equal-19', tuning);

  expect(steps[1]?.ratioText).toBe('1.0372');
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
