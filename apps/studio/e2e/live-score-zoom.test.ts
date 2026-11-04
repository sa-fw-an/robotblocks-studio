import { expect, test } from '@playwright/test';
import { middleOf } from './app-page';
import { playIntoLiveScore } from './live-score-page';

test('Zoom in draws the clef bigger, and the percentage button puts it back', async ({ page }) => {
  const tool = await playIntoLiveScore(page);
  const clef = tool.locator('[data-clef="treble"]');
  const before = (await clef.boundingBox())?.height ?? 0;

  await tool.getByRole('button', { name: 'Zoom in' }).click();
  const reset = tool.getByRole('button', { name: /back to normal size/ });
  await expect(reset).toHaveText('125%');
  const zoomed = (await clef.boundingBox())?.height ?? 0;
  await reset.click();
  await expect(reset).toHaveText('100%');

  expect(zoomed / before).toBeCloseTo(1.25, 1);
});

test('Ctrl with the wheel zooms round the pointer, keeping the note under it in place', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  // Bigger than its window first, so the score has room to scroll while it zooms.
  for (const percent of ['125%', '156%', '195%']) {
    await tool.getByRole('button', { name: 'Zoom in' }).click();
    await expect(tool.getByRole('button', { name: /back to normal size/ })).toHaveText(percent);
  }
  const head = tool.locator('[data-staff="pitch"] ellipse.live-score-head').first();
  const before = await middleOf(head);

  await page.mouse.move(before.x, before.y);
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, -200);
  await page.keyboard.up('Control');

  await expect(tool.getByRole('button', { name: /back to normal size/ })).not.toHaveText('195%');
  const box = await head.boundingBox();
  if (box === null) throw new Error('The note is gone');
  expect(Math.abs(box.x + box.width / 2 - before.x)).toBeLessThan(4);
  expect(Math.abs(box.y + box.height / 2 - before.y)).toBeLessThan(4);
});
