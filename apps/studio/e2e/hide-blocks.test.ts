import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openExample } from './open-project-page';
import { paletteBlock, choosePalette } from './palette-page';
import { workspaceBlocks } from './workspace-page';

test('Alt+H hides every block for a performance, and Show blocks brings them back', async ({
  page,
}) => {
  await openApp(page);
  await openExample(page, 'Turtle Graphics nested actions');
  await expect(workspaceBlocks(page).first()).toBeVisible();

  await page.keyboard.press('Alt+KeyH');
  await expect(workspaceBlocks(page)).toHaveCount(0);

  await page.getByRole('button', { name: 'Show blocks' }).click();
  await expect(workspaceBlocks(page).first()).toBeVisible();
});

test('adding a block while the blocks are hidden shows them', async ({ page }) => {
  await openApp(page);
  await choosePalette(page, 'Flow');
  await page.getByRole('button', { name: 'Hide blocks' }).click();

  await paletteBlock(page, 'forever').click();

  await expect(workspaceBlocks(page).first()).toBeVisible();
});

test('Search blocks in the workspace menu opens the hidden palettes and goes to their search box', async ({
  page,
}) => {
  await openApp(page);
  await page.keyboard.press('ControlOrMeta+KeyB');
  await expect(page.getByRole('searchbox', { name: 'Search blocks' })).toBeHidden();

  await page.locator('#rbs-workspace').click({ button: 'right', position: { x: 60, y: 400 } });
  await page.getByRole('menuitem', { name: 'Search blocks' }).click();

  await expect(page.getByRole('searchbox', { name: 'Search blocks' })).toBeFocused();
});
