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

test('a set-temperament base pitch reads as a letter in the octave it sounds in; anything else is C4', () => {
  const read = (name: string, octave: number) => readBasePitch({ name, octave }, PITCHES);

  expect(read('sol', 3)).toEqual({ name: 'G', octave: 3 });
  expect(read('Bb', 2)).toEqual({ name: 'A#', octave: 2 });
  expect(read('Cb', 4)).toEqual({ name: 'B', octave: 3 });
  expect(read('B#', 3)).toEqual({ name: 'C', octave: 4 });
  expect(read('nope', 3)).toEqual({ name: 'C', octave: 4 });
  expect(readBasePitch('C4', PITCHES)).toEqual({ name: 'C', octave: 4 });
});

test("the custom temperament has music's custom ratios and octave, every other one repeats at 2/1", () => {
  const tuning = {
    ...NO_TUNING,
    customTemperament: () => ({ ratios: ['1/1', '1.25', '5/2'], octave: '3/1' }),
  };

  expect(stepsOf('custom', tuning).map((step) => step.ratio)).toEqual([1, 1.25, 2.5]);
  expect(octaveOf('custom', tuning).ratio).toBe(3);
  expect(octaveOf('just', tuning).ratioText).toBe('2/1');
});

test('Play all goes up every step to the octave the temperament repeats at, like 3/1, then back down', () => {
  expect(playAllOrder([1, 1.5, 2.5], 3)).toEqual([1, 1.5, 2.5, 3, 2.5, 1.5, 1]);
});
