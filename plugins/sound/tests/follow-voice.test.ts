import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { browserVoiceDevices, makeSingingService } from '../follow-voice';
import type { VoiceDevices } from '../follow-voice';
import type { VoiceMoment } from '../services';

const RATE = 48_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('navigator', { mediaDevices: {} });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A fake microphone that hears a 220 Hz tone, and a record of what was let go. */
function makeFakeDevices(ask?: () => Promise<MediaStream>) {
  const events: string[] = [];
  const track = Object.assign(new EventTarget(), { stop: () => events.push('track stopped') });
  // A fake stream: the service only stops its track and listens to it.
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  const startedAt = Date.now();
  const devices: VoiceDevices = {
    askForStream: ask ?? (() => Promise.resolve(stream)),
    listen: () => ({
      sampleRate: RATE,
      sampleCount: 16_384,
      readNow: (into) => {
        const now = (Date.now() - startedAt) / 1000;
        into.forEach((_sample, index) => {
          into[index] = Math.sin(2 * Math.PI * 220 * (now + (index - into.length) / RATE));
        });
        return now;
      },
      close: () => events.push('input closed'),
    }),
  };
  return { devices, events, stream, track };
}

function makeListener() {
  const moments: VoiceMoment[] = [];
  const ended = vi.fn();
  return { moments, ended, hear: (heard: readonly VoiceMoment[]) => moments.push(...heard) };
}

function refuseWith(name: string) {
  return () => Promise.reject(new DOMException('No', name));
}

test('a followed voice tells its pitch as it sings, until it is stopped', async () => {
  const { devices, events } = makeFakeDevices();
  const listener = makeListener();

  const voice = await makeSingingService(devices).follow(listener);
  vi.advanceTimersByTime(500);
  if ('stop' in voice) voice.stop();
  const heard = listener.moments.length;
  vi.advanceTimersByTime(500);

  expect(heard).toBeGreaterThan(20);
  expect(listener.moments).toHaveLength(heard);
  expect(listener.moments.at(-1)?.hz).toBeCloseTo(220, 0);
  expect(events).toEqual(['input closed', 'track stopped']);
});

test("the browser's own filters stay off, as they take a steady hum for noise", async () => {
  const getUserMedia = vi.fn(() => Promise.resolve());
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });

  await browserVoiceDevices.askForStream();

  expect(getUserMedia).toHaveBeenCalledWith({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
});

test('stopping twice lets go once', async () => {
  const { devices, events } = makeFakeDevices();

  const voice = await makeSingingService(devices).follow(makeListener());
  if ('stop' in voice) {
    voice.stop();
    voice.stop();
  }

  expect(events).toEqual(['input closed', 'track stopped']);
});

test('each way the microphone can fail has its own answer', async () => {
  const answers = {
    NotAllowedError: 'refused',
    SecurityError: 'refused',
    NotFoundError: 'missing',
    OverconstrainedError: 'missing',
    NotReadableError: 'busy',
  };

  for (const [name, problem] of Object.entries(answers)) {
    const singing = makeSingingService(makeFakeDevices(refuseWith(name)).devices);
    expect(await singing.follow(makeListener())).toEqual({ problem });
  }
});

test('a page without https, where there is no microphone to ask for, answers refused', async () => {
  vi.stubGlobal('navigator', {});
  const ask = () => Promise.reject(new TypeError('undefined'));

  const voice = await makeSingingService(makeFakeDevices(ask).devices).follow(makeListener());

  expect(voice).toEqual({ problem: 'refused' });
});

test('a stream the browser can not listen to is let go', async () => {
  const { devices, events } = makeFakeDevices();
  const listen = () => {
    throw new DOMException('Sample rates differ', 'NotSupportedError');
  };

  const voice = await makeSingingService({ ...devices, listen }).follow(makeListener());

  expect(voice).toEqual({ problem: 'busy' });
  expect(events).toEqual(['track stopped']);
});

test('an unplugged microphone tells the listener', async () => {
  const { devices, track } = makeFakeDevices();
  const listener = makeListener();
  await makeSingingService(devices).follow(listener);

  track.dispatchEvent(new Event('ended'));

  expect(listener.ended).toHaveBeenCalledOnce();
});

test('turning the plugin off lets go of a followed voice, and of one the user allows only later', async () => {
  const early = makeFakeDevices();
  const earlySinging = makeSingingService(early.devices);
  await earlySinging.follow(makeListener());
  earlySinging.dispose();
  expect(early.events).toEqual(['input closed', 'track stopped']);

  let allow: (stream: MediaStream) => void = () => undefined;
  const late = makeFakeDevices(
    () =>
      new Promise((resolve) => {
        allow = resolve;
      }),
  );
  const lateSinging = makeSingingService(late.devices);
  const asking = lateSinging.follow(makeListener());
  lateSinging.dispose();
  allow(late.stream);
  expect(await asking).toEqual({ problem: 'busy' });
  expect(late.events).toEqual(['track stopped']);
});
