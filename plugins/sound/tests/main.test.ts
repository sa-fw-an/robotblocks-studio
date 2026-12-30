import type { PlainValue } from '@rbs/plugin-api';
import { beforeEach, expect, test, vi } from 'vitest';
import plugin from '../main';
import { BUILT_IN_INSTRUMENTS } from '../instruments';
import type {
  SoundMicService,
  SoundMixService,
  SoundNamesService,
  SoundService,
} from '../services';
import { findSoundStatus, showWhileLoading } from '../sound-status';
import { makeFakeApi, makeFakeOutput } from './fakes';

const LIVE_RUN = { isHeadless: false };

const fake = makeFakeOutput();
vi.mock('../tone-output', () => ({ makeToneOutput: () => fake.output }));

function startedApi(slotValues: PlainValue[] = []) {
  const parts = makeFakeApi(fake.clock, slotValues);
  void plugin.start?.(parts.api);
  return parts;
}

beforeEach(() => {
  fake.events.length = 0;
  fake.setUnlocked(false);
  fake.clock.now = 0;
  vi.stubGlobal('window', new EventTarget());
});

test('the sound plugin swaps in the audio clock', () => {
  const { clocks } = startedApi();
  expect(clocks).toEqual([fake.output]);
});

test('start adds the named instruments, like sound.piano and the simple synths', () => {
  const { sound } = startedApi();
  expect(sound().listInstruments()).toEqual(expect.arrayContaining(['sound.piano', 'sound.sine']));
});

test('a preview before the first Play sounds at once, though the run clock is still the page clock', () => {
  const { api } = makeFakeApi({ now: 60 });
  fake.clock.now = 2;
  void plugin.start?.(api);

  api.services
    .get<SoundService>('sound')
    .playNow({ channel: 'tool', instrument: 'sound.sine', hz: 440, length: 1, volume: 50 });

  expect(fake.events).toContainEqual(expect.objectContaining({ kind: 'start', at: 2 }));
});

test('every instrument is loaded before its first note', async () => {
  const everyInstrument = BUILT_IN_INSTRUMENTS.map(({ name }) => `sound.${name}`);
  const { api, holds, sound } = startedApi(everyInstrument);
  await plugin.run?.prepare?.(api, LIVE_RUN);

  for (const instrument of everyInstrument) {
    sound().play({ channel: 'a', instrument, hz: 440, at: 1, length: 0.5, volume: 100 });
  }
  expect(holds).toEqual([]);
  expect(fake.events.filter((event) => event.kind === 'start')).toHaveLength(
    everyInstrument.length,
  );
});

test('Play says so when a sound the project uses did not load', async () => {
  const { api, notified, sound } = startedApi(['drums.gone', 'sound.nothing']);
  sound().registerInstrument('drums.gone', { kind: 'unpitched-sample', url: 'gone.mp3' });
  fake.missingUrls.add('gone.mp3');

  await plugin.run?.prepare?.(api, LIVE_RUN);

  expect(notified).toEqual(['notLoaded']);
});

test('Play says nothing about a name no plugin has added yet', async () => {
  const { api, notified } = startedApi(['sound.nothing']);

  await plugin.run?.prepare?.(api, LIVE_RUN);

  expect(notified).toEqual([]);
});

test('Play tells of an instrument no plugin added, once every plugin is ready, and not again as it loops', () => {
  const { api, notified } = startedApi(['sound.piano', 'timbre.gone']);

  plugin.run?.reset?.(api, LIVE_RUN);
  plugin.run?.reset?.(api, { ...LIVE_RUN, isNextPass: true });

  expect(notified).toEqual(['noInstrument']);
});

test('prepare skips slot values that are not names', async () => {
  const { api } = startedApi([42, true]);
  await expect(plugin.run?.prepare?.(api, LIVE_RUN)).resolves.toBeUndefined();
});

test('Play pressed during the Stop fade waits, then gets ready', async () => {
  const { api } = startedApi();
  plugin.run?.stopped?.(api);
  let isReady = false;
  void plugin.run?.prepare?.(api, LIVE_RUN).then(() => {
    isReady = true;
  });
  await Promise.resolve();
  expect(isReady).toBe(false);

  fake.finishFade();
  await vi.waitFor(() => {
    expect(isReady).toBe(true);
  });
});

test('a headless run gets ready at once: no loading, no waiting for the Stop fade, no loading words', async () => {
  const { api } = startedApi(['sound.piano']);
  plugin.run?.stopped?.(api);
  const loadsBefore = fake.loadedUrls.length;
  let isReady = false;

  void plugin.run?.prepare?.(api, { isHeadless: true }).then(() => {
    isReady = true;
  });

  await vi.waitFor(() => {
    expect(isReady).toBe(true);
  });
  expect(fake.loadedUrls).toHaveLength(loadsBefore);
  fake.finishFade();
});

