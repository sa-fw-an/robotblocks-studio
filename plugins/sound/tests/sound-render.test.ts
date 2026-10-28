import type { Booking } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import type { HitBooking, InstrumentSource, NoteBooking } from '../services';
import { makeSoundRender } from '../sound-render';
import { makeFakeOutput, makeTestSound, TONE } from './fakes';
import type { FakeOutput } from './fakes';

// Each output the offline render makes is a fake that records what it is asked to play.
const offlineOutputs: FakeOutput[] = [];
vi.mock('../tone-output', () => ({
  makeToneOutput: () => {
    const fake = makeFakeOutput();
    offlineOutputs.push(fake);
    return fake.output;
  },
}));

// Tone's Offline runs the booking step, then "renders": here each channel holds its own number.
const offlineCalls: { seconds: number; channelCount: number; sampleRate: number }[] = [];
vi.mock('tone', () => ({
  Offline: async (
    book: () => Promise<void>,
    seconds: number,
    channelCount: number,
    sampleRate: number,
  ) => {
    offlineCalls.push({ seconds, channelCount, sampleRate });
    await book();
    return { getChannelData: (channel: number) => Float32Array.of(channel) };
  },
}));

const PIANO: InstrumentSource = {
  kind: 'sample',
  recordings: [{ url: 'piano.mp3', note: 'C4' }],
  defaultVolume: 100,
};
const KICK: InstrumentSource = { kind: 'unpitched-sample', url: 'kick.mp3', defaultVolume: 100 };

const NOTE: NoteBooking = {
  channel: '1/sound.piano',
  instrument: 'sound.piano',
  hz: 440,
  at: 0.5,
  length: 1,
  volume: 50,
  pan: -20,
};
const SINE_NOTE: NoteBooking = {
  ...TONE,
  channel: '1/sound.sine',
  hz: 660,
  at: 0,
  length: 0.25,
  effects: [{ kind: 'distortion', amount: 40 }],
};
const HIT: HitBooking = {
  channel: '2/drums.kick',
  instrument: 'drums.kick',
  at: 1,
  length: 0.5,
  volume: 80,
};

const BOOKINGS: Booking[] = [
  { name: 'sound.note', runTime: SINE_NOTE.at, data: SINE_NOTE },
  { name: 'sound.note', runTime: NOTE.at, data: NOTE },
  { name: 'stage.drawing', runTime: 0.5, data: { kind: 'clear' } },
  { name: 'sound.hit', runTime: HIT.at, data: HIT },
  { name: 'sound.masterVolume', runTime: 1.5, data: { volume: 30 } },
];

// The live sound service with no run offset, so its clock times are run times, like offline.
async function makeLiveSound() {
  const live = await makeTestSound();
  live.sound.registerInstrument('sound.piano', PIANO);
  live.sound.registerInstrument('drums.kick', KICK);
  await live.sound.load(['sound.piano', 'drums.kick']);
  return live;
}

test('"WAV export sounds the same as live play (same bookings)": offline, the bookings start the same voices as live play', async () => {
  const live = await makeLiveSound();
  live.sound.play(SINE_NOTE);
  live.sound.play(NOTE);
  live.sound.hit(HIT);
  live.sound.setMasterVolume(30, 1.5);

  await makeSoundRender(live.sound).renderOffline(BOOKINGS, 3, 44100);

  expect(offlineOutputs.at(-1)?.events).toEqual(live.events);
  expect(live.events.filter((event) => event.kind === 'start')).toHaveLength(3);
});

test('a crescendo note swells the same in the render as in live play', async () => {
  const live = await makeLiveSound();
  const swelling: NoteBooking = { ...SINE_NOTE, volume: 50, endVolume: 70 };
  live.sound.play(swelling);

  const booked: Booking[] = [{ name: 'sound.note', runTime: swelling.at, data: swelling }];
  await makeSoundRender(live.sound).renderOffline(booked, 3, 44100);

  expect(offlineOutputs.at(-1)?.events).toEqual(live.events);
  expect(live.events[0]).toMatchObject({ endLoudness: 0.7 });
});

test('a stopped instrument stops in the render just as in live play', async () => {
  const live = await makeLiveSound();
  live.sound.play(SINE_NOTE);
  live.sound.stopInstrument(SINE_NOTE.instrument, 0.1);

  const booked: Booking[] = [
    { name: 'sound.note', runTime: SINE_NOTE.at, data: SINE_NOTE },
    { name: 'sound.stopInstrument', runTime: 0.1, data: { instrument: SINE_NOTE.instrument } },
  ];
  await makeSoundRender(live.sound).renderOffline(booked, 3, 44100);

  expect(offlineOutputs.at(-1)?.events).toEqual(live.events);
  expect(live.events.at(-1)).toEqual({ kind: 'stop', voice: 0, at: 0.1 });
});

test('the offline render is as long and as fine as asked, in stereo, and gives back both channels', async () => {
  const live = await makeLiveSound();

  const rendered = await makeSoundRender(live.sound).renderOffline(BOOKINGS, 3, 22050);

  expect(offlineCalls.at(-1)).toEqual({ seconds: 3, channelCount: 2, sampleRate: 22050 });
  expect(rendered).toEqual({
    sampleRate: 22050,
    channels: [Float32Array.of(0), Float32Array.of(1)],
  });
});

test('every instrument the bookings name loads before the first booking, so the render never waits', async () => {
  const live = await makeLiveSound();

  await makeSoundRender(live.sound).renderOffline(BOOKINGS, 3, 44100);

  expect(offlineOutputs.at(-1)?.loadedUrls).toEqual(['piano.mp3', 'kick.mp3']);
});
