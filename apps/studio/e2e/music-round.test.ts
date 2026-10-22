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
const ROUND_TIMEOUT_MS = 20_000;
// A line shows on the first screen frame at or after its time, so a little after the note starts.
const EARLIEST_PAINT_SECONDS = -0.005;
const LATEST_PAINT_SECONDS = 0.1;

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

async function playRound(page: Page): Promise<Recording> {
  await openTestProject(page, 'frere-jacques-round.json');
  await page.getByRole('button', { name: 'Play' }).click();
  await waitForRunToEnd(page, ROUND_TIMEOUT_MS);
  return readRecording(page);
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
