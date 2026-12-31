import { Oscillator } from 'tone';
import type * as Tone from 'tone';
import { expect, test, vi } from 'vitest';
import type { VoiceRequest } from '../sound-output';
import { makeToneOutput } from '../tone-output';

// The audio context voices are made in, and the sample rate of each wave it was asked to make.
const context = vi.hoisted(() => {
  const wavesMade: number[] = [];
  return {
    sampleRate: 48_000,
    wavesMade,
    isOffline: true,
    createPeriodicWave: () => wavesMade.push(context.sampleRate),
  };
});

// Tone's own oscillator, with its real cache, in stand-ins for the parts that need a browser.
vi.mock('tone', async (importOriginal) => {
  class StandIn {
    connect = () => this;
    toDestination = () => this;
  }
  const { Oscillator } = await importOriginal<typeof Tone>();
  return { Oscillator, getContext: () => context, Gain: StandIn, Limiter: StandIn };
});

vi.mock('../tone-synths', () => ({
  startSynthVoice: (_synth: string, { partials }: { partials: number[] }) => {
    // Made without its constructor, which needs a browser.
    const oscillator = Object.create(Oscillator.prototype, {
      context: { value: context },
      _oscillator: { value: null },
      _phase: { value: 0 },
    }) as Oscillator;
    oscillator.partials = partials;
    return { parts: [], fader: {}, silentAt: 1 };
  },
}));

const NOTE: VoiceRequest = {
  channel: 'preview',
  sound: { kind: 'synth', synth: 'sine' },
  hz: 440,
  at: 0,
  length: 0.5,
  loudness: 1,
  partials: [1, 0.5],
};

test('a wave is made once for each sample rate, so an export after live play is on pitch', () => {
  const output = makeToneOutput();
  output.startVoice(NOTE);
  output.startVoice(NOTE);
  context.sampleRate = 44_100;
  output.startVoice(NOTE);
  output.startVoice(NOTE);

  expect(context.wavesMade).toEqual([48_000, 44_100]);
});
