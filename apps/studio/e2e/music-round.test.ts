import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import {
  countDrawnPixels,
  openTestProject,
  readRecording,
  recordSoundAndDrawing,
  waitForRunToEnd,
} from './stage-page';
import type { Recording } from './stage-page';

// Three voices of 14 notes, at 240 beats a minute: about 8 seconds.
const NOTES_IN_ROUND = 3 * 14;
const OSCILLATORS_PER_NOTE = 2;
const ROUND_TIMEOUT_MS = 20_000;
// A line shows on the first screen frame at or after its time, so a little after the note starts.
const EARLIEST_PAINT_SECONDS = -0.005;
const LATEST_PAINT_SECONDS = 0.1;
const BUSY_MS = 40;
const BUSY_EVERY_MS = 50;
// Two note starts this close count as the same time.
const SAME_TIME_SECONDS = 0.001;
// The whole run may slide later when the page falls behind: about one busy stretch plus a tick.
const MOST_SLIDE_SECONDS = 0.2;

function hasPaintNear(recording: Recording, noteStart: number): boolean {
  return recording.paints.some((paint) => {
    const gap = paint - noteStart;
    return gap >= EARLIEST_PAINT_SECONDS && gap <= LATEST_PAINT_SECONDS;
  });
}

// Whether the service worker keeps every plugin file this page loaded (10 §5.2).
function isEveryPluginFileKept(page: Page): Promise<boolean> {
  return page.evaluate(async () => {
    const loaded = performance
      .getEntriesByType('resource')
      .map((entry) => entry.name)
      .filter((address) => address.includes('/assets/plugins/'));
    const kept = await Promise.all(
      loaded.map((address) => caches.match(address, { ignoreVary: true })),
    );
    return loaded.length > 0 && kept.every((response) => response !== undefined);
  });
}

// The round plays the electronic synth, v3's AM synth: each note starts two oscillators at the
// same time, its tone and the wave that shapes it. Sorted, each pair sits side by side.
function oneStartPerNote(oscillatorStarts: number[]): number[] {
  const sorted = oscillatorStarts.toSorted((first, second) => first - second);
  return sorted.filter((_start, index) => index % OSCILLATORS_PER_NOTE === 0);
}

async function playRound(page: Page): Promise<Recording> {
  await openTestProject(page, 'frere-jacques-round.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await waitForRunToEnd(page, ROUND_TIMEOUT_MS);
  const recording = await readRecording(page);
  return { ...recording, noteStarts: oneStartPerNote(recording.noteStarts) };
}

test('the 12 §7 demo, a turtle round: Drawing and notes line up (visual and sound bookings share the same times).', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await recordSoundAndDrawing(page);
  await openApp(page);

  const recording = await playRound(page);

  expect(recording.noteStarts).toHaveLength(NOTES_IN_ROUND);
  expect(recording.noteStarts.filter((start) => !hasPaintNear(recording, start))).toEqual([]);
  expect(await countDrawnPixels(page)).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

// Keeps the page busy 40 ms out of every 50, like a heavy page would.
function keepPageBusy(page: Page): Promise<void> {
  return page.evaluate(
    ({ busyMs, everyMs }) => {
      setInterval(() => {
        const until = performance.now() + busyMs;
        while (performance.now() < until);
      }, everyMs);
    },
    { busyMs: BUSY_MS, everyMs: BUSY_EVERY_MS },
  );
}

// Each note's start from the golden trace, in seconds after the first note.
function expectedNoteStarts(): number[] {
  const trace = readFileSync(
    new URL('../tests/frere-jacques-round.trace', import.meta.url),
    'utf8',
  );
  const starts = trace
    .split('\n')
    .filter((line) => line.includes('music.notePlayed') && !line.includes('"pitches":[]'))
    .map((line) => Number(/"start":([\d.]+)/.exec(line)?.[1]));
  return afterFirst(starts);
}

function afterFirst(times: number[]): number[] {
  const sorted = times.toSorted((first, second) => first - second);
  const first = sorted[0] ?? 0;
  return sorted.map((time) => time - first);
}

// How much later each note lands than the trace says, in time order.
function lateness(recording: Recording): number[] {
  const expected = expectedNoteStarts();
  return afterFirst(recording.noteStarts).map((start, index) => start - (expected[index] ?? 0));
}

test('the demo round with the page kept busy: no note is late on its own, the run only slides later together', async ({
  page,
}) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await keepPageBusy(page);

  const recording = await playRound(page);

  // A late note would land later than the next one's shift: a slide moves every later note the same (07 §4.3).
  const lateBy = lateness(recording);
  expect(lateBy).toHaveLength(NOTES_IN_ROUND);
  lateBy.slice(1).forEach((later, index) => {
    expect(later).toBeGreaterThanOrEqual((lateBy[index] ?? 0) - SAME_TIME_SECONDS);
  });
  expect(Math.max(...lateBy)).toBeLessThan(MOST_SLIDE_SECONDS);
});

test('offline after the first visit: reload and play the round again', async ({
  page,
  context,
}) => {
  await recordSoundAndDrawing(page);
  await openApp(page);
  await expect.poll(() => isEveryPluginFileKept(page)).toBe(true);

  await context.setOffline(true);
  await page.reload();
  const recording = await playRound(page);

  expect(recording.noteStarts).toHaveLength(NOTES_IN_ROUND);
  expect(await countDrawnPixels(page)).toBeGreaterThan(0);
});
