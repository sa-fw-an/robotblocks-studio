import { Gain } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import type { VoiceRequest } from '../sound-output';
import { disposeToneVoice, startToneVoice } from '../tone-synths';

// Tone's parts that voices use, and what their stand-ins were asked to do, in order.
const heard = vi.hoisted(() => ({
  parts: [
    'AMSynth',
    'DuoSynth',
    'FMSynth',
    'Gain',
    'LFO',
    'MembraneSynth',
    'MetalSynth',
    'NoiseSynth',
    'Synth',
    'Chorus',
    'Distortion',
    'Phaser',
    'Tremolo',
  ],
  calls: [] as string[],
}));

vi.mock('tone', () => {
  function standIn(name: string) {
    return class {
      frequency = {
        exponentialRampToValueAtTime: (hz: number, time: number) => {
          heard.calls.push(`${name} slides to ${String(hz)} by ${String(time)}`);
        },
      };
      constructor(...args: unknown[]) {
        heard.calls.push(`new ${name} ${JSON.stringify(args)}`);
      }
      start(time: number) {
        heard.calls.push(`${name} starts at ${String(time)}`);
        return this;
      }
      chain(...nodes: unknown[]) {
        heard.calls.push(`${name} plays through ${String(nodes.length - 1)} effects`);
        return this;
      }
      triggerAttackRelease(...args: unknown[]) {
        heard.calls.push(`${name} plays ${JSON.stringify(args)}`);
      }
      dispose() {
        heard.calls.push(`${name} lets go`);
      }
    };
  }
  return Object.fromEntries(heard.parts.map((name) => [name, standIn(name)]));
});

// The mocked Gain, standing in for the master volume that voices play into.
const OUTPUT = new Gain();
const NOTE: VoiceRequest = { synth: 'sine', hz: 440, at: 2, length: 1, loudness: 1 };

beforeEach(() => {
  heard.calls.length = 0;
});

test('a voice plays through its effects, and each wobble starts with the note', () => {
  startToneVoice(
    {
      ...NOTE,
      effects: [
        { kind: 'tremolo', rateHz: 10, depth: 50 },
        { kind: 'distortion', amount: 40 },
      ],
    },
    OUTPUT,
  );

  expect(heard.calls).toEqual(
    expect.arrayContaining([
      'new Tremolo [10,0.5]',
      'Tremolo starts at 2',
      'new Distortion [0.4]',
      'Synth plays through 2 effects',
    ]),
  );
});

test('a gliding note starts at the pitch it slides from, and reaches its own pitch in time', () => {
  startToneVoice({ ...NOTE, glide: { fromHz: 392, seconds: 0.25 } }, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining(['Synth plays [392,1,2,1]', 'Synth slides to 440 by 2.25']),
  );
});

test('letting go of a voice lets go of its effects too', () => {
  const voice = startToneVoice({ ...NOTE, effects: [{ kind: 'distortion', amount: 40 }] }, OUTPUT);

  disposeToneVoice(voice);

  expect(heard.calls).toEqual(expect.arrayContaining(['Synth lets go', 'Distortion lets go']));
});
