import { expect, test } from '@playwright/test';
import { middleOf } from './pointer-page';
import { playIntoLiveScore, zoomInThrough } from './live-score-page';

test('Ctrl with the wheel zooms round the pointer, keeping the note under it in place', async ({
  page,
}) => {
  const tool = await playIntoLiveScore(page);
  // Bigger than its window first, so the score has room to scroll while it zooms.
  await zoomInThrough(tool, ['125%', '156%', '195%']);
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
