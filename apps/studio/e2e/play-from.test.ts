import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openExample } from './open-project-page';
import { workspaceBlocks } from './workspace-page';

// A block in the middle or at the end of a Start block's mouth, which holds three.
function blockInStart(page: Page, place: number): Locator {
  return workspaceBlocks(page)
    .and(page.getByRole('treeitem', { name: `block ${place} of 3` }))
    .first();
}

async function openSong(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Hot Cross Buns');
}

// The keyboard opens the menu, since the stage or another block may cover this one.
async function chooseFor(page: Page, block: Locator, item: string): Promise<void> {
  await block.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: item }).click();
}

test('a block loops until Stop, and the controls and the block say so', async ({ page }) => {
  await openSong(page);
  const block = blockInStart(page, 2);

  await chooseFor(page, block, 'Loop this part');
  await expect(page.getByText('Looping', { exact: true })).toBeVisible();
  await expect(block).toHaveAccessibleDescription(/again and again/);
  await page.getByRole('button', { name: 'Stop' }).click();

  await expect(page.getByText('Looping', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0);
});

test('Play from here plays the song from a block to its end', async ({ page }) => {
  await openSong(page);

  await chooseFor(page, blockInStart(page, 3), 'Play from here');

  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pause' })).toHaveCount(0, { timeout: 20_000 });
});
