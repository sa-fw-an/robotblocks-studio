import { createTestClock, runHeadless } from '@rbs/engine';
import { expect, test } from 'vitest';
import type { NoteBooking } from '../../../plugins/sound/services';
import { catalog } from '../src/catalog';
import { beepPlugin } from '../src/sound-check/beep-plugin';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../src/start-base';
import { makeTestPlugin, openProject, readTestFile } from './test-base';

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
  const logic = catalog.filter((entry) => entry.info.name === 'logic');
  const clock = createTestClock();
  const base = await startBase({
    catalog: [...logic, makeRecordingSound(bookings), beepPlugin],
    chosen: ['logic', 'beep'],
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    clock,
    timer: clock,
    announce: () => undefined,
    notify: () => undefined,
    assets: NO_ASSETS,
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
