import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { chooseLanguage } from './settings-page';
import { inWorkspace } from './workspace-page';
import { paletteBlocks, paletteTree } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';

const FULL = "We couldn't save. Your browser is out of space. Download your project now.";
const PHONE = { width: 390, height: 844 };

// From now on every write to the browser's storage fails as if the disk were full.
async function fillStorage(page: Page): Promise<void> {
  await page.evaluate(() => {
    IDBDatabase.prototype.transaction = () => {
      throw new DOMException('The disk is full', 'QuotaExceededError');
    };
  });
}

// Dragging a block out is an edit, so autosave tries to write about a second later. It lands beside the stage window,
// whichever side that is on, so it works in any language.
async function makeAnEdit(page: Page): Promise<void> {
  const firstPalette = paletteTree(page).getByRole('treeitem', { level: 2 }).first();
  if ((await firstPalette.getAttribute('aria-expanded')) !== 'true') await firstPalette.click();
  await mouseDrag(
    page,
    await middleOf(paletteBlocks(page).first()),
    await inWorkspace(page, { x: 200, y: 520 }),
  );
}

function fullBanner(page: Page) {
  return page.locator('.rbs-banners .rbs-notification', { hasText: FULL });
}

async function showFullBanner(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Starter');
  await fillStorage(page);
  await makeAnEdit(page);
  await expect(fullBanner(page)).toBeVisible();
}

test('a full browser shows one error banner under the toolbar, with a Download button', async ({
  page,
}) => {
  await showFullBanner(page);

  await expect(fullBanner(page).getByRole('button', { name: 'Download' })).toBeVisible();
  const toolbar = await page.getByRole('banner', { name: 'Toolbar' }).boundingBox();
  const banner = await fullBanner(page).boundingBox();
  expect(banner?.y).toBeGreaterThanOrEqual((toolbar?.y ?? 0) + (toolbar?.height ?? 0) - 1);
  await fullBanner(page).getByRole('button', { name: 'Close' }).click();
  await expect(fullBanner(page)).toHaveCount(0);
});

test('on a phone the banner sits under the run controls and never covers them', async ({
  page,
}) => {
  await showFullBanner(page);

  await page.setViewportSize(PHONE);

  const run = await page.getByRole('group', { name: 'Run controls' }).boundingBox();
  const banner = await fullBanner(page).boundingBox();
  expect(banner?.y).toBeGreaterThanOrEqual((run?.y ?? 0) + (run?.height ?? 0));
  const close = await fullBanner(page).getByRole('button', { name: 'Close' }).boundingBox();
  expect(close?.width).toBeGreaterThanOrEqual(44);
  expect(close?.height).toBeGreaterThanOrEqual(44);
});

test('in Arabic the banner reads right to left, with its close button on the left', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Starter');
  await chooseLanguage(page, 'ar');
  await fillStorage(page);

  await makeAnEdit(page);

  const banner = page.locator('.rbs-banners .rbs-notification');
  await expect(banner).toBeVisible();
  const box = await banner.boundingBox();
  const close = await banner.getByRole('button').last().boundingBox();
  expect(close?.x).toBeLessThan((box?.x ?? 0) + (box?.width ?? 0) / 2);
});
