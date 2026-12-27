import type { Booking, SentMessage } from '@rbs/plugin-api';
import { expect, test, vi } from 'vitest';
import { hertzOfKey, nearestKey, readSong } from '../read-song';
import { barsOf, meterChanged, notePlayed, threadStarted } from './make-song';

const SETTINGS = {
  a4: 440,
  barsOf: () => barsOf(1),
};

function read(messages: SentMessage[], bookings: Booking[] = []) {
  return readSong({ messages, bookings, endReason: 'finished' }, SETTINGS);
}

// The notes of the first part as key, start and length.
function notesOf(messages: SentMessage[]): number[][] {
  const [part] = read([threadStarted('s1'), ...messages]).parts;
  return (part?.notes ?? []).map(({ key, at, seconds }) => [key, at, seconds]);
}

function noteBooking(runTime: number, channel: string, volume = 50): Booking {
  const data = { channel, instrument: 'sound.sine', hz: 440, at: runTime, length: 1, volume };
  return { name: 'sound.note', runTime, data };
}

test('A4 is key 57, and a pitch between two keys is played on the nearer one', () => {
  expect(nearestKey(440, 440)).toBe(57);
  expect(nearestKey(442, 442)).toBe(57);
  expect(nearestKey(450, 440)).toBe(57);
  expect(nearestKey(455, 440)).toBe(58);
  expect(hertzOfKey(69, 440)).toBeCloseTo(880);
});

test('each pitch of a chord is a note, and two pitches on one key are one press', () => {
  expect(notesOf([notePlayed('0', { hz: [440, 523.25, 443] })])).toEqual([
    [57, 0, 0.5],
    [60, 0, 0.5],
  ]);
});

test('a tied note is one long note, and a repeated one is two', () => {
  const first = notePlayed('0');

  expect(notesOf([first, notePlayed('1/4', { heldHz: [440] })])).toEqual([[57, 0, 1]]);
  expect(notesOf([first, notePlayed('1/4')])).toHaveLength(2);
});

test('a chord tied in part holds one pitch on and presses the other', () => {
  const messages = [
    notePlayed('0', { hz: [440, 880] }),
    notePlayed('1/4', { hz: [440, 660], heldHz: [440] }),
  ];

  expect(notesOf(messages)).toEqual([
    [57, 0, 1],
    [69, 0, 0.5],
    [64, 0.5, 0.5],
  ]);
});

test('a note ends where its key is pressed again', () => {
  const messages = [notePlayed('0', { length: 5 }), notePlayed('1/4')];

  expect(notesOf(messages)[0]).toEqual([57, 0, 0.5]);
});

test('rests, silent notes, drums and pitches past every piano are not for playing', () => {
  const messages = [
    notePlayed('0', { hz: [] }),
    notePlayed('1/4', { isSilent: true }),
    notePlayed('2/4', { hz: [], drums: ['snare'] }),
    notePlayed('3/4', { hz: [40000] }),
  ];

  expect(read([threadStarted('s1'), ...messages]).parts).toEqual([]);
});

test('each stack that plays pitches is a part, with its name, and its threads are one part', () => {
  const messages = [
    threadStarted('s1', 'Tune'),
    threadStarted('s2', 'Drums'),
    threadStarted('s1', 'Tune'),
    threadStarted('s3'),
    notePlayed('0', { thread: 4 }),
    notePlayed('0', { thread: 1 }),
    notePlayed('1/4', { thread: 3 }),
    notePlayed('0', { thread: 2, hz: [] }),
  ];

  const { parts } = read(messages);

  expect(parts.map(({ stack, name, notes }) => [stack, name, notes.length])).toEqual([
    ['s1', 'Tune', 2],
    ['s3', '', 1],
  ]);
});

test("a part's bars are counted from its first thread, to the end of its last note", () => {
  const first = [meterChanged(3, '1/4'), notePlayed('0'), notePlayed('1/4')];
  const second = [threadStarted('s1'), notePlayed('0', { thread: 2, start: 4 })];
  const count = vi.fn(() => barsOf(2));

  const { parts } = readSong(
    { messages: [threadStarted('s1'), ...first, ...second], bookings: [], endReason: 'finished' },
    { a4: 440, barsOf: count },
  );

  expect(count).toHaveBeenCalledWith('s1', first, 4.5);
  expect(parts[0]?.bars).toEqual(barsOf(2));
});

test('every sound keeps its stack, and the master volume is worked into it', () => {
  const bookings: Booking[] = [
    noteBooking(1, '2/sound.sine'),
    { name: 'sound.masterVolume', runTime: 0.5, data: { volume: 40 } },
    noteBooking(0, '1/sound.sine'),
  ];

  const { sounds } = read([threadStarted('s1'), threadStarted('s2')], bookings);

  expect(sounds).toMatchObject([
    { stack: 's1', at: 0, note: { volume: 50 } },
    { stack: 's2', at: 1, note: { volume: 20 } },
  ]);
});

test('a song cut at the longest time says so', () => {
  expect(readSong({ messages: [], bookings: [], endReason: 'timeLimit' }, SETTINGS).isCut).toBe(
    true,
  );
  expect(read([]).isCut).toBe(false);
});

test('with a groove a note is pressed when it is heard, and a tied one is still one long note', () => {
  const first = notePlayed('0', { heardStart: 0.01, heardLength: 0.6 });
  const tied = notePlayed('1/4', { heldHz: [440], heardStart: 0.63, heardLength: 0.37 });

  expect(notesOf([first])).toEqual([[57, 0.01, 0.6]]);
  expect(notesOf([first, tied])).toEqual([[57, 0.01, 0.99]]);
});
