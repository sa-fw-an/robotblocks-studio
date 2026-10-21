import type { TimeApi } from '@rbs/plugin-api';
import type { SoundOutput } from '../sound-output';

/** The instrument and volume of a plain test tone. The sound check plays every sound as a sine tone today. */
export const TONE = { instrument: 'sound.sine', volume: 100 };

type RecordedEvent =
  | { kind: 'start'; voice: number; hz: number; at: number; length: number }
  | { kind: 'stop'; voice: number; at: number }
  | { kind: 'silence' }
  | { kind: 'unlock' }
  | { kind: 'dispose' };

// Records what the plugin asks of the audio device, so tests never touch real audio (12 §11).
export function makeFakeOutput(): { output: SoundOutput; events: RecordedEvent[] } {
  const events: RecordedEvent[] = [];
  let nextVoice = 0;
  const output: SoundOutput = {
    now: () => 0,
    ready: () => {
      events.push({ kind: 'unlock' });
      return Promise.resolve(true);
    },
    outputDelay: () => 0,
    startVoice(hz, at, length) {
      const voice = nextVoice;
      nextVoice += 1;
      events.push({ kind: 'start', voice, hz, at, length });
      return voice;
    },
    stopVoice(voice, at) {
      events.push({ kind: 'stop', voice, at });
    },
    silence() {
      events.push({ kind: 'silence' });
    },
    dispose() {
      events.push({ kind: 'dispose' });
    },
  };
  return { output, events };
}

// Clock time is run time + offset (07 §3.2). Tests move `clock.now` by hand.
export function makeFakeTime(offset: number): { time: TimeApi; clock: { now: number } } {
  const clock = { now: 0 };
  const time: TimeApi = {
    now: () => clock.now,
    toClockTime: (runTime) => runTime + offset,
    provideClock: () => undefined,
    bookVisual: () => undefined,
  };
  return { time, clock };
}
