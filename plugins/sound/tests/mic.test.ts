import { expect, test, vi } from 'vitest';
import { pitchWindow } from '../find-pitch';
import { browserVoiceDevices } from '../follow-voice';
import { browserMicDevices, makeMicService } from '../mic';
import type { MicDevices } from '../mic';

const SAMPLE_RATE = 48_000;
const LIVE = { isRendering: () => false };
const CLIP = { bytes: new Uint8Array([1, 2, 3]), type: 'audio/webm' };

// A fake recording that gives back CLIP when stopped.
function makeFakeRecorder(events: string[]) {
  events.push('recording');
  return {
    stop: () => {
      events.push('recording stopped');
      return Promise.resolve(CLIP);
    },
  };
}

// A steady level, or a sound: its loudness at each moment in seconds.
type FakeSound = { level?: number; sound?: (seconds: number) => number; sampleRate?: number };

/** A fake microphone that hears a level or a sound, and a record of what was let go. */
function makeFakeDevices(options: FakeSound & { isRefused?: boolean } = {}) {
  const { level = 0, sound = () => level, sampleRate = SAMPLE_RATE } = options;
  const events: string[] = [];
  const stream = {
    getTracks: () => [{ stop: () => events.push('track stopped') }],
  } as unknown as MediaStream; // A fake stream: the service only stops its tracks.
  let answer: (stream: MediaStream) => void = () => undefined;
  const devices: MicDevices = {
    askForStream: () => {
      events.push('asked');
      if (options.isRefused === true) return Promise.reject(new Error('NotAllowedError'));
      return new Promise((resolve) => {
        answer = resolve;
      });
    },
    listen: () => ({
      sampleRate,
      sampleCount: pitchWindow(sampleRate),
      readWave: (into) => {
        events.push('wave read');
        into.forEach((_sample, index) => {
          into[index] = sound(index / sampleRate);
        });
      },
      close: () => events.push('input closed'),
    }),
    startRecorder: () => makeFakeRecorder(events),
  };
  return {
    devices,
    events,
    answer: () => {
      answer(stream);
    },
  };
}

async function openedMic(options: FakeSound, engine = LIVE) {
  const fake = makeFakeDevices(options);
  const mic = makeMicService(fake.devices, engine);
  const opened = mic.open();
  fake.answer();
  await opened;
  return { mic, events: fake.events };
}

test('a closed microphone reads silence', () => {
  const mic = makeMicService(makeFakeDevices().devices, LIVE);

  expect(mic.read()).toEqual({ loudness: 0, hz: 0 });
});

test('loudness is the wave’s root mean square times 100', async () => {
  const { mic } = await openedMic({ level: 0.25 });

  expect(mic.read().loudness).toBe(25);
});

// How far a pitch read is from the one played, in cents: hundredths of a semitone.
function centsOff(hz: number, played: number): number {
  return Math.abs(1200 * Math.log2(hz / played));
}

// A voice-like tone: its second and third harmonics are louder than the note itself.
function richTone(hz: number) {
  const wave = (harmonic: number, seconds: number) =>
    Math.sin(2 * Math.PI * hz * harmonic * seconds);
  return (seconds: number) =>
    0.1 * wave(1, seconds) + 0.3 * wave(2, seconds) + 0.2 * wave(3, seconds);
}

test.each([44_100, 48_000, 88_200, 96_000])(
  'at %i samples a second, every semitone from 60 Hz to 1500 Hz reads within 3 cents',
  async (sampleRate) => {
    for (let hz = 60; hz <= 1500; hz *= 2 ** (1 / 12)) {
      const pure = (seconds: number) => 0.5 * Math.sin(2 * Math.PI * hz * seconds);
      for (const sound of [pure, richTone(hz)]) {
        const { mic } = await openedMic({ sound, sampleRate });

        expect(centsOff(mic.read().hz, hz), `${hz} Hz`).toBeLessThan(3);
      }
    }
  },
);

test('a sound with no pitch, like a steady level, reads 0 Hz', async () => {
  const { mic } = await openedMic({ level: 0.25 });

  expect(mic.read().hz).toBe(0);
});

test('a refused microphone opens as false and keeps reading silence', async () => {
  const mic = makeMicService(makeFakeDevices({ isRefused: true }).devices, LIVE);

  expect(await mic.open()).toBe(false);
  expect(mic.read().loudness).toBe(0);
});

test('a microphone the browser can not listen to is let go, and opens as false', async () => {
  const { devices, events, answer } = makeFakeDevices();
  const listen = () => {
    throw new DOMException('Sample rates differ', 'NotSupportedError');
  };
  const mic = makeMicService({ ...devices, listen }, LIVE);

  const opened = mic.open();
  answer();

  expect(await opened).toBe(false);
  expect(events).toEqual(['asked', 'track stopped']);
  expect(mic.read()).toEqual({ loudness: 0, hz: 0 });
});

