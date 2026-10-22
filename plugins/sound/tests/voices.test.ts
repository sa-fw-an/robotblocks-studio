import { expect, test } from 'vitest';
import { RELEASE_SECONDS } from '../sound-output';
import { VOICE_LIMIT } from '../voices';
import { makeTestSound, TONE } from './fakes';

const LONG_LENGTH = 5;
const THREADS = 16;
const CHORD = [262, 330, 392];
const STOP_SILENT_WITHIN_SECONDS = 0.05;
// v3's gong recording rings for about 5 s.
const GONG_SECONDS = 5;
const GONG = { instrument: 'drums.gong', channel: 'drum', volume: 100 };

type TestSound = Awaited<ReturnType<typeof makeTestSound>>;

function fillEveryVoice(sound: TestSound['sound'], channels: string[]): void {
  channels.forEach((channel, index) => {
    sound.play({ ...TONE, channel, hz: 440, at: index * 0.01, length: LONG_LENGTH });
  });
}

function stops(events: TestSound['events']) {
  return events.filter((event) => event.kind === 'stop');
}

function countSounding(events: TestSound['events']): number {
  return events.filter((event) => event.kind === 'start').length - stops(events).length;
}

test('one sound too many steals the oldest voice in its own channel', async () => {
  const { sound, events } = await makeTestSound();
  fillEveryVoice(sound, ['a', ...Array<string>(VOICE_LIMIT - 1).fill('b')]);
  sound.play({ ...TONE, channel: 'b', hz: 440, at: 1, length: 0.25 });
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 1, at: 1 }]);
});

test('one sound too many in a new channel steals the oldest voice overall', async () => {
  const { sound, events } = await makeTestSound();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  sound.play({ ...TONE, channel: 'new', hz: 440, at: 1, length: 0.25 });
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 0, at: 1 }]);
});

test('a voice that is already fading out is stolen first', async () => {
  const { sound, events } = await makeTestSound();
  sound.play({ ...TONE, channel: 'b', hz: 440, at: 0, length: LONG_LENGTH });
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.5 });
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT - 2).fill('b'));
  const whileFading = 1 + RELEASE_SECONDS / 2;
  sound.play({ ...TONE, channel: 'b', hz: 440, at: whileFading, length: 0.25 });
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 1, at: whileFading }]);
});

test('a sound booked before a full set of later voices still keeps to the voice limit', async () => {
  const { sound, events } = await makeTestSound();
  for (let index = 0; index < VOICE_LIMIT; index += 1) {
    sound.play({ ...TONE, channel: 'a', hz: 440, at: 1, length: 1 });
  }
  sound.play({ ...TONE, channel: 'b', hz: 440, at: 0, length: 2 });
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 0, at: 1 }]);
});

test('voices that have faded out do not count toward the limit', async () => {
  const { sound, events, clock } = await makeTestSound();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  clock.now = LONG_LENGTH + 1;
  sound.play({ ...TONE, channel: 'a', hz: 440, at: LONG_LENGTH + 1, length: 0.25 });
  expect(stops(events)).toEqual([]);
});

test('"Too many notes at once (16 threads playing chords): voice limit holds, no crash or crackle."', async () => {
  const { sound, events } = await makeTestSound();
  for (let beat = 0; beat < 8; beat += 1) {
    for (let thread = 1; thread <= THREADS; thread += 1) {
      for (const hz of CHORD) {
        sound.play({ ...TONE, channel: `thread${thread}`, hz, at: beat * 0.25, length: 1 });
      }
    }
  }
  expect(countSounding(events)).toBeLessThanOrEqual(VOICE_LIMIT);
  expect(stops(events).every((stop) => stop.at >= 0)).toBe(true);
});

test('"Silent within about 50 ms of pressing Stop": silence fades every sound out quickly', async () => {
  const { sound, events } = await makeTestSound();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  sound.silence();
  const silence = events.find((event) => event.kind === 'silence');
  expect(silence?.fadeSeconds).toBeLessThan(STOP_SILENT_WITHIN_SECONDS);
});

test('after silence every voice is forgotten, so new sounds steal nothing', async () => {
  const { sound, events } = await makeTestSound();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  sound.silence();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  expect(stops(events)).toEqual([]);
});

async function makeGongSound() {
  const testSound = await makeTestSound();
  testSound.recordingSeconds.set('gong.mp3', GONG_SECONDS);
  testSound.sound.registerInstrument('drums.gong', { kind: 'unpitched-sample', url: 'gong.mp3' });
  await testSound.sound.load(['drums.gong']);
  return testSound;
}

test('fast gong hits keep to the voice limit, as each one rings to the end of its recording', async () => {
  const { sound, events } = await makeGongSound();
  for (let index = 0; index <= VOICE_LIMIT; index += 1) {
    sound.hit({ ...GONG, at: index * 0.1, length: 0.1 });
  }
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 0, at: VOICE_LIMIT * 0.1 }]);
});

test('a drum that still rings is not stolen as if it were fading out', async () => {
  const { sound, events } = await makeGongSound();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT - 1).fill('a'));
  sound.hit({ ...GONG, at: 0.5, length: 0.1 });
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 1, length: 0.25 });
  expect(stops(events)).toEqual([{ kind: 'stop', voice: 0, at: 1 }]);
});
