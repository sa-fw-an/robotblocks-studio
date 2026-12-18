import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { workspaceBlocks } from './workspace-page';
import { showTool } from './tool-page';

test.beforeEach(async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, ['Temperament']);
});

test('the Temperament tool makes a named temperament, holds changes until Apply, and writes it as blocks', async ({
  page,
}) => {
  const tool = await showTool(page, 'Temperament');
  await tool.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'New temperament…' }).click();
  const naming = page.getByRole('dialog', { name: 'New temperament' });
  await naming.getByRole('textbox', { name: 'Name' }).fill('mine');
  await naming.getByRole('button', { name: 'Make' }).click();
  await expect(tool.getByRole('heading', { name: 'Change mine' })).toBeVisible();

  await tool.getByRole('checkbox', { name: 'Hear changes before applying' }).check();
  await tool.getByRole('button', { name: 'Add step' }).click();
  await expect(tool.getByText('Not applied yet')).toBeVisible();
  await tool.getByRole('button', { name: 'Apply' }).click();
  await expect(tool.getByRole('status')).toHaveText(/^mine: 13 steps/);

  const before = await workspaceBlocks(page).count();
  await tool.getByRole('button', { name: 'Make blocks' }).click();
  // The set temperament block, and the text block naming the temperament.
  await expect(workspaceBlocks(page)).toHaveCount(before + 2);
});
