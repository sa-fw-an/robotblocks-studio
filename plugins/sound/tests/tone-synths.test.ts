import { expect, test, vi } from 'vitest';
import { startToneVoice } from '../tone-synths';

// A stand-in for Tone's NoiseSynth that keeps the options it was made with and what it was asked.
const made = vi.hoisted(() => ({ options: [] as unknown[], triggers: [] as unknown[][] }));

vi.mock('tone', () => ({
  NoiseSynth: class {
    constructor(options: unknown) {
      made.options.push(options);
    }
    connect() {
      return this;
    }
    triggerAttackRelease(...args: unknown[]) {
      made.triggers.push(args);
    }
  },
}));

// The stand-in synths never use the output, so any object stands in for it.
const output = {} as never;

test('pink noise is a noise synth of pink noise that holds for the whole length', () => {
  startToneVoice({ synth: 'pink-noise', hz: 0, at: 2, length: 1.5, loudness: 0.5 }, output);

  expect(made.options.at(-1)).toMatchObject({ noise: { type: 'pink' }, envelope: { sustain: 1 } });
  expect(made.triggers.at(-1)).toEqual([1.5, 2, 0.5]);
});

test('white and brown noise each make their own kind of noise', () => {
  startToneVoice({ synth: 'white-noise', hz: 0, at: 0, length: 1, loudness: 1 }, output);
  startToneVoice({ synth: 'brown-noise', hz: 0, at: 0, length: 1, loudness: 1 }, output);

  expect(made.options.slice(-2)).toMatchObject([
    { noise: { type: 'white' } },
    { noise: { type: 'brown' } },
  ]);
});

test('plain noise stays a short burst, as the snare drum needs', () => {
  startToneVoice({ synth: 'noise', hz: 200, at: 0, length: 1, loudness: 1 }, output);

  expect(made.options.at(-1)).not.toHaveProperty('noise');
  expect(made.options.at(-1)).not.toHaveProperty(['envelope', 'sustain']);
});
