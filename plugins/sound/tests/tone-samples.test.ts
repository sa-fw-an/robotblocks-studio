import { Gain, ToneAudioBuffer } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import type { VoiceRequest } from '../sound-output';
import { startSampleVoice } from '../tone-samples';

// What the stand-ins for Tone's parts were asked to do, in order.
const heard = vi.hoisted(() => ({ calls: [] as string[] }));

// A stand-in gain knob that writes down each change asked of it.
const logGain = vi.hoisted(() => (name: string) => ({
  setValueAtTime: (value: number, time: number) => {
    heard.calls.push(`${name} gain ${String(value)} at ${String(time)}`);
  },
  linearRampToValueAtTime: (value: number, time: number) => {
    heard.calls.push(`${name} gain ramps to ${String(value)} by ${String(time)}`);
  },
}));

vi.mock('tone', () => {
  function standIn(name: string) {
    return class {
      playbackRate = {
        setValueAtTime: (rate: number, time: number) => {
          heard.calls.push(`${name} rate ${String(rate)} at ${String(time)}`);
        },
        exponentialRampToValueAtTime: (rate: number, time: number) => {
          heard.calls.push(`${name} rate slides to ${String(rate)} by ${String(time)}`);
        },
      };
      gain = logGain(name);
      duration = 2;
      constructor(...args: unknown[]) {
        heard.calls.push(`new ${name} ${JSON.stringify(args)}`);
      }
      connect() {
        return this;
      }
      chain(...nodes: unknown[]) {
        heard.calls.push(`${name} plays through ${String(nodes.length - 1)} effects`);
        return this;
      }
      start(time: number) {
        heard.calls.push(`${name} starts at ${String(time)}`);
      }
      stop(time: number) {
        heard.calls.push(`${name} stops at ${String(time)}`);
      }
    };
  }
  const parts = ['Gain', 'ToneAudioBuffer', 'ToneBufferSource', 'Vibrato', 'Panner'];
  return Object.fromEntries(parts.map((name) => [name, standIn(name)]));
});

const OUTPUT = new Gain();
const RECORDING = new ToneAudioBuffer();
const NOTE: VoiceRequest = {
  channel: '1/sound.test',
  sound: { kind: 'sample', url: 'flute.mp3', recordedHz: 440 },
  hz: 880,
  at: 1,
  length: 0.5,
  loudness: 0.5,
};

beforeEach(() => {
  heard.calls.length = 0;
});

test('a recorded note plays twice as fast to sound an octave up, and stops when its length ends', () => {
  const voice = startSampleVoice(NOTE, RECORDING, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining([
      'ToneBufferSource starts at 1',
      'ToneBufferSource rate 2 at 1',
      'ToneBufferSource stops at 1.5',
    ]),
  );
  expect(voice.silentAt).toBeCloseTo(1.6);
});

test("a recorded note fades out over 0.1 s on an exponential curve, as v3's sampler does", () => {
  startSampleVoice(NOTE, RECORDING, OUTPUT);

  expect(heard.calls).toContainEqual(
    expect.stringMatching(/^new ToneBufferSource .*"fadeOut":0\.1,"curve":"exponential"/),
  );
});

test('a recorded note plays at its loudness through its own fader', () => {
  startSampleVoice(NOTE, RECORDING, OUTPUT);

  expect(heard.calls).toContain('new Gain [0.5]');
});

test('a gliding recorded note slides its speed from the pitch it starts at', () => {
  startSampleVoice({ ...NOTE, glide: { fromHz: 220, seconds: 0.25 } }, RECORDING, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining([
      'ToneBufferSource rate 0.5 at 1',
      'ToneBufferSource rate slides to 2 by 1.25',
    ]),
  );
});

test('vibrato on a recording is a vibrato effect, as in v3', () => {
  startSampleVoice({ ...NOTE, vibrato: { depth: 20, rateHz: 5 } }, RECORDING, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining(['new Vibrato [5,0.2]', 'ToneBufferSource plays through 1 effects']),
  );
});

test('an unpitched recording plays as recorded, to its end, however short the note', () => {
  const drum: VoiceRequest = { ...NOTE, sound: { kind: 'unpitched-sample', url: 'kick.mp3' } };
  const voice = startSampleVoice(drum, RECORDING, OUTPUT);

  expect(heard.calls.some((call) => call.includes('rate') || call.includes('stops'))).toBe(false);
  expect(voice.silentAt).toBe(3);
});

test('inside a crescendo a recorded note swells from its loudness to its end loudness', () => {
  startSampleVoice({ ...NOTE, endLoudness: 0.8 }, RECORDING, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining(['Gain gain 0.5 at 1', 'Gain gain ramps to 0.8 by 1.5']),
  );
});
