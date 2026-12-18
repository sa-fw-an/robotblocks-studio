import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { leftTurtleShare, openZeldaInStudio, spriteCanvas } from './turtle-sprites';

// Long enough for many notes, each swelling its turtle for a quarter of a second.
const SAMPLE_COUNT = 60;
const SAMPLE_GAP_MS = 50;
// A turtle 1.2 times its size has 1.44 times the pixels; a ♪ adds more. Less than this is noise.
const MOST_TO_LEAST_PIXELS = 1.15;

/** How many pixels of the sprite canvas something is painted on. */
function countSpritePixels(page: Page): Promise<number> {
  return spriteCanvas(page).evaluate((canvas: HTMLCanvasElement) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
    let painted = 0;
    for (let index = 3; index < (pixels?.length ?? 0); index += 4) {
      if ((pixels?.[index] ?? 0) > 0) painted += 1;
    }
    return painted;
  });
}

test('playing Zelda makes its turtles pulse as they play, and a click after Stop shows a turtle stack', async ({
  page,
}) => {
  await openZeldaInStudio(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(() => countSpritePixels(page)).toBeGreaterThan(0);

  const counts: number[] = [];
  for (let sample = 0; sample < SAMPLE_COUNT; sample++) {
    counts.push(await countSpritePixels(page));
    await page.waitForTimeout(SAMPLE_GAP_MS);
  }
  expect(Math.max(...counts), counts.join(',')).toBeGreaterThan(
    Math.min(...counts) * MOST_TO_LEAST_PIXELS,
  );

  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const middle = await leftTurtleShare(page);
  const box = await spriteCanvas(page).boundingBox();
  if (box === null) throw new Error('The stage is not on the page');
  await page.mouse.click(box.x + middle.x * box.width, box.y + middle.y * box.height);

  await expect(page.locator('.rbs-outline path[style*="drop-shadow"]').first()).toBeVisible();
});
