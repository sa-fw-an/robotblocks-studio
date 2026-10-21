import { createTestClock, runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import type { SoundBooking } from '../../../plugins/sound/services';
import { catalog } from '../src/catalog';
import { beepPlugin } from '../src/sound-check/beep-plugin';
import { startBase } from '../src/start-base';
import { makeTestPlugin, openProject, readTestFile } from './test-base';

// A stand-in for the sound plugin that writes down what was booked, so tests make no sound.
function makeRecordingSound(bookings: SoundBooking[]) {
  return makeTestPlugin('sound', [], {
    start(api) {
      api.services.provide('sound', {
        play: (booking: SoundBooking) => bookings.push(booking),
        silence: () => undefined,
      });
    },
  });
}

test('the sound check books a steady beat from two threads at exact run times', async () => {
  const bookings: SoundBooking[] = [];
  const logic = catalog.filter((entry) => entry.info.name === 'logic');
  const clock = createTestClock();
  const base = await startBase({
    catalog: [...logic, makeRecordingSound(bookings), beepPlugin],
    chosen: ['logic', 'beep'],
    clock,
    timer: clock,
    reportError: (error) => {
      throw error;
    },
  });
  openProject(base, readTestFile('../src/sound-check/steady-beat.json'));

  await runHeadless(base.runParts, { seed: 1, maxTime: 1 });

  expect(bookings.map(({ at, hz }) => [at, hz])).toEqual([
    [0, 880],
    [0.25, 440],
    [0.5, 880],
    [0.75, 440],
    [1, 880],
  ]);
});
