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
  expect(events).toMatchObject([{ kind: 'start', synth: 'triangle' }]);
});

test('a sample instrument falls back to a simple synth, as no sample files ship yet', async () => {
  const { sound } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'sample', url: 'piano.mp3', hz: 262 });
  expect(await sound.load([PIANO])).toEqual({ failed: [PIANO] });
});

test('"the whole run pauses": an instrument not loaded before Play holds the run, then plays', async () => {
  const { sound, events, holds } = await makeTestSound();
  sound.registerInstrument(PIANO, { kind: 'synth', synth: 'fm', hz: 262 });
  sound.play({ ...TONE, instrument: PIANO, channel: 'a', hz: 440, at: 0, length: 1 });
  expect(holds).toHaveLength(1);
  expect(events).toEqual([]);

  await Promise.all(holds);
  await Promise.resolve();
  expect(events).toMatchObject([{ kind: 'start', synth: 'fm', at: 0 }]);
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
