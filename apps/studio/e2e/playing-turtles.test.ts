import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { leftTurtleShare, openZeldaInStudio, spriteCanvas } from './turtle-sprites';

// Often enough to see a turtle swell, which it does for a quarter of a second at each note.
const LOOK_GAPS_MS = [50];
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
  const atRest = await countSpritePixels(page);
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  // The stage is empty for a moment while the turtles' costumes load.
  await expect.poll(() => countSpritePixels(page)).toBeGreaterThan(atRest);

  const counts: number[] = [];
  const swelling = async () => {
    counts.push(await countSpritePixels(page));
    return Math.max(...counts) / Math.min(...counts);
  };
  await expect.poll(swelling, { intervals: LOOK_GAPS_MS }).toBeGreaterThan(MOST_TO_LEAST_PIXELS);

  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  const middle = await leftTurtleShare(page);
  const box = await spriteCanvas(page).boundingBox();
  if (box === null) throw new Error('The stage is not on the page');
  await page.mouse.click(box.x + middle.x * box.width, box.y + middle.y * box.height);

  await expect(page.locator('.rbs-outline path[style*="drop-shadow"]').first()).toBeVisible();
});
