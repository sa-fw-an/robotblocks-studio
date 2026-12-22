import { Gain } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import type { VoiceRequest } from '../sound-output';
import { startSynthVoice } from '../tone-synths';
import { disposeToneVoice } from '../tone-voice';

// Tone's parts that voices use, and what their stand-ins were asked to do, in order.
const heard = vi.hoisted(() => ({
  parts: [
    'AMSynth',
    'DuoSynth',
    'FMSynth',
    'Gain',
    'LFO',
    'NoiseSynth',
    'Synth',
    'Chorus',
    'Distortion',
    'Panner',
    'Phaser',
    'Tremolo',
  ],
  calls: [] as string[],
  // The options each NoiseSynth was made with.
  noiseOptions: [] as unknown[],
}));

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
      frequency = {
        exponentialRampTo: (hz: number, seconds: number, time: number) => {
          heard.calls.push(
            `${name} bends to ${String(hz)} in ${String(seconds)} from ${String(time)}`,
          );
        },
        exponentialRampToValueAtTime: (hz: number, time: number) => {
          heard.calls.push(`${name} slides to ${String(hz)} by ${String(time)}`);
        },
      };
      gain = logGain(name);
      constructor(...args: unknown[]) {
        heard.calls.push(`new ${name} ${JSON.stringify(args)}`);
        if (name === 'NoiseSynth') heard.noiseOptions.push(args[0]);
      }
      connect() {
        return this;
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
const NOTE: VoiceRequest = {
  channel: '1/sound.test',
  sound: { kind: 'synth', synth: 'sine' },
  hz: 440,
  at: 2,
  length: 1,
  loudness: 1,
};

beforeEach(() => {
  heard.calls.length = 0;
  heard.noiseOptions.length = 0;
});

test('a voice plays through its effects, and each wobble starts with the note', () => {
  startSynthVoice(
    'sine',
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
  startSynthVoice('sine', { ...NOTE, glide: { fromHz: 392, seconds: 0.25 } }, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining(['Synth plays [392,1,2]', 'Synth slides to 440 by 2.25']),
  );
});

test('a bend slides the synth from its pitch now', () => {
  const voice = startSynthVoice('sine', NOTE, OUTPUT);

  voice.bend?.(494, 0.03, 2.5);

  expect(heard.calls).toContain('Synth bends to 494 in 0.03 from 2.5');
});

test('inside a crescendo the fader ramps over the note, so the voice ends at its end loudness', () => {
  startSynthVoice('sine', { ...NOTE, loudness: 0.5, endLoudness: 0.75 }, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining([
      'new Gain [0.5]',
      'Gain gain 0.5 at 2',
      'Gain gain ramps to 0.75 by 3',
    ]),
  );
});

test('an AM or FM synth plays its loudness through its fader, at full velocity, so its modulator keeps its full depth', () => {
  startSynthVoice('am', { ...NOTE, loudness: 0.5 }, OUTPUT);
  startSynthVoice('fm', { ...NOTE, loudness: 0.5 }, OUTPUT);

  expect(heard.calls.filter((call) => call.startsWith('new Gain'))).toEqual([
    'new Gain [0.5]',
    'new Gain [0.5]',
  ]);
  expect(heard.calls).toEqual(
    expect.arrayContaining(['AMSynth plays [440,1,2]', 'FMSynth plays [440,1,2]']),
  );
});

test('a voice outside a crescendo keeps its fader steady', () => {
  startSynthVoice('sine', NOTE, OUTPUT);

  expect(heard.calls.some((call) => call.includes('ramps'))).toBe(false);
});

test('a panned voice plays through a panner after its effects, counting -100 to 100 as -1 to 1', () => {
  startSynthVoice(
    'sine',
    { ...NOTE, effects: [{ kind: 'distortion', amount: 40 }], pan: -50 },
    OUTPUT,
  );

  expect(heard.calls).toEqual(
    expect.arrayContaining(['new Panner [-0.5]', 'Synth plays through 2 effects']),
  );
  expect(heard.calls.indexOf('new Panner [-0.5]')).toBeGreaterThan(
    heard.calls.indexOf('new Distortion [0.4]'),
  );
});

test('a pan past either side is kept to that side', () => {
  startSynthVoice('sine', { ...NOTE, pan: 250 }, OUTPUT);

  expect(heard.calls).toContain('new Panner [1]');
});

test('a voice with no pan makes no panner', () => {
  startSynthVoice('sine', NOTE, OUTPUT);

  expect(heard.calls.some((call) => call.startsWith('new Panner'))).toBe(false);
});

test('letting go of a voice lets go of its effects too', () => {
  const voice = startSynthVoice(
    'sine',
    { ...NOTE, effects: [{ kind: 'distortion', amount: 40 }] },
    OUTPUT,
  );

  disposeToneVoice(voice);

  expect(heard.calls).toEqual(expect.arrayContaining(['Synth lets go', 'Distortion lets go']));
});

test('pink noise is a noise synth of pink noise that holds for the whole length', () => {
  startSynthVoice('pink-noise', { ...NOTE, hz: 0, at: 2, length: 1.5, loudness: 0.5 }, OUTPUT);

  expect(heard.noiseOptions.at(-1)).toMatchObject({
    noise: { type: 'pink' },
    envelope: { sustain: 1 },
  });
  expect(heard.calls).toEqual(
    expect.arrayContaining(['NoiseSynth plays [1.5,2]', 'new Gain [0.5]']),
  );
});

test('white and brown noise each make their own kind of noise', () => {
  startSynthVoice('white-noise', { ...NOTE, hz: 0, at: 0, length: 1, loudness: 1 }, OUTPUT);
  startSynthVoice('brown-noise', { ...NOTE, hz: 0, at: 0, length: 1, loudness: 1 }, OUTPUT);

  expect(heard.noiseOptions).toMatchObject([
    { noise: { type: 'white' } },
    { noise: { type: 'brown' } },
  ]);
});

test('the FM synth uses harmonicity 1, modulation index 10, square modulation', () => {
  startSynthVoice('fm', NOTE, OUTPUT);

  const made = heard.calls.find((call) => call.startsWith('new FMSynth')) ?? '';
  expect(JSON.parse(made.slice('new FMSynth '.length))).toMatchObject([
    {
      harmonicity: 1,
      modulationIndex: 10,
      modulation: { type: 'square' },
      envelope: { attack: 0.01, release: 0.5 },
    },
  ]);
});

function modulationAttackOf(synth: 'AMSynth' | 'FMSynth'): unknown {
  const made = heard.calls.find((call) => call.startsWith(`new ${synth} `)) ?? '';
  // Written by the stand-in above: the options the synth was made with, as JSON.
  const [options] = JSON.parse(made.slice(`new ${synth} `.length)) as [
    { modulationEnvelope: { attack: number } },
  ];
  return options.modulationEnvelope.attack;
}

test('a first AM or FM note swells its modulation in over 0.5 s', () => {
  startSynthVoice('am', NOTE, OUTPUT);
  startSynthVoice('fm', NOTE, OUTPUT);

  expect([modulationAttackOf('AMSynth'), modulationAttackOf('FMSynth')]).toEqual([0.5, 0.5]);
});

test('an AM or FM note that follows on starts its modulation full, so it never swells in again', () => {
  startSynthVoice('am', { ...NOTE, isFollowingOn: true }, OUTPUT);
  startSynthVoice('fm', { ...NOTE, isFollowingOn: true }, OUTPUT);

  expect([modulationAttackOf('AMSynth'), modulationAttackOf('FMSynth')]).toEqual([0.001, 0.001]);
});

test('the simple synths use a quick envelope: 30 ms in and 30 ms out', () => {
  startSynthVoice('square', NOTE, OUTPUT);

  expect(heard.calls).toContain(
    'new Synth [{"oscillator":{"type":"square"},"envelope":{"attack":0.03,"decay":0.001,"sustain":1,"release":0.03}}]',
  );
});

test("the electronic synth is Tone's AM synth with Tone's own settings", () => {
  startSynthVoice('electronic', NOTE, OUTPUT);

  expect(heard.calls).toContain('new AMSynth []');
});

test('the AM synth and both duo voices are triangle waves, so low notes have overtones', () => {
  startSynthVoice('am', NOTE, OUTPUT);
  startSynthVoice('duo', NOTE, OUTPUT);

  const made = heard.calls.filter((call) => /^new (AMSynth|DuoSynth) /.test(call)).join();
  expect(made.match(/"oscillator":\{"type":"triangle"\}/g)).toHaveLength(3);
  expect(made).not.toContain('"sine"');
});
