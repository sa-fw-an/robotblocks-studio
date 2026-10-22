import { defineBlock, definePlugin } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { runMusicProject } from './music-base';
import type { Bookings } from './music-base';
import { makeTestPlugin } from './test-base';

const TEN_MINUTES = 600;

function lastEnd(bookings: Bookings, thread: number): number {
  const notes = bookings.notes.filter((booking) =>
    booking.channel.startsWith(`${String(thread)}/`),
  );
  const last = notes.at(-1);
  return last === undefined ? 0 : last.at + last.length;
}

// A stand-in for a turtle: each mark books its drawing at the thread's run time, as turtle moves do (07 §5).
function makeMarker(marks: number[]) {
  return makeTestPlugin(
    'marker',
    [],
    definePlugin({
      blocks: [
        defineBlock({
          name: 'mark',
          palette: 'test',
          shape: 'command',
          run: (ctx) => {
            marks.push(ctx.now());
          },
        }),
      ],
    }),
  );
}

test('A 10-minute song ends exactly on time.', async () => {
  const result = await runMusicProject('music-ten-minutes.json');

  expect(result.endReason).toBe('finished');
  expect(lastEnd(result.bookings, 1)).toBe(TEN_MINUTES);
  expect(result.messages.at(-1)).toMatchObject({ name: 'run.finished', runTime: TEN_MINUTES });
});

test('A 10-minute headless run of triplets, quintuplets and dotted notes ends exactly on the expected beat', async () => {
  const { bookings } = await runMusicProject('music-ten-minutes.json');
  const tupletNotes = bookings.notes.filter((booking) => booking.channel.startsWith('1/'));

  // Each loop is 11 notes and lasts exactly one whole note: 8/3 s at 90 beats per minute.
  expect(tupletNotes).toHaveLength(225 * 11);
  expect(
    tupletNotes.filter((_booking, index) => index % 11 === 0).map((booking) => booking.at),
  ).toEqual(Array.from({ length: 225 }, (_item, loop) => (loop * 8) / 3));
});

test('Two threads at the same tempo stay within 1 ms of each other after 10 minutes', async () => {
  const { bookings } = await runMusicProject('music-ten-minutes.json');

  expect(Math.abs(lastEnd(bookings, 1) - lastEnd(bookings, 2))).toBeLessThan(0.001);
});

test('Drawing and notes line up (visual and sound bookings share the same times).', async () => {
  const marks: number[] = [];
  const { bookings } = await runMusicProject('music-and-drawing.json', [makeMarker(marks)]);
  const noteStarts = bookings.notes.map((booking) => booking.at);
  const noteEnds = bookings.notes.map((booking) => booking.at + booking.length);

  expect(marks.slice(0, -1)).toEqual(noteStarts);
  expect(marks.slice(1)).toEqual(noteEnds);
});
