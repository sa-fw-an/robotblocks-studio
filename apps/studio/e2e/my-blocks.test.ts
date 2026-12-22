import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { choosePalette, paletteBlock, paletteTree } from './palette-page';
import { bodyOf, middleOf, mouseDrag } from './pointer-page';
import { chooseFromDropdown, languageName } from './dropdown-page';
import { readsLeftToRight } from './letter-order';

// Drags "repeat 4" from the Flow palette into the workspace, so there is a stack to save.
async function addRepeat(page: Page): Promise<void> {
  await choosePalette(page, 'Flow');
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 200, y: 150 }),
  );
  await expect(workspaceBlocks(page)).toHaveCount(1);
}

async function saveAsMyBlock(page: Page, name: string): Promise<void> {
  const repeat = workspaceBlocks(page).first();
  const at = await bodyOf(repeat);
  await page.mouse.click(at.x, at.y, { button: 'right' });
  await page.getByRole('menuitem', { name: 'Save to My Blocks' }).click();
  const form = page.getByRole('dialog', { name: 'Save to My Blocks' });
  await form.getByLabel('Name').fill(name);
  await form.getByRole('button', { name: 'Save' }).click();
  await expect(form).toHaveCount(0);
}

test('a stack saved to My Blocks shows in the palette of a new project and drags out as plain copies', async ({
  page,
}) => {
  await openApp(page);
  await addRepeat(page);
  await saveAsMyBlock(page, 'Four times');

  await chooseFromProjectMenu(page, 'New');
  // The new project has only its first blocks, one stack from start.
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^start/);
  await expect(page.locator('.rbs-stack')).toHaveCount(1);
  await paletteTree(page).getByRole('treeitem', { name: 'My Blocks' }).click();
  const myBlock = paletteTree(page).getByRole('treeitem', { name: 'Four times' });
  await mouseDrag(page, await middleOf(myBlock), await inWorkspace(page, { x: 240, y: 480 }));

  const stacks = page.locator('.rbs-stack');
  await expect(stacks).toHaveCount(2);
  await expect(stacks.last().getByRole('treeitem').first()).toHaveAccessibleName(/^repeat 4/);
});

test('right to left, a My Block shows its name readable above its blocks', async ({ page }) => {
  await openApp(page);
  await addRepeat(page);
  await saveAsMyBlock(page, 'Four times');

  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('button', { name: 'General' }).click();
  await chooseFromDropdown(settings, 'Language', languageName('ar'));
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.keyboard.press('Escape');
  await paletteTree(page).getByRole('treeitem', { name: 'كتلي' }).click();

  expect(await readsLeftToRight(page.locator('.rbs-my-block-name').first())).toBe(true);
});
