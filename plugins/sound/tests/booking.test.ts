import { expect, test } from 'vitest';
import type { SoundEffect } from '../services';
import { makeTestSound, TONE } from './fakes';

const OFFSET = 10;

function startTimes(events: Awaited<ReturnType<typeof makeTestSound>>['events']): number[] {
  return events.flatMap((event) => (event.kind === 'start' ? [event.at] : []));
}

test('a note is booked at its run time turned into clock time', async () => {
  const { sound, events } = await makeTestSound(OFFSET);
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.25 });
  expect(events).toEqual([
    {
      kind: 'start',
      voice: 0,
      channel: 'a',
      sound: { kind: 'synth', synth: 'sine' },
      hz: 440,
      at: 10.5,
      length: 0.25,
      loudness: 1,
    },
  ]);
});

test('two threads playing a steady beat are booked at exact times', async () => {
  const { sound, events } = await makeTestSound(OFFSET);
  for (let beat = 0; beat < 4; beat += 1) {
    sound.play({ ...TONE, channel: 'first', hz: 440, at: beat * 0.5, length: 0.1 });
    sound.play({ ...TONE, channel: 'second', hz: 660, at: beat * 0.5, length: 0.1 });
  }
  expect(startTimes(events)).toEqual([10, 10, 10.5, 10.5, 11, 11, 11.5, 11.5]);
});

test('a note booked in the past plays now, never earlier', async () => {
  const { sound, events, clock } = await makeTestSound(OFFSET);
  clock.now = 12;
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.25 });
  expect(startTimes(events)).toEqual([12]);
});

test('volume 0 to 100 becomes loudness 0 to 1, kept inside that range', async () => {
  const { sound, events } = await makeTestSound();
  for (const volume of [50, 150, -5]) {
    sound.play({ ...TONE, volume, channel: 'a', hz: 440, at: 0, length: 0.25 });
  }
  const loudness = events.flatMap((event) => (event.kind === 'start' ? [event.loudness] : []));
  expect(loudness).toEqual([0.5, 1, 0]);
});

test("volume 50 plays at the instrument's default volume, and 0 and 100 stay silent and loudest", async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument('sound.viola', {
    kind: 'synth',
    synth: 'sine',
    hz: 440,
    defaultVolume: 20,
  });
  await sound.load(['sound.viola']);
  for (const volume of [0, 25, 50, 75, 100]) {
    sound.play({ instrument: 'sound.viola', volume, channel: 'a', hz: 440, at: 0, length: 0.25 });
  }
  const loudness = events.flatMap((event) => (event.kind === 'start' ? [event.loudness] : []));
  expect(loudness).toEqual([0, 0.1, 0.2, 0.6, 1]);
});

test('a note carries its vibrato to the audio device', async () => {
  const { sound, events } = await makeTestSound();
  const vibrato = { depth: 20, rateHz: 5 };
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 1, vibrato });
  expect(events).toMatchObject([{ kind: 'start', vibrato }]);
});

test('a note carries its effects and its glide to the audio device', async () => {
  const { sound, events } = await makeTestSound();
  const effects: SoundEffect[] = [{ kind: 'distortion', amount: 40 }];
  const glide = { fromHz: 392, seconds: 0.1 };
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 1, effects, glide });
  expect(events).toMatchObject([{ kind: 'start', effects, glide }]);
});

test('a note and a hit carry their pan to the audio device', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 1, pan: -40 });
  sound.hit({ ...TONE, channel: 'b', at: 0, length: 1, pan: 60 });
  expect(events).toMatchObject([
    { kind: 'start', pan: -40 },
    { kind: 'start', pan: 60 },
  ]);
});

test('a note and a hit carry their volume in the mix to the audio device, apart from their loudness', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ channel: '1/a', ...TONE, hz: 440, at: 1, length: 1, mixVolume: 50 });
  sound.hit({ channel: '2/a', ...TONE, at: 2, length: 1, mixVolume: 0 });
  sound.play({ channel: '3/a', ...TONE, hz: 440, at: 3, length: 1 });

  expect(events).toMatchObject([
    { loudness: 1, mix: 0.5 },
    { loudness: 1, mix: 0 },
    { loudness: 1 },
  ]);
  expect(events[2]).not.toHaveProperty('mix');
});

