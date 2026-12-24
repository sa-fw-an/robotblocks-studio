import { Gain } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SynthDesign } from '../services';
import type { VoiceRequest } from '../sound-output';
import { startDesignedVoice } from '../tone-designed-synth';
import { startSynthVoice } from '../tone-synths';

// What the Tone stand-ins were asked to do, in order.
const heard = vi.hoisted(() => ({ calls: [] as string[] }));
const TONE_NAMES = vi.hoisted(() => [
  'AMSynth',
  'DuoSynth',
  'FMSynth',
  'Filter',
  'Gain',
  'LFO',
  'Synth',
  'Panner',
  'Tremolo',
  'Distortion',
]);

vi.mock('tone', () => {
  function standIn(name: string) {
    return class {
      oscillator = {
        set partials(partials: number[]) {
          heard.calls.push(`${name} partials ${JSON.stringify(partials)}`);
        },
      };
      voice0 = { oscillator: this.oscillator };
      voice1 = { oscillator: this.oscillator };
      constructor(...args: unknown[]) {
        heard.calls.push(`new ${name} ${JSON.stringify(args)}`);
      }
      connect() {
        return this;
      }
      start() {
        return this;
      }
      chain(...nodes: unknown[]) {
        heard.calls.push(`${name} plays through ${String(nodes.length)} nodes`);
        return this;
      }
      triggerAttackRelease(...args: unknown[]) {
        heard.calls.push(`${name} plays ${JSON.stringify(args)}`);
      }
    };
  }
  return Object.fromEntries(TONE_NAMES.map((name) => [name, standIn(name)]));
});

const OUTPUT = new Gain();
const NOTE: VoiceRequest = {
  channel: '1/sound.test',
  sound: { kind: 'synth', synth: 'sine' },
  hz: 392,
  at: 2,
  length: 1,
  loudness: 0.5,
};
const ENVELOPE = { attack: 0.01, decay: 0.5, sustain: 0.6, release: 0.01 };
const PLAIN: SynthDesign = {
  synth: { kind: 'oscillator', wave: 'triangle', partialCount: 6 },
  partials: [],
  envelope: ENVELOPE,
  filters: [],
  effects: [],
};

function madeWith(name: string): unknown {
  const made = heard.calls.find((call) => call.startsWith(`new ${name} `)) ?? '';
  return JSON.parse(made.slice(`new ${name} `.length));
}

beforeEach(() => {
  heard.calls.length = 0;
});

test('an oscillator design is a synth of that wave and partial count, with its envelope, at its pitch', () => {
  startDesignedVoice(PLAIN, NOTE, OUTPUT);

  expect(madeWith('Synth')).toEqual([
    { envelope: ENVELOPE, oscillator: { type: 'triangle', partialCount: 6 } },
  ]);
  expect(heard.calls).toContain('Synth plays [392,1,2]');
});

test('the AM, FM and duo designs use their own settings', () => {
  startDesignedVoice({ ...PLAIN, synth: { kind: 'am', harmonicity: 3 } }, NOTE, OUTPUT);
  const fm = { kind: 'fm', modulationIndex: 15, harmonicity: 3 } as const;
  startDesignedVoice({ ...PLAIN, synth: fm }, NOTE, OUTPUT);
  const duo = { kind: 'duo', vibrato: { depth: 5, rateHz: 10 } } as const;
  startDesignedVoice({ ...PLAIN, synth: duo }, NOTE, OUTPUT);

  expect(madeWith('AMSynth')).toEqual([{ envelope: ENVELOPE, harmonicity: 3 }]);
  expect(madeWith('FMSynth')).toEqual([
    { envelope: ENVELOPE, modulationIndex: 15, harmonicity: 3 },
  ]);
  expect(madeWith('DuoSynth')).toMatchObject([{ vibratoRate: 10, vibratoAmount: 0.05 }]);
});

