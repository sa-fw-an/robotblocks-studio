import { expect, test } from 'vitest';
import { findPitch, findVoicePitch } from '../find-pitch';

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

// A voice in a short window, with noise this many times as loud as it.
function noisyVoice(hz: number, noise: number): Float32Array {
  const samples = tone(hz, 0.05);
  // A small scrambler, so every test run hears the same noise.
  let scrambled = 1;
  return samples.map((sample, index) => {
    const overtone = 0.6 * Math.sin((4 * Math.PI * hz * index) / RATE);
    scrambled = (scrambled * 48271) % 2147483647;
    return sample + overtone + (scrambled / 1073741824 - 1) * noise;
  });
}

test('a voice is read through noise that hides it from the exact finder, at its own octave', () => {
  const voice = noisyVoice(220, 0.7);

  expect(findPitch(voice, RATE)).toBeUndefined();
  expect(findVoicePitch(voice, RATE)).toBeGreaterThan(215);
  expect(findVoicePitch(voice, RATE)).toBeLessThan(225);
});

test('plain noise and silence are no voice', () => {
  expect(findVoicePitch(noisyVoice(220, 30), RATE)).toBeUndefined();
  expect(findVoicePitch(new Float32Array(2000), RATE)).toBeUndefined();
});