test('pressing Stop silences every sound', () => {
  const { api } = startedApi();
  plugin.run?.stopped?.(api);
  expect(fake.events).toMatchObject([{ kind: 'silence' }]);
});

test('pressing Play puts the master volume back to full, even after a run that ended by itself', () => {
  const { api, sound } = startedApi();
  sound().setMasterVolume(20, 0);
  plugin.run?.reset?.(api, { isHeadless: false });
  expect(fake.events.filter((event) => event.kind === 'masterVolume').at(-1)).toMatchObject({
    loudness: 1,
  });
});

test('a headless run leaves the live master volume alone', () => {
  const { api } = startedApi();
  plugin.run?.reset?.(api, { isHeadless: true });
  expect(fake.events).toEqual([]);
});

test('the first click on the page asks the browser to start sound', () => {
  startedApi();
  window.dispatchEvent(new Event('click'));
  expect(fake.events).toEqual([{ kind: 'unlock' }]);
});

test('a click after the system stopped sound, as for a phone call, turns it back on', () => {
  startedApi();
  fake.setUnlocked(true);
  window.dispatchEvent(new Event('click'));
  fake.setUnlocked(false);
  window.dispatchEvent(new Event('keydown'));
  expect(fake.events).toEqual([{ kind: 'unlock' }]);
});

test('the status says "Tap to turn on sound" until sound is on, then nothing', () => {
  const { api } = startedApi();
  const status = findSoundStatus(api);
  expect(status.hint()).toBe('tapToTurnOn');
  fake.setUnlocked(true);
  expect(status.hint()).toBe('none');
});

test('a new sound hint is said through the one announcer; the first one stays quiet', () => {
  const { announced } = startedApi();
  fake.setUnlocked(true);
  fake.setUnlocked(false);
  expect(announced).toEqual(['hints.pausedByDevice']);
});

test('the status says sound was paused when the system stops it', () => {
  const { api } = startedApi();
  fake.setUnlocked(true);
  fake.setUnlocked(false);
  expect(findSoundStatus(api).hint()).toBe('pausedByDevice');
});

test('"Loading sounds…" shows only when loading takes longer than about 0.3 s', async () => {
  const { api } = startedApi();
  const status = findSoundStatus(api);
  vi.useFakeTimers();
  let finishLoading = (): void => undefined;
  const loading = new Promise<void>((resolve) => {
    finishLoading = resolve;
  });
  const shown = showWhileLoading(api, loading);
  vi.advanceTimersByTime(200);
  expect(status.hint()).toBe('tapToTurnOn');
  vi.advanceTimersByTime(200);
  expect(status.hint()).toBe('loading');

  finishLoading();
  await shown;
  vi.useRealTimers();
  expect(status.hint()).toBe('tapToTurnOn');
});

test('switching the plugin off stops listening for clicks and lets go of the audio output', () => {
  const { api } = startedApi();
  plugin.stop?.(api);
  window.dispatchEvent(new Event('click'));
  expect(fake.events).toEqual([{ kind: 'dispose' }]);
});

// Just enough of the browser's microphone and Web Audio for the real `sound.mic` to open.
function stubMicrophone(events: string[]): void {
  const stream = { getTracks: () => [{ stop: () => events.push('track stopped') }] };
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => Promise.resolve(stream) } });
  vi.stubGlobal(
    'AudioContext',
    class {
      sampleRate = 48_000;
      createMediaStreamSource = () => ({ connect: () => undefined, disconnect: () => undefined });
      createAnalyser = () => ({ fftSize: 0 });
      close = () => {
        events.push('context closed');
        return Promise.resolve();
      };
    },
  );
}

test('turning the sound plugin off lets go of the microphone', async () => {
  const events: string[] = [];
  stubMicrophone(events);
  const { api } = startedApi();
  expect(await api.services.get<SoundMicService>('sound.mic').open()).toBe(true);

  plugin.stop?.(api);

  expect(events).toEqual(['context closed', 'track stopped']);
});

test('sound.names gives an own instrument its picker words, and another plugin its full name', () => {
  const { api } = startedApi();
  const names = api.services.get<SoundNamesService>('sound.names');

  expect(names.nameOf('sound.flute')).toBe('instruments.flute');
  expect(names.nameOf('timbre.bright')).toBe('timbre.bright');
});

test('sound.mix hands each thread its volume as a share of full', () => {
  const { api } = startedApi();

  api.services.get<SoundMixService>('sound.mix').moveThreads((thread) => thread * 10);

  expect(fake.events).toContainEqual({ kind: 'mixes', ofThreads1To3: [0.1, 0.2, 0.3] });
});
