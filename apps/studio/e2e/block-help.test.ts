import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { inWorkspace, workspaceBlocks } from './workspace-page';
import { middleOf, mouseDrag } from './pointer-page';

test('Help ▸ Block help finds a block by its help words, and its example drags out as one undo step', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('menuitem', { name: 'Block help' }).click();
  const blockHelp = page.getByRole('dialog', { name: 'Block help' });

  await blockHelp.getByRole('searchbox', { name: 'Find a block' }).fill('repeat');
  const example = blockHelp.getByRole('button', { name: 'Add the example for repeat' });
  await mouseDrag(page, await middleOf(example), await inWorkspace(page, { x: 220, y: 160 }));

  await expect(blockHelp).toBeHidden();
  await expect(workspaceBlocks(page)).toHaveCount(2);
  await expect(workspaceBlocks(page).first()).toHaveAccessibleName(/^repeat 3/);
  await expect(workspaceBlocks(page).nth(1)).toHaveAccessibleName(/^print hello/);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(0);
});