test('asking twice while waiting asks the user once', async () => {
  const fake = makeFakeDevices();
  const mic = makeMicService(fake.devices, LIVE);

  const first = mic.open();
  const second = mic.open();
  fake.answer();

  expect(await Promise.all([first, second])).toEqual([true, true]);
  expect(fake.events.filter((event) => event === 'asked')).toHaveLength(1);
});

test('close lets go of the microphone', async () => {
  const { mic, events } = await openedMic({ level: 0.5 });

  mic.close();

  expect(events).toEqual(['asked', 'input closed', 'track stopped']);
  expect(mic.read().loudness).toBe(0);
});

test('a microphone two parts opened stays on until both have closed it', async () => {
  const { mic, events } = await openedMic({ level: 0.5 });
  await mic.open();

  mic.close();
  expect(mic.read().loudness).toBe(50);
  mic.close();

  expect(mic.read().loudness).toBe(0);
  expect(events).toContain('track stopped');
});

test('turning the sound plugin off lets go of the microphone, however many parts opened it', async () => {
  const { mic, events } = await openedMic({ level: 0.5 });
  await mic.open();

  mic.dispose();

  expect(events).toContain('track stopped');
});

test('a microphone that arrives after close is let go at once', async () => {
  const fake = makeFakeDevices();
  const mic = makeMicService(fake.devices, LIVE);
  const opened = mic.open();

  mic.close();
  fake.answer();

  expect(await opened).toBe(false);
  expect(fake.events).toEqual(['asked', 'track stopped']);
});

test('an open microphone reads silence in a headless render, and the device is never read', async () => {
  const { mic, events } = await openedMic({ level: 0.5 }, { isRendering: () => true });

  expect(mic.read()).toEqual({ loudness: 0, hz: 0 });
  expect(events).toEqual(['asked']);
});

test('recording asks for the microphone, and stopping gives back the clip and lets go of it', async () => {
  const fake = makeFakeDevices();
  const mic = makeMicService(fake.devices, LIVE);
  const started = mic.startRecording();
  fake.answer();
  expect(await started).toBe(true);

  const clip = await mic.stopRecording();

  expect(clip).toEqual(CLIP);
  expect(fake.events).toEqual(['asked', 'recording', 'recording stopped', 'track stopped']);
});

test('a refused microphone records nothing, and stopping gives back no clip', async () => {
  const mic = makeMicService(makeFakeDevices({ isRefused: true }).devices, LIVE);

  expect(await mic.startRecording()).toBe(false);
  expect(await mic.stopRecording()).toBeUndefined();
});

test('a microphone the browser can not record is let go, and recording can be tried again', async () => {
  const { devices, events, answer } = makeFakeDevices();
  const startRecorder = vi
    .fn((stream: MediaStream) => devices.startRecorder(stream))
    .mockImplementationOnce(() => {
      throw new DOMException('Not recorded', 'NotSupportedError');
    });
  const mic = makeMicService({ ...devices, startRecorder }, LIVE);

  const refused = mic.startRecording();
  answer();
  expect(await refused).toBe(false);
  expect(events).toEqual(['asked', 'track stopped']);

  const started = mic.startRecording();
  answer();
  expect(await started).toBe(true);
});

test('a browser that refuses the sample rate of a microphone keeps no audio context open', () => {
  const close = vi.fn(() => Promise.resolve());
  const createMediaStreamSource = () => {
    throw new DOMException('Sample rates differ', 'NotSupportedError');
  };
  vi.stubGlobal(
    'AudioContext',
    class {
      close = close;
      createMediaStreamSource = createMediaStreamSource;
    },
  );
  // The stand-in never looks at the stream.
  const stream = {} as MediaStream;

  expect(() => browserMicDevices.listen(stream)).toThrow('Sample rates differ');
  expect(() => browserVoiceDevices.listen(stream)).toThrow('Sample rates differ');
  vi.unstubAllGlobals();

  expect(close).toHaveBeenCalledTimes(2);
});

test('a microphone that arrives after stopping a recording is let go at once', async () => {
  const fake = makeFakeDevices();
  const mic = makeMicService(fake.devices, LIVE);
  const started = mic.startRecording();

  await mic.stopRecording();
  fake.answer();

  expect(await started).toBe(false);
  expect(fake.events).toEqual(['asked', 'track stopped']);
});

test("recording leaves the mic blocks' microphone open", async () => {
  const { mic, events } = await openedMic({ level: 0.5 });

  await mic.stopRecording();

  expect(events).not.toContain('input closed');
  expect(mic.read().loudness).toBe(50);
});
