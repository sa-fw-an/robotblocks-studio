import { expect, test } from 'vitest';
import { rangeOf, readSetupFrequencies, stepFrequency } from '../frequencies';

test('each hertz block inside gives a slider, in order; other blocks give none', () => {
  const frequencies = readSetupFrequencies([
    { id: 'b1', block: { name: 'music.hertz', slots: { hz: 440 } } },
    { id: 'b2', block: { name: 'music.pitch', slots: { pitch: { name: 'do', octave: 4 } } } },
    { id: 'b3', block: { name: 'music.hertz', slots: { hz: 220 } } },
  ]);

  expect(frequencies).toEqual([440, 220]);
});

test('with no hertz blocks there is one slider at 392 Hz, as v3’s block holds', () => {
  expect(readSetupFrequencies([])).toEqual([392]);
});

test('a slider reaches from an octave below its starting frequency to an octave above', () => {
  expect(rangeOf(392)).toEqual({ lowest: 196, highest: 784 });
});

test('a step moves a semitone, twelve move an octave, and the range’s ends hold', () => {
  const range = rangeOf(440);

  expect(stepFrequency(440, 1, range)).toBeCloseTo(466.16, 2);
  expect(stepFrequency(440, -12, range)).toBeCloseTo(220);
  expect(stepFrequency(870, 12, range)).toBe(880);
  expect(stepFrequency(225, -12, range)).toBe(220);
});
