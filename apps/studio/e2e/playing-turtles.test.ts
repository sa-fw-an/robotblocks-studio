import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, openExample, pickPreset } from './app-page';

// Long enough for many notes, each swelling its turtle for a quarter of a second.
const SAMPLE_COUNT = 60;
const SAMPLE_GAP_MS = 50;
// A turtle 1.2 times its size has 1.44 times the pixels; a ♪ adds more. Less than this is noise.
const MOST_TO_LEAST_PIXELS = 1.15;
// A turtle is 40 stage units on a stage 1200 wide; its middle is within this share of the width of its left edge.
const TURTLE_WIDTH_SHARE = 40 / 1200;

function spriteCanvas(page: Page) {
  return page.getByRole('img', { name: 'The stage picture' }).locator('canvas').last();
}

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

/** The middle of the leftmost turtle, as a share of the sprite canvas's width and height. */
function leftTurtleMiddle(page: Page, widthShare: number): Promise<{ x: number; y: number }> {
  return spriteCanvas(page).evaluate((canvas: HTMLCanvasElement, share: number) => {
    const pixels = canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
    const painted: { x: number; y: number }[] = [];
    for (let index = 3; index < (pixels?.length ?? 0); index += 4) {
      if ((pixels?.[index] ?? 0) === 0) continue;
      const spot = (index - 3) / 4;
      painted.push({ x: spot % canvas.width, y: Math.floor(spot / canvas.width) });
    }
    const left = Math.min(...painted.map((spot) => spot.x));
    const turtle = painted.filter((spot) => spot.x <= left + share * canvas.width);
    const sum = turtle.reduce((total, spot) => ({ x: total.x + spot.x, y: total.y + spot.y }), {
      x: 0,
      y: 0,
    });
    return { x: sum.x / turtle.length / canvas.width, y: sum.y / turtle.length / canvas.height };
  }, widthShare);
}

test('playing Zelda makes its turtles pulse as they play, and a click after Stop shows a turtle stack', async ({
  page,
}) => {
  await openApp(page);
  // Studio has every plugin on, so Zelda's costume blocks (media) run too.
  await pickPreset(page, 'Studio');
  await openExample(page, 'Zelda');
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
  const middle = await leftTurtleMiddle(page, TURTLE_WIDTH_SHARE);
  const box = await spriteCanvas(page).boundingBox();
  if (box === null) throw new Error('The stage is not on the page');
  await page.mouse.click(box.x + middle.x * box.width, box.y + middle.y * box.height);

  await expect(page.locator('.rbs-outline path[style*="drop-shadow"]').first()).toBeVisible();
});
