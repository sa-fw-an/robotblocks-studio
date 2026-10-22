import { expect, test } from 'vitest';
import { runMusicProject } from './music-base';
import type { Bookings } from './music-base';

const FIVE_MINUTES = 300;
const LOOPS = 225;
const C4_HZ = 440 * 2 ** (-9 / 12);

function notesOfThread(bookings: Bookings, thread: number) {
  return bookings.notes.filter((booking) => booking.channel.startsWith(`${String(thread)}/`));
}

function lastEnd(bookings: Bookings, thread: number): number {
  const last = notesOfThread(bookings, thread).at(-1);
  return last === undefined ? 0 : last.at + last.length;
}

test('Demo: a song with triplets and a custom temperament plays in time for 5 minutes with no drift', async () => {
  const result = await runMusicProject('music-five-minutes-custom.json');
  const triplets = notesOfThread(result.bookings, 1);

  expect(result.errors).toEqual([]);
  expect(triplets).toHaveLength(LOOPS * 4);
  expect(triplets.filter((_note, index) => index % 4 === 0).map((note) => note.at)).toEqual(
    // Each loop is three 1/12 triplets and a 1/4 note: half a whole note, 4/3 s at 90 beats per minute.
    Array.from({ length: LOOPS }, (_loop, loop) => (loop * 4) / 3),
  );
  expect(lastEnd(result.bookings, 1)).toBe(FIVE_MINUTES);
});

test('Demo: after 5 minutes the custom-temperament triplets end with the equal-temperament quarter notes', async () => {
  const { bookings } = await runMusicProject('music-five-minutes-custom.json');

  expect(Math.abs(lastEnd(bookings, 1) - lastEnd(bookings, 2))).toBeLessThan(0.001);
});

test('Demo: every mi of the 5-minute song plays at the custom ratio 5/4 above C4', async () => {
  const { bookings } = await runMusicProject('music-five-minutes-custom.json');
  const mis = notesOfThread(bookings, 1).filter((_note, index) => index % 4 === 3);

  expect(new Set(mis.map((note) => note.hz))).toEqual(new Set([(C4_HZ * 5) / 4]));
});
