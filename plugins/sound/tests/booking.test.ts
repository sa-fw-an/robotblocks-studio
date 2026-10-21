import { expect, test } from 'vitest';
import { makeSoundService, VOICE_LIMIT } from '../sound-service';
import { makeFakeOutput, makeFakeTime, TONE } from './fakes';

const OFFSET = 10;
const LONG_LENGTH = 5;

function setUp() {
  const { output, events } = makeFakeOutput();
  const { time, clock } = makeFakeTime(OFFSET);
  return { sound: makeSoundService(time, output), events, clock };
}

function fillEveryVoice(sound: ReturnType<typeof setUp>['sound'], channels: string[]): void {
  channels.forEach((channel, index) => {
    sound.play({ ...TONE, channel, hz: 440, at: index * 0.01, length: LONG_LENGTH });
  });
}

test('a sound is booked at its run time turned into clock time', () => {
  const { sound, events } = setUp();
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.25 });
  expect(events).toEqual([{ kind: 'start', voice: 0, hz: 440, at: 10.5, length: 0.25 }]);
});

test('two threads playing a steady beat are booked at exact times', () => {
  const { sound, events } = setUp();
  for (let beat = 0; beat < 4; beat += 1) {
    sound.play({ ...TONE, channel: 'first', hz: 440, at: beat * 0.5, length: 0.1 });
    sound.play({ ...TONE, channel: 'second', hz: 660, at: beat * 0.5, length: 0.1 });
  }
  const startTimes = events.map((event) => (event.kind === 'start' ? event.at : undefined));
  expect(startTimes).toEqual([10, 10, 10.5, 10.5, 11, 11, 11.5, 11.5]);
});

test('a sound booked in the past plays now, never earlier', () => {
  const { sound, events, clock } = setUp();
  clock.now = 12;
  sound.play({ ...TONE, channel: 'a', hz: 440, at: 0.5, length: 0.25 });
  expect(events).toEqual([{ kind: 'start', voice: 0, hz: 440, at: 12, length: 0.25 }]);
});

test('one sound too many steals the oldest voice in its own channel', () => {
  const { sound, events } = setUp();
  fillEveryVoice(sound, ['a', ...Array<string>(VOICE_LIMIT - 1).fill('b')]);
  sound.play({ ...TONE, channel: 'b', hz: 440, at: 1, length: 0.25 });
  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 1, at: 11 },
  ]);
});

test('one sound too many in a new channel steals the oldest voice overall', () => {
  const { sound, events } = setUp();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  sound.play({ ...TONE, channel: 'new', hz: 440, at: 1, length: 0.25 });
  expect(events.filter((event) => event.kind === 'stop')).toEqual([
    { kind: 'stop', voice: 0, at: 11 },
  ]);
});

test('the voice limit holds: never more voices at once than the limit', () => {
  const { sound, events } = setUp();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT * 2).fill('a'));
  const startCount = events.filter((event) => event.kind === 'start').length;
  const stopCount = events.filter((event) => event.kind === 'stop').length;
  expect(startCount - stopCount).toBe(VOICE_LIMIT);
});

test('voices that have finished do not count toward the limit', () => {
  const { sound, events, clock } = setUp();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  clock.now = OFFSET + LONG_LENGTH + 1;
  sound.play({ ...TONE, channel: 'a', hz: 440, at: LONG_LENGTH + 1, length: 0.25 });
  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});

test('silence fades out every sound and forgets every voice', () => {
  const { sound, events } = setUp();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  sound.silence();
  fillEveryVoice(sound, Array<string>(VOICE_LIMIT).fill('a'));
  expect(events.filter((event) => event.kind === 'silence')).toHaveLength(1);
  expect(events.some((event) => event.kind === 'stop')).toBe(false);
});
