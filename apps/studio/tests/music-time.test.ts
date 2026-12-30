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

// A stand-in for a turtle: each mark books its drawing at the thread's run time, as turtle moves do.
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

test('a 10-minute song of triplets, quintuplets and dotted notes keeps every loop, its end and both threads on time', async () => {
  const { endReason, bookings, messages } = await runMusicProject('music-ten-minutes.json');
  const tupletNotes = bookings.notes.filter((booking) => booking.channel.startsWith('1/'));

  // Each loop is 11 notes and lasts exactly one whole note: 8/3 s at 90 beats per minute.
  expect(tupletNotes).toHaveLength(225 * 11);
  expect(
    tupletNotes.filter((_booking, index) => index % 11 === 0).map((booking) => booking.at),
  ).toEqual(Array.from({ length: 225 }, (_item, loop) => (loop * 8) / 3));
  expect(endReason).toBe('finished');
  expect(lastEnd(bookings, 1)).toBe(TEN_MINUTES);
  expect(Math.abs(lastEnd(bookings, 1) - lastEnd(bookings, 2))).toBeLessThan(0.001);
  expect(messages.at(-1)).toMatchObject({ name: 'run.finished', runTime: TEN_MINUTES });
});

test('a drawing block between notes runs exactly as one note ends and the next starts', async () => {
  const marks: number[] = [];
  const { bookings } = await runMusicProject('music-and-drawing.json', [makeMarker(marks)]);
  const noteStarts = bookings.notes.map((booking) => booking.at);
  const noteEnds = bookings.notes.map((booking) => booking.at + booking.length);

  expect(marks.slice(0, -1)).toEqual(noteStarts);
  expect(marks.slice(1)).toEqual(noteEnds);
});
