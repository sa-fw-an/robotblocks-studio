import { expect, test } from 'vitest';
import { addTap, ballPlace, fasterTempo, keepTempo, slowerTempo } from '../tempo-model';

test('faster and slower change the tempo by a tenth, as v3’s buttons do', () => {
  expect(fasterTempo(90)).toBe(99);
  expect(slowerTempo(90)).toBe(81);
});

test('a tempo stays from 30 to 1000, like music’s tempo blocks', () => {
  expect(keepTempo(5)).toBe(30);
  expect(keepTempo(5000)).toBe(1000);
  expect(slowerTempo(30)).toBe(30);
});

test('one tap sets nothing; taps half a second apart make 120', () => {
  const first = addTap([], 1000);
  const second = addTap(first.times, 1500);
  const third = addTap(second.times, 2000);

  expect(first.bpm).toBeUndefined();
  expect(third.bpm).toBe(120);
});

test('a tap more than 2 seconds after the last starts a new count', () => {
  expect(addTap([1000, 1500], 5000)).toEqual({ times: [5000], bpm: undefined });
});

test('only the last 5 taps count', () => {
  expect(addTap([0, 500, 1000, 1500, 2000], 2500).times).toEqual([500, 1000, 1500, 2000, 2500]);
});

test('the ball crosses once a beat, then comes back', () => {
  expect(ballPlace(0.25)).toBe(0.25);
  expect(ballPlace(1.25)).toBe(0.75);
});
