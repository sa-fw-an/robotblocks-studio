import { expect, test } from 'vitest';
import { findPitch } from '../find-pitch';

const RATE = 44100;

function tone(hz: number, seconds: number): Float32Array {
  const samples = new Float32Array(Math.round(RATE * seconds));
  return samples.map((_sample, index) => Math.sin((2 * Math.PI * hz * index) / RATE));
}

test('a test tone at A4 reads as 440 Hz', () => {
  expect(findPitch(tone(440, 0.5), RATE)).toBeCloseTo(440, 0);
});

test('a low and a high tone read right too', () => {
  expect(findPitch(tone(110, 0.5), RATE)).toBeCloseTo(110, 0);
  expect(findPitch(tone(1046.5, 0.5), RATE)).toBeCloseTo(1046.5, 0);
});

test('the pitch is read from the loudest part, after a quiet start', () => {
  const quietStart = new Float32Array(RATE / 2);
  const sound = new Float32Array([...quietStart, ...tone(330, 0.5)]);

  expect(findPitch(sound, RATE)).toBeCloseTo(330, 0);
});

test('silence, or a sound too short to measure, has no pitch', () => {
  expect(findPitch(new Float32Array(RATE), RATE)).toBeUndefined();
  expect(findPitch(tone(440, 0.01), RATE)).toBeUndefined();
});
