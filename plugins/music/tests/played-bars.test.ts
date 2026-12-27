import type { SentMessage } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { fillBars, readBars } from '../played-bars';

const COMMON_TIME = { meter: { beats: 4, barLength: 1 }, secondsPerWhole: 2, pickup: 0 };

// A quarter note, two seconds to the whole note, unless told otherwise.
function notePlayed(place: string, data: Record<string, unknown> = {}): SentMessage {
  const [top = 0, bottom = 1] = place.split('/').map(Number);
  const note = {
    ...{ thread: 1, start: (top / bottom) * 2, length: 0.5 },
    ...{ wholeNotesPlayed: place, noteValue: '1/4' },
  };
  // Every value a test gives is plain data, as a message's is.
  return { name: 'music.notePlayed', data: { ...note, ...data } };
}

function meterChanged(beatsPerBar: number, beatValue: string): SentMessage {
  return { name: 'music.meterChanged', data: { thread: 1, beatsPerBar, beatValue } };
}

function numbersAndStarts(messages: SentMessage[], start = COMMON_TIME): [number, number][] {
  return readBars(messages, start).map(({ number, at }) => [number, Math.round(at * 1000) / 1000]);
}

function quarters(count: number, from = 0): SentMessage[] {
  return Array.from({ length: count }, (_note, index) => notePlayed(`${from + index}/4`));
}

test('four quarter notes fill a bar of 4/4', () => {
  expect(numbersAndStarts(quarters(9))).toEqual([
    [1, 0],
    [2, 2],
    [3, 4],
  ]);
});

test('a bar line inside a long note falls at its share of the note', () => {
  const messages = [notePlayed('0', { noteValue: '2', length: 4 })];

  expect(numbersAndStarts(messages)).toEqual([
    [1, 0],
    [2, 2],
  ]);
});

test('a new meter before the first note takes the place of the first', () => {
  expect(numbersAndStarts([meterChanged(3, '1/4'), ...quarters(6)])).toEqual([
    [1, 0],
    [2, 1.5],
  ]);
});

test('a new meter halfway through a bar starts a new bar', () => {
  const messages = [...quarters(6), meterChanged(3, '1/4'), ...quarters(3, 6)];

  expect(readBars(messages, COMMON_TIME)).toMatchObject([
    { number: 1, at: 0, beats: 4 },
    { number: 2, at: 2, beats: 4, seconds: 1 },
    { number: 3, at: 3, beats: 3, seconds: 1.5 },
  ]);
});

test('a pickup is bar 0, before bar 1', () => {
  expect(numbersAndStarts(quarters(6), { ...COMMON_TIME, pickup: 1 / 4 })).toEqual([
    [0, 0],
    [1, 0.5],
    [2, 2.5],
  ]);
});

test('bars follow the tempo as it changes', () => {
  const slowBar = quarters(4, 4).map((message, index) => {
    const data = { ...(message.data as object), start: 2 + index, length: 1 };
    return { ...message, data };
  });

  expect(readBars([...quarters(4), ...slowBar], COMMON_TIME)).toMatchObject([
    { seconds: 2 },
    { at: 2, seconds: 4 },
  ]);
});

test('a broken meter or note is left out, and a silly one makes only so many bars', () => {
  const broken = { name: 'music.notePlayed', data: { thread: 1, start: 0 } };
  expect(readBars([meterChanged(0, '1/4'), broken], COMMON_TIME)).toEqual([]);

  const endless = [notePlayed('0', { noteValue: '100000000', length: 600 })];
  expect(readBars(endless, COMMON_TIME)).toHaveLength(5000);
});

test('a part that comes in after two bars counts them, and its bars reach the end of the song', () => {
  const bars = fillBars([{ number: 1, at: 4, seconds: 2, beats: 4 }], 9);

  expect(bars.map(({ number, at }) => [number, at])).toEqual([
    [1, 0],
    [2, 2],
    [3, 4],
    [4, 6],
    [5, 8],
  ]);
});
