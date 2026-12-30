import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { turnOnPlugins } from './settings-page';
import { inWorkspace, workspace } from './workspace-page';
import { paletteBlock } from './palette-page';
import { middleOf, mouseDrag } from './pointer-page';

async function openSavePoints(page: Page): Promise<Locator> {
  await chooseFromProjectMenu(page, 'Save points…');
  const tool = page.getByRole('dialog', { name: 'Save points' });
  await expect(tool).toBeVisible();
  return tool;
}

async function closeSavePoints(tool: Locator): Promise<void> {
  await tool.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(tool).toHaveCount(0);
}

async function setTimes(page: Page, from: number, to: number): Promise<void> {
  await workspace(page)
    .getByRole('button', { name: `times: ${from}` })
    .click();
  await page.getByRole('dialog').getByRole('textbox').fill(String(to));
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  await expect(workspace(page).getByRole('button', { name: `times: ${to}` })).toBeVisible();
}

test('a save point brings the project back, and Undo brings back the work after it', async ({
  page,
}) => {
  await openApp(page);
  await turnOnPlugins(page, ['Save points']);
  await mouseDrag(
    page,
    await middleOf(paletteBlock(page, 'repeat 4')),
    await inWorkspace(page, { x: 200, y: 160 }),
  );
  await setTimes(page, 4, 7);

  let tool = await openSavePoints(page);
  await tool.getByRole('button', { name: 'Make a save point' }).click();
  const nameDialog = page.getByRole('dialog', { name: 'Make a save point' });
  await nameDialog.getByRole('textbox').fill('seven times');
  await nameDialog.getByRole('button', { name: 'Save' }).click();
  await expect(tool.getByRole('listitem').filter({ hasText: 'seven times' })).toBeVisible();
  await closeSavePoints(tool);

  await setTimes(page, 7, 9);

  tool = await openSavePoints(page);
  await tool.getByRole('button', { name: 'Restore seven times' }).click();
  await expect(workspace(page).getByRole('button', { name: 'times: 7' })).toBeVisible();
  await expect(
    tool.getByRole('listitem').filter({ hasText: 'Before restoring seven times' }),
  ).toBeVisible();
  await closeSavePoints(tool);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspace(page).getByRole('button', { name: 'times: 9' })).toBeVisible();
});
