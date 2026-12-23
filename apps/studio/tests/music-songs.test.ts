import { formatTrace } from '@rbs/engine';
import { expect, test } from 'vitest';
import { musicMessages, runMusicProject } from './music-base';
import { exactStarts } from './music-rhythm-timing';
import { readTestFile } from './test-base';

async function expectTrace(name: string) {
  const result = await runMusicProject(`${name}.json`);
  expect(result.errors).toEqual([]);
  expect(formatTrace(musicMessages(result.messages))).toBe(readTestFile(`${name}.trace`).trimEnd());
  return result;
}

test('golden song: triplets, a dotted note and a tie match their trace', async () => {
  await expectTrace('music-triplets');
});

test('golden song: tempo changes in one thread and in the master tempo match their trace', async () => {
  await expectTrace('music-tempo-changes');
});

test('golden song: a two-voice round from one action matches its trace', async () => {
  await expectTrace('music-round');
});

test('Booked note times equal the exact expected times (from fractions) for a set of golden songs: triplets', async () => {
  const { bookings } = await runMusicProject('music-triplets.json');

  expect(bookings.notes.map((booking) => booking.at)).toEqual(
    exactStarts(['1/4', '1/12', '1/12', '1/12', '3/8', '1/8', '1/2']),
  );
});

test('Booked note times equal the exact expected times (from fractions) for a set of golden songs: tempo changes', async () => {
  const { bookings } = await runMusicProject('music-tempo-changes.json');
  const byThread = (thread: string) =>
    bookings.notes
      .filter((booking) => booking.channel.startsWith(`${thread}/`))
      .map((booking) => booking.at);

  expect(byThread('1')).toEqual([
    ...exactStarts(['1/4', '1/4'], 0, 120),
    ...exactStarts(['1/4', '1/2'], 1, 60),
  ]);
  expect(byThread('2')).toEqual([
    ...exactStarts(['1/4', '1/4'], 0, 180),
    ...exactStarts(['1/2'], 2 / 3, 90),
  ]);
});

test('Booked note times equal the exact expected times (from fractions) for a set of golden songs: a round', async () => {
  const { bookings } = await runMusicProject('music-round.json');
  const melody = ['1/4', '1/4', '1/4', '1/4', '1/4', '1/4', '1/4', '1/4'];
  const ending = ['1/4', '1/4', '1/2', '1/4', '1/4', '1/2'];
  const voice2 = bookings.notes.filter((booking) => booking.channel.startsWith('2/'));

  // Voice 2 rests for two whole notes first, in the same tempo stretch.
  const starts = exactStarts(['2', ...melody, ...ending]);

  expect(voice2.map((booking) => booking.at)).toEqual(starts.slice(1));
});