test('a sound shorter than about 10 ms sounds for 10 ms', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 0.001 });
  expect(events).toMatchObject([{ kind: 'start', length: 0.01 }]);
});

test("a hit plays at its instrument's own pitch", async () => {
  const { sound, events } = await makeTestSound();
  sound.registerInstrument('drums.kick', { kind: 'synth', synth: 'fm', hz: 50 });
  await sound.load(['drums.kick']);
  sound.hit({ channel: 'a', instrument: 'drums.kick', at: 1, length: 0.25, volume: 100 });
  expect(events).toMatchObject([
    { kind: 'start', sound: { kind: 'synth', synth: 'fm' }, hz: 50, at: 1 },
  ]);
});

test('the master volume is booked at its run time turned into clock time', async () => {
  const { sound, events } = await makeTestSound(OFFSET);
  sound.setMasterVolume(25, 2);
  expect(events).toEqual([{ kind: 'masterVolume', loudness: 0.25, at: 12 }]);
});

test('a render records each booking as it was made, and plays nothing', async () => {
  const { sound, events, render } = await makeTestSound(OFFSET);
  const note = { ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.25, pan: -50 };
  const hit = { ...TONE, channel: 'a', at: 1, length: 0.25 };
  render.isOn = true;

  sound.play(note);
  sound.hit(hit);
  sound.setMasterVolume(25, 2);

  expect(events).toEqual([]);
  expect(render.bookings).toEqual([
    { name: 'sound.note', runTime: 0.5, data: note },
    { name: 'sound.hit', runTime: 1, data: hit },
    { name: 'sound.masterVolume', runTime: 2, data: { volume: 25 } },
  ]);
});

test('a render loads nothing, even for an instrument that is not loaded yet', async () => {
  const { sound, holds, loadedUrls, render } = await makeTestSound();
  sound.registerInstrument('sound.piano', { kind: 'unpitched-sample', url: 'piano.mp3' });
  render.isOn = true;

  sound.play({ ...TONE, instrument: 'sound.piano', channel: 'a', hz: 440, at: 0, length: 1 });

  expect(holds).toEqual([]);
  expect(loadedUrls).toEqual([]);
});

test('every instrument added is listed, in the order it was added', async () => {
  const { sound } = await makeTestSound();
  sound.registerInstrument('drums.kick', { kind: 'synth', synth: 'fm', hz: 50 });
  expect(sound.listInstruments()).toEqual([TONE.instrument, 'drums.kick']);
});

test('tuned instruments leave out sounds with no pitch of their own: drum recordings and noises', async () => {
  const { sound } = await makeTestSound();
  sound.registerInstrument('drums.kick', { kind: 'unpitched-sample', url: 'kick.mp3' });
  sound.registerInstrument('drums.white-noise', { kind: 'synth', synth: 'white-noise', hz: 0 });
  sound.registerInstrument('other.harp', { kind: 'sample', recordings: [] });
  expect(sound.listTunedInstruments()).toEqual([TONE.instrument, 'other.harp']);
});

test('a crescendo note books the loudness it starts at and the loudness it ends at', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, volume: 50, endVolume: 60, channel: 'a', hz: 440, at: 0, length: 1 });
  expect(events[0]).toMatchObject({ kind: 'start', loudness: 0.5, endLoudness: 0.6 });
});

test('a note outside a crescendo books no end loudness', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0, length: 1 });
  expect(events[0]).not.toHaveProperty('endLoudness');
});

test('a run heard from 5 seconds on books no sound from before, and a volume set before from its start', async () => {
  const { sound, events, clock } = await makeTestSound(OFFSET, 5);
  clock.now = 14;
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 4, length: 3 });
  sound.hit({ ...TONE, channel: 'a', at: 4.5, length: 1 });
  sound.stopInstrument(TONE.instrument, 4);
  sound.setMasterVolume(30, 2);
  sound.play({ ...TONE, channel: 'a', hz: 660, at: 5, length: 1 });

  expect(events).toMatchObject([
    { kind: 'masterVolume', at: 15 },
    { kind: 'start', hz: 660, at: 15 },
  ]);
});
