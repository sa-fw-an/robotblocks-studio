import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { inWorkspace } from './workspace-page';
import { paletteBlocks, paletteTree } from './palette-page';
import { boxOf, middleOf, mouseDrag } from './pointer-page';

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

// Dragging a block out is an edit, so autosave tries to write about a second later.
async function makeAnEdit(page: Page): Promise<void> {
  const firstPalette = paletteTree(page).getByRole('treeitem', { level: 2 }).first();
  if ((await firstPalette.getAttribute('aria-expanded')) !== 'true') await firstPalette.click();
  await mouseDrag(
    page,
    await middleOf(paletteBlocks(page).first()),
    await inWorkspace(page, { x: 200, y: 520 }),
  );
}

test('a full browser shows one error banner, clear of the toolbar and of a phone’s run controls', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Starter');
  await fillStorage(page);
  await makeAnEdit(page);
  const banner = page.locator('.rbs-banners .rbs-notification', { hasText: FULL });
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Download' })).toBeVisible();
  const toolbar = await boxOf(page.getByRole('banner', { name: 'Toolbar' }));
  expect((await boxOf(banner)).y).toBeGreaterThanOrEqual(toolbar.y + toolbar.height - 1);

  await page.setViewportSize(PHONE);
  const run = await boxOf(page.getByRole('group', { name: 'Run controls' }));
  expect((await boxOf(banner)).y).toBeGreaterThanOrEqual(run.y + run.height);
  const closeButton = banner.getByRole('button', { name: 'Close' });
  const close = await boxOf(closeButton);
  expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
  await closeButton.click();
  await expect(banner).toHaveCount(0);
});
