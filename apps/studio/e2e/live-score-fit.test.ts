import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { playIntoLiveScore, zoomInThrough } from './live-score-page';
import { boxOf } from './pointer-page';

async function heightOf(locator: Locator): Promise<number> {
  return (await boxOf(locator)).height;
}

test('a one-staff score shows its whole staff at the opening size, and keeps its first row zoomed in', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page, 'live-score-one-staff.json', '[data-clef="treble"]');
  const frame = tool.locator('.live-score-scroll');
  const row = tool.locator('.live-score-row').first();
  const body = tool.locator('.rbs-tool-body');

  // The row, then about one staff of room below it (40 pixels at the default size), and the frame's border.
  const roomBelowRow = (await heightOf(frame)) - (await heightOf(row));
  expect(roomBelowRow).toBeGreaterThan(0);
  expect(roomBelowRow).toBeLessThan(60);
  expect(await body.evaluate((found) => found.scrollHeight - found.clientHeight)).toBe(0);

  // Zoomed taller than the window, the window scrolls instead of cutting the row.
  await zoomInThrough(tool, ['125%', '156%', '195%', '244%', '300%']);
  await expect.poll(async () => (await heightOf(frame)) - (await heightOf(row))).toBeGreaterThan(0);
  expect(await body.evaluate((found) => found.scrollHeight > found.clientHeight)).toBe(true);
  // + zooms round the view's middle, so it leaves the toolbar in view.
  expect(await body.evaluate((found) => found.scrollTop)).toBe(0);
});
