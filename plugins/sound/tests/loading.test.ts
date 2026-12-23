import { expect, test } from 'vitest';
import { makeTestSound, TONE } from './fakes';

const PIANO = 'sound.piano';

test('a loaded instrument books its first note at once, with no hold', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 0.25 });
  expect(events).toHaveLength(1);
  expect(holds).toEqual([]);
});

test('an unknown instrument falls back to a simple synth, and loading says so', async () => {
  const { sound, events } = await makeTestSound();
  const report = await sound.load(['sound.nothing']);
  sound.play({ ...TONE, instrument: 'sound.nothing', channel: 'a', hz: 440, at: 0, length: 1 });
  expect(report).toEqual({ failed: ['sound.nothing'] });
  expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'synth', synth: 'triangle' } }]);
});

test('a sample instrument loads its recording, then plays it shifted from the note it was made at', async () => {
  const { sound, events, loadedUrls } = await makeTestSound();
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'A4' }],
  });
  expect(await sound.load([PIANO])).toEqual({ failed: [] });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 880, at: 0, length: 1 });
  expect(loadedUrls).toEqual(['piano.mp3']);
  expect(events).toMatchObject([
    { kind: 'start', hz: 880, sound: { kind: 'sample', url: 'piano.mp3', recordedHz: 440 } },
  ]);
});

test('"If a sample fails to load, that instrument falls back to a simple synth sound"', async () => {
  const { sound, events, missingUrls } = await makeTestSound();
  missingUrls.add('piano.mp3');
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  expect(await sound.load([PIANO])).toEqual({ failed: [PIANO] });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'synth', synth: 'triangle' } }]);
});

test('a sound that failed to load is tried again the next time it is asked for', async () => {
  const { sound, events, missingUrls } = await makeTestSound();
  missingUrls.add('piano.mp3');
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  await sound.load([PIANO]);
  missingUrls.clear();

  expect(await sound.load([PIANO])).toEqual({ failed: [] });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });

  expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'sample' } }]);
});

test('a key held on a sound that failed to load plays a short sound, not one that never ends', async () => {
  const { sound, events, missingUrls } = await makeTestSound();
  missingUrls.add('piano.mp3');
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  await sound.load([PIANO]);

  sound.holdNow({ ...TONE, instrument: PIANO, channel: 'key', hz: 440 });
  sound.releaseNow('key');
  await sound.load([PIANO]);

  expect(events).toMatchObject([{ kind: 'start', length: 0.5 }]);
});

test('a sample changed while it loads plays with its new tuning', async () => {
  const { sound, events } = await makeTestSound();
  const tunedBy = (cents: number) => ({
    kind: 'sample' as const,
    recordings: [{ url: 'voice.wav', note: 'A4', cents }],
  });
  sound.registerInstrument(PIANO, tunedBy(0));
  const loading = sound.load([PIANO]);
  sound.registerInstrument(PIANO, tunedBy(1200));
  await loading;

  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });

  expect(events).toMatchObject([{ kind: 'start', sound: { recordedHz: 220 } }]);
});

test('two loads of one sample instrument fetch its recording once', async () => {
  const { sound, loadedUrls } = await makeTestSound();
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  await Promise.all([sound.load([PIANO]), sound.load([PIANO, PIANO])]);
  expect(loadedUrls).toEqual(['piano.mp3']);
});

test('an unpitched sample, like a drum, plays its recording as it is, whatever the pitch', async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument('drums.kick', { kind: 'unpitched-sample', url: 'kick.mp3' });
  await sound.load(['drums.kick']);
  sound.hit({ ...TONE, instrument: 'drums.kick', channel: 'a', at: 0, length: 0.25 });
  expect(events).toMatchObject([
    { kind: 'start', sound: { kind: 'unpitched-sample', url: 'kick.mp3' } },
  ]);
});

test('a sample preview plays as soon as its recording has loaded, holding no run', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.registerInstrument(PIANO, {
    kind: 'sample',
    recordings: [{ url: 'piano.mp3', note: 'C4' }],
  });
  sound.playNow({ ...TONE, instrument: PIANO, channel: 'preview', hz: 440, length: 0.5 });
  expect(events).toEqual([]);
  await sound.load([PIANO]);
  expect(holds).toEqual([]);
  expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'sample' } }]);
});

test('"the whole run pauses": an instrument not loaded before Play holds the run, then plays', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  expect(holds).toHaveLength(1);
  expect(events).toEqual([]);

  await Promise.all(holds);
  await Promise.resolve();
  expect(events).toMatchObject([{ kind: 'start', sound: { kind: 'synth', synth: 'fm' }, at: 0 }]);
});

test('while an instrument loads mid-run, every other note waits too, in order', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  sound.play({ ...TONE, channel: 'b', hz: 660, at: 0, length: 1 });
  expect(events).toEqual([]);

  await Promise.all(holds);
  await Promise.resolve();
  expect(events.map((event) => (event.kind === 'start' ? event.hz : 0))).toEqual([440, 660]);
});

test('Stop while an instrument loads drops the notes still waiting', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  sound.silence();

  await Promise.all(holds);
  await Promise.resolve();
  expect(events.filter((event) => event.kind === 'start')).toEqual([]);
});

test('after Stop during a mid-run load, the next run books a loaded note at once', async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  sound.silence();

  sound.play({ ...TONE, channel: 'b', hz: 660, at: 0, length: 1 });
  expect(events.filter((event) => event.kind === 'start')).toHaveLength(1);
});

test('a preview plays right now on the clock, whatever the run offset, and holds no run', async () => {
  const { sound, events, holds, clock } = await makeTestSound(100);
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  clock.now = 7;

  sound.playNow({ ...TONE, instrument: PIANO, channel: 'preview', hz: 440, length: 0.5 });
  await Promise.resolve();

  expect(holds).toEqual([]);
  expect(events).toMatchObject([
    { kind: 'start', sound: { kind: 'synth', synth: 'fm' }, hz: 440, at: 7 },
  ]);
});

test("a preview hit plays right now at the instrument's own pitch", async () => {
  const { sound, events, clock } = await makeTestSound(100);
  clock.now = 3;

  sound.hitNow({ ...TONE, channel: 'preview', length: 0.5 });
  await Promise.resolve();

  expect(events).toMatchObject([
    { kind: 'start', sound: { kind: 'synth', synth: 'sine' }, hz: 440, at: 3 },
  ]);
});
