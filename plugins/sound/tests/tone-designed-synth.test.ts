import { Gain } from 'tone';
import { beforeEach, expect, test, vi } from 'vitest';
import type { SynthDesign } from '../services';
import type { VoiceRequest } from '../sound-output';
import { startDesignedVoice } from '../tone-designed-synth';

// What the Tone stand-ins were asked to do, in order.
const heard = vi.hoisted(() => ({ calls: [] as string[] }));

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
      chain(...nodes: unknown[]) {
        heard.calls.push(`${name} plays through ${String(nodes.length)} nodes`);
        return this;
      }
      triggerAttackRelease(...args: unknown[]) {
        heard.calls.push(`${name} plays ${JSON.stringify(args)}`);
      }
    };
  }
  const names = ['AMSynth', 'DuoSynth', 'FMSynth', 'Filter', 'Gain', 'LFO', 'Synth', 'Panner'];
  return Object.fromEntries(names.map((name) => [name, standIn(name)]));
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
  expect(heard.calls).toContain('Synth plays [392,1,2,0.5]');
});

test('the AM, FM and duo designs use their own settings', () => {
  startDesignedVoice({ ...PLAIN, synth: { kind: 'am', harmonicity: 3 } }, NOTE, OUTPUT);
  startDesignedVoice({ ...PLAIN, synth: { kind: 'fm', modulationIndex: 15 } }, NOTE, OUTPUT);
  const duo = { kind: 'duo', vibrato: { depth: 5, rateHz: 10 } } as const;
  startDesignedVoice({ ...PLAIN, synth: duo }, NOTE, OUTPUT);

  expect(madeWith('AMSynth')).toEqual([{ envelope: ENVELOPE, harmonicity: 3 }]);
  expect(madeWith('FMSynth')).toEqual([{ envelope: ENVELOPE, modulationIndex: 15 }]);
  expect(madeWith('DuoSynth')).toMatchObject([{ vibratoRate: 10, vibratoAmount: 0.05 }]);
});

test('a release longer than half a second is cut to it, so voice counting stays right', () => {
  const longRelease = { ...ENVELOPE, release: 1 };

  startDesignedVoice({ ...PLAIN, envelope: longRelease }, NOTE, OUTPUT);

  expect(madeWith('Synth')).toMatchObject([{ envelope: { release: 0.5 } }]);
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
      'new Filter [392,"highpass",-12]',
      'new Filter [2000,"lowpass",-24]',
      'Synth plays through 3 nodes',
    ]),
  );
});