test('an FM design with the block defaults is modulated like the ready-made FM instrument', () => {
  const fm = { kind: 'fm', modulationIndex: 10, harmonicity: 1 } as const;

  startSynthVoice('fm', NOTE, OUTPUT);

  const { modulationIndex, harmonicity } = fm;
  expect(madeWith('FMSynth')).toMatchObject([{ modulationIndex, harmonicity }]);
  heard.calls.length = 0;
  startDesignedVoice({ ...PLAIN, synth: fm }, NOTE, OUTPUT);
  expect(madeWith('FMSynth')).toMatchObject([{ modulationIndex, harmonicity }]);
});

test('a release longer than half a second is kept, and the voice lasts until it is over', () => {
  const design = { ...PLAIN, envelope: { ...ENVELOPE, release: 1 } };

  const voice = startDesignedVoice(
    design,
    { ...NOTE, sound: { kind: 'designed-synth', design } },
    OUTPUT,
  );

  expect(madeWith('Synth')).toMatchObject([{ envelope: { release: 1 } }]);
  expect(voice.silentAt).toBe(NOTE.at + NOTE.length + 1);
});

test('partials set the weight of each harmonic, on both voices of a duo', () => {
  const duo = { kind: 'duo', vibrato: { depth: 5, rateHz: 10 } } as const;

  startDesignedVoice({ ...PLAIN, synth: duo, partials: [1, 0.5] }, NOTE, OUTPUT);

  expect(heard.calls.filter((call) => call === 'DuoSynth partials [1,0.5]')).toHaveLength(2);
});

test('the note plays through each filter in order, before its fader', () => {
  const filters = [
    { kind: 'highpass', rolloff: -12, hz: 392 },
    { kind: 'lowpass', rolloff: -24, hz: 2000 },
  ] as const;

  startDesignedVoice({ ...PLAIN, filters: [...filters] }, NOTE, OUTPUT);

  expect(heard.calls).toEqual(
    expect.arrayContaining([
      'new Filter [{"type":"highpass","rolloff":-12,"frequency":392,"gain":12}]',
      'new Filter [{"type":"lowpass","rolloff":-24,"frequency":2000,"gain":6}]',
      'Synth plays through 3 nodes',
    ]),
  );
});

test('a shelf or peak boosts by the same amount at every rolloff', () => {
  const rolloffs = [-12, -24, -48, -96] as const;
  const filters = rolloffs.map((rolloff) => ({ kind: 'peaking', rolloff, hz: 392 }) as const);

  startDesignedVoice({ ...PLAIN, filters }, NOTE, OUTPUT);

  const gains = heard.calls.flatMap((call) => /"gain":(\d+)/.exec(call)?.[1] ?? []);
  // Tone plays these rolloffs through 1, 2, 3 and 4 filters, so each adds up to 12 decibels.
  expect(gains).toEqual(['12', '6', '4', '3']);
});

test("the design's effects play before the note's own, and its vibrato when the note has none", () => {
  const tremolo = { kind: 'tremolo', rateHz: 10, depth: 50 } as const;
  const design = { ...PLAIN, effects: [tremolo], vibrato: { depth: 5, rateHz: 16 } };

  startDesignedVoice(design, { ...NOTE, effects: [{ kind: 'distortion', amount: 40 }] }, OUTPUT);

  expect(madeWith('Tremolo')).toEqual([10, 0.5]);
  expect(madeWith('Distortion')).toEqual([0.4]);
  expect(heard.calls.findIndex((call) => call.startsWith('new Tremolo'))).toBeLessThan(
    heard.calls.findIndex((call) => call.startsWith('new Distortion')),
  );
  expect(madeWith('LFO')).toMatchObject([{ frequency: 16 }]);
  expect(heard.calls).toContain('Synth plays through 3 nodes');
});

test("a note's partials replace the harmonics of a ready-made synth", () => {
  startSynthVoice('electronic', { ...NOTE, partials: [1, 0.2] }, OUTPUT);

  expect(heard.calls).toContain('AMSynth partials [1,0.2]');
});

test("a note's partials win over its timbre's own", () => {
  startDesignedVoice({ ...PLAIN, partials: [1, 1] }, { ...NOTE, partials: [1, 0.2] }, OUTPUT);

  expect(heard.calls.filter((call) => call.includes('partials'))).toEqual([
    'Synth partials [1,0.2]',
  ]);
});
