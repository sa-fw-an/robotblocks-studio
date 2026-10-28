import { expect, test } from 'vitest';
import { makeMicService } from '../mic';
import type { MicDevices } from '../mic';

const SAMPLE_RATE = 48_000;
const SAMPLE_COUNT = 2048;
const QUIET_DECIBELS = -120;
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

/** A fake microphone: a steady wave level, one loud frequency bin, and a record of what was let go. */
function makeFakeDevices(options: { isRefused?: boolean; level?: number; loudBin?: number } = {}) {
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
      sampleRate: SAMPLE_RATE,
      readWave: (into) => {
        events.push('wave read');
        into.fill(options.level ?? 0);
      },
      readSpectrum: (into) => {
        into.fill(QUIET_DECIBELS);
        into[options.loudBin ?? 1] = 0;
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

async function openedMic(options: { level?: number; loudBin?: number }, engine = LIVE) {
  const fake = makeFakeDevices(options);
  const mic = makeMicService(fake.devices, engine);
  const opened = mic.open();
  fake.answer();
  await opened;
  return { mic, events: fake.events };
}

test('a closed microphone reads silence', () => {
  const mic = makeMicService(makeFakeDevices().devices, LIVE);

  expect(mic.read()).toEqual({ loudness: 0, hz: 0, sureness: 0 });
});

test('loudness is the wave’s root mean square times 100, as in v3', async () => {
  const { mic } = await openedMic({ level: 0.25 });

  expect(mic.read().loudness).toBe(25);
});

test('the pitch heard is the loudest frequency', async () => {
  const { mic } = await openedMic({ loudBin: 19 });

  const reading = mic.read();

  expect(reading.hz).toBeCloseTo((19 * SAMPLE_RATE) / SAMPLE_COUNT);
  expect(reading.sureness).toBeGreaterThan(0.99);
});

test('a refused microphone opens as false and keeps reading silence', async () => {
  const mic = makeMicService(makeFakeDevices({ isRefused: true }).devices, LIVE);

  expect(await mic.open()).toBe(false);
  expect(mic.read().loudness).toBe(0);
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

  expect(mic.read()).toEqual({ loudness: 0, hz: 0, sureness: 0 });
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
