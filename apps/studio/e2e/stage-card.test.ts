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

test('full screen grows the stage in calmly, as a sheet with rounded corners', async ({ page }) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Full screen' }).click();

  await expect(page.locator('#rbs-stage')).toHaveCSS('animation-name', 'rbs-appear');
  await expect(stageFrame(page)).toHaveCSS('border-radius', '12px');
});

test('with reduced motion the stage goes full screen and folds at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const card = page.locator('#rbs-stage');

  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(card).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: 'Leave full screen' }).click();
  await page.getByRole('button', { name: 'Hide the stage' }).click();

  await expect(card).toHaveCSS('animation-name', 'none');
});

test('the folded card is its header bar: the name and a show button, no drawing', async ({
  page,
}) => {
  await openApp(page);
  const card = page.locator('#rbs-stage');

  await page.getByRole('button', { name: 'Hide the stage' }).click();

  await expect(card.getByRole('heading', { name: 'Stage' })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Show the stage' })).toBeFocused();
  await expect(stageFrame(page)).toBeHidden();
});

test('the resize grip shows diagonal lines, drawn mirrored right to left', async ({ page }) => {
  await openApp(page);
  const gripLook = () =>
    page
      .locator('.rbs-stage-resize')
      .evaluate((grip) => [
        getComputedStyle(grip, '::after').backgroundImage.startsWith('linear-gradient'),
        getComputedStyle(grip, '::after').scale,
      ]);
  expect(await gripLook()).toEqual([true, 'none']);

  await page.evaluate(() => {
    document.documentElement.dir = 'rtl';
  });

  expect(await gripLook()).toEqual([true, '-1 1']);
});
