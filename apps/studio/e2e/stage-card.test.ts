import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseTheme, openApp } from './app-page';

const WHITE_PIXEL = [255, 255, 255, 255];

function stageFrame(page: Page) {
  return page.locator('.rbs-stage-frame');
}

// The drawing canvas's top-left pixel, as the project painted it, before any screen filter.
function cornerPixel(page: Page): Promise<number[]> {
  return stageFrame(page)
    .locator('canvas')
    .first()
    .evaluate((canvas: HTMLCanvasElement) => [
      ...(canvas.getContext('2d')?.getImageData(0, 0, 1, 1).data ?? []),
    ]);
}

test('in Dark the stage shows dimmed, but its canvas keeps the project white', async ({ page }) => {
  await openApp(page);

  await chooseTheme(page, 'Dark');

  await expect(stageFrame(page)).toHaveCSS('filter', 'brightness(0.88)');
  expect(await cornerPixel(page)).toEqual(WHITE_PIXEL);
});

test('High contrast shows the stage exactly as drawn', async ({ page }) => {
  await openApp(page);

  await chooseTheme(page, 'High contrast');

  await expect(stageFrame(page)).toHaveCSS('filter', 'brightness(1)');
  expect(await cornerPixel(page)).toEqual(WHITE_PIXEL);
});
