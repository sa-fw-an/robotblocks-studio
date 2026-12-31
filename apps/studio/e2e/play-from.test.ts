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

// The keyboard opens the menu, since the stage or another block may cover this one.
async function chooseFor(page: Page, block: Locator, item: string): Promise<void> {
  await block.focus();
  await page.keyboard.press('Shift+F10');
  await page.getByRole('menuitem', { name: item }).click();
}

test('a block loops until Stop, and Play from here plays from a block to the end of the song', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await openExample(page, 'Hot Cross Buns');
  const looping = page.getByText('Looping', { exact: true });
  const pause = page.getByRole('button', { name: 'Pause' });
  const block = blockInStart(page, 2);

  await chooseFor(page, block, 'Loop this part');
  await expect(looping).toBeVisible();
  await expect(block).toHaveAccessibleDescription(/again and again/);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(looping).toHaveCount(0);
  await expect(pause).toBeDisabled();

  await chooseFor(page, blockInStart(page, 3), 'Play from here');
  await expect(pause).toBeEnabled();
  await expect(looping).toHaveCount(0);
  await expect(pause).toBeDisabled({ timeout: 20_000 });
});
