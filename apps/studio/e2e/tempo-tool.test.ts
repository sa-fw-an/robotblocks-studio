import { expect, test } from '@playwright/test';
import { openTool } from './tool-page';
import { workspaceBlocks } from './workspace-page';

test('Alt+Enter plays and stops the Tempo tool, and its keys change the tempo as soon as it opens', async ({
  page,
}) => {
  const tempo = await openTool(page, 'Tempo');

  await page.keyboard.press('ArrowUp');
  await expect(tempo.getByRole('spinbutton', { name: 'Beats per minute' })).toHaveValue('91');
  await page.keyboard.press('Alt+Enter');
  await expect(tempo.getByRole('button', { name: 'Stop' })).toBeVisible();
  await page.keyboard.press('Alt+Enter');
  await expect(tempo.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('the live link changes the tempo block it made, and adds no second one', async ({ page }) => {
  const tempo = await openTool(page, 'Tempo');
  await tempo.getByRole('button', { name: 'Make blocks' }).click();
  const count = await workspaceBlocks(page).count();

  await tempo.getByRole('checkbox', { name: 'Live link to the program' }).check();
  await tempo.getByRole('button', { name: 'Faster' }).click();

  await expect(workspaceBlocks(page).filter({ hasText: '99' })).toHaveCount(1);
  await tempo.getByRole('button', { name: 'Update blocks' }).click();
  await expect(workspaceBlocks(page)).toHaveCount(count);
});
