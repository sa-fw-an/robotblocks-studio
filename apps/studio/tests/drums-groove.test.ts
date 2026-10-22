import { formatTrace } from '@rbs/engine';
import { expect, test } from 'vitest';
import { catalog } from '../src/catalog';
import { musicMessages, runMusicProject } from './music-base';
import { readTestFile } from './test-base';

const SECONDS_PER_WHOLE_NOTE_AT_ONE_BPM = 240; // 4 quarter notes × 60 seconds
const DEFAULT_TEMPO = 90;

// The run time of a place in the music, in whole notes, worked out fresh from the fraction (07 §6.3).
function secondsAt(top: number, bottom: number): number {
  return (top * SECONDS_PER_WHOLE_NOTE_AT_ONE_BPM) / (bottom * DEFAULT_TEMPO);
}

const QUARTER = secondsAt(1, 4);
const EIGHTH = secondsAt(1, 8);

const drums = catalog.filter((entry) => entry.info.name === 'drums');

function runGroove() {
  return runMusicProject('drums-groove.json', drums);
}

test('golden song: a drum groove with noise, an effect, set-drum and a melody matches its trace', async () => {
  const result = await runGroove();

  expect(result.errors).toEqual([]);
  expect(formatTrace(musicMessages(result.messages))).toBe(
    readTestFile('drums-groove.trace').trimEnd(),
  );
});

test('every drum, effect and noise is booked at its exact time (from fractions)', async () => {
  const { bookings } = await runGroove();

  expect(bookings.hits.map((hit) => [hit.instrument, hit.at])).toEqual([
    ['drums.kick', secondsAt(0, 1)],
    ['drums.hi-hat', secondsAt(0, 1)],
    ['drums.hi-hat', secondsAt(1, 4)],
    ['drums.pink-noise', secondsAt(3, 8)],
    ['drums.clap', secondsAt(1, 2)],
    ['drums.snare', secondsAt(3, 4)],
    ['drums.kick', secondsAt(1, 1)],
    ['drums.hi-hat', secondsAt(1, 1)],
    ['drums.hi-hat', secondsAt(5, 4)],
    ['drums.pink-noise', secondsAt(11, 8)],
    ['drums.clap', secondsAt(3, 2)],
    ['drums.snare', secondsAt(7, 4)],
    ['drums.floor-tom', secondsAt(2, 1)],
  ]);
});

test('each hit sounds for the length of its note, and the noise lasts its whole 1/8 note', async () => {
  const { bookings } = await runGroove();
  const lengths = [QUARTER, QUARTER, EIGHTH, EIGHTH, QUARTER, QUARTER];

  [...lengths, ...lengths, QUARTER].forEach((length, index) => {
    expect(bookings.hits[index]?.length).toBeCloseTo(length, 9);
  });
});

test('set-drum-volume plays the hi-hat at its own volume and leaves the other drums alone', async () => {
  const { bookings } = await runGroove();
  const volumeOf = (instrument: string) =>
    new Set(bookings.hits.filter((hit) => hit.instrument === instrument).map((hit) => hit.volume));

  expect(volumeOf('drums.hi-hat')).toEqual(new Set([30]));
  expect(volumeOf('drums.kick')).toEqual(new Set([50]));
});

test('the melody in another thread lands exactly on the kick drum of each bar', async () => {
  const { bookings } = await runGroove();
  const kicks = bookings.hits.filter((hit) => hit.instrument === 'drums.kick');
  const melodyStarts = bookings.notes.map((note) => note.at);

  for (const kick of kicks) expect(melodyStarts).toContain(kick.at);
  expect(bookings.notes.every((note) => note.channel.startsWith('2/'))).toBe(true);
});
