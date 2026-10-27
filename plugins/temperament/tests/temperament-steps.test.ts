import { expect, test } from 'vitest';
import { baseHertz, readBasePitch, semitoneOfName } from '../base-pitch';
import { playAllOrder } from '../play-steps';
import { centsFromEqual, stepsOf } from '../temperament-steps';

test('equal temperament has 12 steps of exactly 100 cents', () => {
  const steps = stepsOf('equal');

  expect(steps).toHaveLength(12);
  expect(steps[7]?.cents).toBeCloseTo(700);
});

test('just intonation’s fifth is 3/2, about 2 cents above the equal fifth', () => {
  const fifth = stepsOf('just')[7];

  expect(fifth?.ratioText).toBe('3/2');
  expect(centsFromEqual(fifth?.cents ?? 0)).toBeCloseTo(1.955, 3);
});

test('quarter-comma meantone’s major third is a pure 5/4', () => {
  expect(stepsOf('meantone')[4]?.ratio).toBeCloseTo(5 / 4, 10);
});

test('equal-19 has 19 steps, the first one 1200/19 cents', () => {
  const steps = stepsOf('equal-19');

  expect(steps).toHaveLength(19);
  expect(steps[1]?.cents).toBeCloseTo(1200 / 19);
});

test('pitch names read in letters or solfège, with sharps and flats', () => {
  expect(semitoneOfName('G#')).toBe(8);
  expect(semitoneOfName('sol')).toBe(7);
  expect(semitoneOfName('Bb')).toBe(10);
  expect(semitoneOfName('nope')).toBeUndefined();
});

test('a set-temperament base pitch reads as a letter; anything else is C4', () => {
  expect(readBasePitch({ name: 'sol', octave: 3 })).toEqual({ name: 'G', octave: 3 });
  expect(readBasePitch('C4')).toEqual({ name: 'C', octave: 4 });
});

test('the base pitch’s hertz is equal temperament from A4 at 440 Hz', () => {
  expect(baseHertz({ name: 'A', octave: 4 })).toBe(440);
  expect(baseHertz({ name: 'C', octave: 4 })).toBeCloseTo(261.63, 2);
});

test('Play all goes up every step, plays the octave, then comes back down', () => {
  expect(playAllOrder([1, 1.5])).toEqual([1, 1.5, 2, 1.5, 1]);
});
