import { expect, test } from 'vitest';
import { measureSound } from '../v3-compare/measure.ts';
import type { Sound } from '../v3-compare/measure.ts';

const SAMPLE_RATE = 48000;

// Two sine notes with silence around them: 440 Hz at 0.2 s, then 330 Hz at 0.8 s, each 0.4 s long.
function twoNotes(amplitude: number): Sound {
  const samples = new Float32Array(SAMPLE_RATE * 2);
  for (const [startSeconds, hz] of [
    [0.2, 440],
    [0.8, 330],
  ] as const) {
    const start = startSeconds * SAMPLE_RATE;
    for (let index = 0; index < 0.4 * SAMPLE_RATE; index += 1) {
      samples[start + index] = amplitude * Math.sin((2 * Math.PI * hz * index) / SAMPLE_RATE);
    }
  }
  return { sampleRate: SAMPLE_RATE, samples };
}

test('each note is found where it starts', () => {
  const starts = measureSound(twoNotes(0.5)).notes.map((note) => note.startMs);

  expect(starts).toHaveLength(2);
  expect(starts[0]).toBeCloseTo(200, -1);
  expect(starts[1]).toBeCloseTo(800, -1);
});

test("each note's pitch is its strongest partial", () => {
  const pitches = measureSound(twoNotes(0.5)).notes.map((note) => note.hz);

  expect(pitches[0]).toBeCloseTo(440, 0);
  expect(pitches[1]).toBeCloseTo(330, 0);
});

test("a sine's loudness is its peak less 3 dB", () => {
  const [first] = measureSound(twoNotes(0.5)).notes;

  expect(first?.peakDecibels).toBeCloseTo(-6.02, 1);
  expect(first?.rmsDecibels).toBeCloseTo(-9.03, 0);
});
