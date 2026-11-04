import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { playIntoLiveScore } from './live-score-page';

async function heightOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('Not drawn');
  return box.height;
}

test("a one-staff score's frame is about one staff row tall, not the window's height", async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page, 'live-score-one-staff.json', '[data-clef="treble"]');
  const frame = tool.locator('.live-score-scroll');
  const row = tool.locator('.live-score-row').first();

  const frameHeight = await heightOf(frame);
  const rowHeight = await heightOf(row);

  // The row, then about one staff of room below it (40 pixels at the default size), and the frame's border.
  expect(frameHeight).toBeGreaterThan(rowHeight);
  expect(frameHeight).toBeLessThan(rowHeight + 60);
});

test("a grand staff's frame wraps its two staves and the room below them, no more", async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);

  const frameHeight = await heightOf(tool.locator('.live-score-scroll'));
  const rows = await tool
    .locator('.live-score-row')
    .evaluateAll((found) =>
      found.reduce((total, row) => total + row.getBoundingClientRect().height, 0),
    );

  // Taller than the window's room it would scroll instead, so it is never more than this.
  expect(frameHeight).toBeLessThan(rows + 60);
});

test('at its opening size the window shows every toolbar control in one row, and one staff without scrolling', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page, 'live-score-one-staff.json', '[data-clef="treble"]');
  const tops = await tool
    .getByRole('toolbar')
    .getByRole('button')
    .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top));
  const body = tool.locator('.rbs-tool-body');

  // Three two-way switches, Follow, and −, the percentage and +.
  expect(tops).toHaveLength(10);
  expect(new Set(tops).size).toBe(1);
  expect(await body.evaluate((found) => found.scrollHeight - found.clientHeight)).toBe(0);
});

test('zoomed taller than the window, the frame keeps its whole first staff row and the window scrolls', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page, 'live-score-one-staff.json', '[data-clef="treble"]');
  for (const percent of ['125%', '156%', '195%', '244%', '300%']) {
    await tool.getByRole('button', { name: 'Zoom in' }).click();
    await expect(tool.getByRole('button', { name: /back to normal size/ })).toHaveText(percent);
  }
  const frame = tool.locator('.live-score-scroll');
  const row = tool.locator('.live-score-row').first();

  await expect.poll(async () => (await heightOf(frame)) - (await heightOf(row))).toBeGreaterThan(0);
  const body = tool.locator('.rbs-tool-body');
  expect(await body.evaluate((found) => found.scrollHeight > found.clientHeight)).toBe(true);
});
