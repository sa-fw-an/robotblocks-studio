import { formatTrace } from '@rbs/engine';
import { addFractions, makeFraction, readFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { musicMessages, runMusicProject } from './music-base';
import type { Bookings } from './music-base';
import { readTestFile } from './test-base';

const SECONDS_PER_WHOLE_NOTE = 240 / 90; // at the default 90 quarter notes per minute
const C4_HZ = 440 * 2 ** (-9 / 12);

// One line per booking, its time and hertz rounded to a millionth, so the golden file reads easily.
function formatBookings(bookings: Bookings): string {
  return bookings.notes
    .map((booking) => `${booking.at.toFixed(6)} ${booking.hz.toFixed(6)}`)
    .join('\n');
}

function hertzOfNote(bookings: Bookings, start: number): number[] {
  return bookings.notes
    .filter((booking) => Math.abs(booking.at - start) < 1e-9)
    .map((booking) => booking.hz);
}

async function runTuningSong() {
  const result = await runMusicProject('music-tuning.json');
  const notes = musicMessages(result.messages)
    .filter((message) => message.name === 'music.notePlayed')
    .map((message) => message.data as { start: number; noteValue: string; pitches: string[] });
  return { ...result, notes };
}

test('golden song: scales, intervals, transpositions and temperaments match their trace', async () => {
  const result = await runTuningSong();

  expect(result.errors).toEqual([]);
  expect(formatTrace(musicMessages(result.messages))).toBe(
    readTestFile('music-tuning.trace').trimEnd(),
  );
});

test('golden song: every booked hertz of the tuning song matches its golden file', async () => {
  const { bookings } = await runTuningSong();

  expect(formatBookings(bookings)).toBe(readTestFile('music-tuning.hertz').trimEnd());
});

test('Every music block in 11 has a golden timing test: each note of the tuning song starts at its exact place from fractions', async () => {
  const { notes } = await runTuningSong();
  let place: Fraction = makeFraction(0, 1);
  const expectedStarts = notes.map((note) => {
    const start = (place.top * SECONDS_PER_WHOLE_NOTE) / place.bottom;
    place = addFractions(place, readFraction(note.noteValue) ?? makeFraction(0, 1));
    return start;
  });

  expect(notes.map((note) => note.start)).toEqual(
    expectedStarts.map((start) => expect.closeTo(start, 9) as number),
  );
});

test('the tuning song plays just, custom, meantone and Pythagorean thirds at their own ratios; just and Pythagorean count from A, as v3 does', async () => {
  const { bookings, notes } = await runTuningSong();
  const startOf = (pitches: string[], fromEnd: number) =>
    notes.filter((note) => note.pitches.join() === pitches.join()).at(-fromEnd)?.start ?? -1;

  // In v3's just intonation and Pythagorean tuning, both counted from A4 = 440, E4 is 330 Hz.
  expect(hertzOfNote(bookings, notes[1]?.start ?? -1)).toEqual([expect.closeTo(330, 9)]);
  expect(hertzOfNote(bookings, startOf(['mi 4'], 3))).toEqual([expect.closeTo((C4_HZ * 5) / 4, 9)]);
  expect(hertzOfNote(bookings, startOf(['mi 4'], 2))).toEqual([expect.closeTo((C4_HZ * 5) / 4, 9)]);
  expect(hertzOfNote(bookings, startOf(['mi 4'], 1))).toEqual([expect.closeTo(330, 9)]);
  expect(hertzOfNote(bookings, startOf(['la 4'], 1))).toEqual([440]);
});
