import { runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import type { NoteBooking } from '../../../plugins/sound/services';
import { beepPlugin } from '../src/sound-check/beep-plugin';
import { makeTestPlugin, openProject, readTestFile, startTestBase } from './test-base';

// A stand-in for the sound plugin that writes down what was booked, so tests make no sound.
function makeRecordingSound(bookings: NoteBooking[]) {
  return makeTestPlugin('sound', [], {
    start(api) {
      api.services.provide('sound', {
        play: (booking: NoteBooking) => bookings.push(booking),
        playNow: () => undefined,
        hitNow: () => undefined,
        silence: () => undefined,
      });
    },
  });
}

test('the sound check books a steady beat from two threads at exact run times', async () => {
  const bookings: NoteBooking[] = [];
  const base = await startTestBase(['logic', 'beep'], [makeRecordingSound(bookings), beepPlugin]);
  openProject(base, readTestFile('../src/sound-check/steady-beat.json'));

  await runHeadless(base.runParts, { seed: 1, maxTime: 1 });

  expect(base.errors).toEqual([]);
  expect(bookings.map(({ at, hz }) => [at, hz])).toEqual([
    [0, 880],
    [0.25, 440],
    [0.5, 880],
    [0.75, 440],
    [1, 880],
  ]);
});
