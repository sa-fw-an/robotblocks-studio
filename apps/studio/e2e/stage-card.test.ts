import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseTheme } from './settings-page';

const WHITE_PIXEL = [255, 255, 255, 255];

function stageFrame(page: Page) {
  return page.locator('.rbs-stage-frame');
}

// The backdrop canvas's top-left pixel, as painted, before any screen filter.
function cornerPixel(page: Page): Promise<number[]> {
  return stageFrame(page)
    .locator('canvas')
    .first()
    .evaluate((canvas: HTMLCanvasElement) => [
      ...(canvas.getContext('2d')?.getImageData(0, 0, 1, 1).data ?? []),
    ]);
}

test("in Dark a stage that follows the app's look shows a dark backdrop, dimmed", async ({
  page,
}) => {
  await openApp(page);

  await chooseTheme(page, 'Dark');

  await expect(stageFrame(page)).toHaveCSS('filter', 'brightness(0.88)');
  await expect.poll(async () => (await cornerPixel(page))[0] ?? 255).toBeLessThan(60);
});

test('High contrast shows the stage exactly as drawn', async ({ page }) => {
  await openApp(page);

  await chooseTheme(page, 'High contrast');

  await expect(stageFrame(page)).toHaveCSS('filter', 'brightness(1)');
  expect(await cornerPixel(page)).toEqual(WHITE_PIXEL);
});

test('full screen grows the stage in calmly, as a sheet with rounded corners', async ({ page }) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Maximize the stage' }).click();

  await expect(page.locator('#rbs-stage')).toHaveCSS('animation-name', 'rbs-appear');
  await expect(stageFrame(page)).toHaveCSS('border-radius', '12px');
});

test('full screen has one labelled way back and one Play: the run buttons float over it', async ({
  page,
}) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Maximize the stage' }).click();

  await expect(page.getByRole('button', { name: 'Back to window' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toHaveCount(1);
});

test('with reduced motion the stage goes full screen and minimizes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openApp(page);
  const card = page.locator('#rbs-stage');

  await page.getByRole('button', { name: 'Maximize the stage' }).click();
  await expect(card).toHaveCSS('animation-name', 'none');
  await page.getByRole('button', { name: 'Back to window' }).click();
  await page.getByRole('button', { name: 'Minimize the stage' }).click();

  await expect(card).toHaveCSS('transition-duration', '0s');
  await expect(card).toBeHidden();
});

test('a stage dragged toward a corner snaps into it when let go', async ({ page }) => {
  await openApp(page);
  const card = page.locator('#rbs-stage');
  const title = await card.getByRole('heading', { name: 'Stage' }).boundingBox();
  const workspace = await page.getByRole('main', { name: 'Workspace' }).boundingBox();
  if (title === null || workspace === null) throw new Error('The stage or workspace is not shown');

  await page.mouse.move(title.x + 10, title.y + 10);
  await page.mouse.down();
  await page.mouse.move(workspace.x + 100, workspace.y + workspace.height - 150, { steps: 8 });
  await page.mouse.up();

  await expect(card).toHaveAttribute('data-corner', 'bottom-left');
  await expect
    .poll(async () => {
      const box = await card.boundingBox();
      return Math.round((box?.x ?? 0) - workspace.x);
    })
    .toBe(16);
});

test('the resize grip faces the workspace: on the left of a window in a right corner', async ({
  page,
}) => {
  await openApp(page);
  const card = page.locator('#rbs-stage');
  const cardBox = await card.boundingBox();
  const gripBox = await card.locator('.rbs-card-resize').boundingBox();

  // The grip sits just inside the card's 1 px border, at its left edge.
  const gapFromLeftEdge = (gripBox?.x ?? -1) - (cardBox?.x ?? 0);
  expect(gapFromLeftEdge).toBeGreaterThanOrEqual(0);
  expect(gapFromLeftEdge).toBeLessThanOrEqual(1);
  await expect(card.locator('.rbs-card-resize')).toHaveCSS('cursor', 'nesw-resize');
});

test("a narrow stage card keeps every header button inside the card's edge", async ({ page }) => {
  await openApp(page);
  const card = page.locator('.rbs-stage-card');
  const NARROWEST = '200px';
  await card.evaluate((element, width) => {
    element.style.width = width;
    element.style.minWidth = width;
  }, NARROWEST);

  const spill = await card.locator('.rbs-card-header').evaluate((header) => {
    const edge = header.getBoundingClientRect().right;
    const buttons = [...header.querySelectorAll('button')];
    return Math.max(...buttons.map((button) => button.getBoundingClientRect().right)) - edge;
  });

  expect(spill).toBeLessThanOrEqual(0);
});

function isBrowserFull(page: Page): Promise<boolean> {
  return page.evaluate(() => document.fullscreenElement !== null);
}

test('a maximized stage takes the browser to full screen, and leaving either one leaves both', async ({
  page,
}) => {
  await openApp(page);
  const card = page.locator('#rbs-stage');

  await page.getByRole('button', { name: 'Maximize the stage' }).click();
  await expect.poll(() => isBrowserFull(page)).toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect(card).toHaveAttribute('data-mode', 'card');

  await page.keyboard.press('Shift+Space');
  await expect.poll(() => isBrowserFull(page)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(card).toHaveAttribute('data-mode', 'card');
  await expect.poll(() => isBrowserFull(page)).toBe(false);
});
