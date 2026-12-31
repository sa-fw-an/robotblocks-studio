import { expect, test } from 'vitest';
import { findPitch, findVoicePitch, pitchWindow } from '../find-pitch';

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

// How far apart two pitches are, in cents: hundredths of a semitone.
function centsApart(hz: number, other: number): number {
  return Math.abs(1200 * Math.log2(hz / other));
}

// Waves by how far through they are, counting on from 0.
const WAVES = {
  square: (turns: number) => (turns % 1 < 0.5 ? 1 : -1),
  triangle: (turns: number) => 4 * Math.abs(turns - Math.round(turns)) - 1,
  sawtooth: (turns: number) => 2 * (turns - Math.round(turns)),
};

test.each(Object.entries(WAVES))(
  'a %s wave reads as its own pitch at every sample rate',
  (_name, wave) => {
    for (const rate of [44_100, 48_000, 96_000, 192_000]) {
      for (const hz of [60, 110, 440, 880]) {
        const samples = new Float32Array(pitchWindow(rate));
        const heard = findPitch(
          samples.map((_sample, index) => wave((hz * index) / rate)),
          rate,
        );

        expect(centsApart(heard ?? 0, hz), `${hz} Hz at ${rate}`).toBeLessThan(5);
      }
    }
  },
);

test('a pitch that slides up reads as its middle in the window', () => {
  const rate = 96_000;
  const seconds = pitchWindow(rate) / rate;
  const from = 220;
  // Fast enough to rise an octave in 1.5 seconds.
  const growth = Math.LN2 / 1.5;
  const samples = new Float32Array(pitchWindow(rate)).map((_sample, index) =>
    Math.sin((2 * Math.PI * from * (Math.exp((growth * index) / rate) - 1)) / growth),
  );

  const middle = from * Math.exp((growth * seconds) / 2);
  expect(centsApart(findPitch(samples, rate) ?? 0, middle)).toBeLessThan(12);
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
