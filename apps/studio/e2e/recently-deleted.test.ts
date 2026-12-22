import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openExample } from './open-project-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { workspaceBlocks } from './workspace-page';

test('a deleted project comes back from Recently deleted with its blocks', async ({ page }) => {
  await openApp(page);
  await openExample(page, 'Turtle Graphics nested actions');
  await chooseFromProjectMenu(page, 'Open…');
  await page.getByRole('button', { name: 'Delete Turtle Graphics nested actions' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();

  await page.getByText('Recently deleted', { exact: true }).click();
  await page.getByRole('button', { name: 'Restore Turtle Graphics nested actions' }).click();
  await page.getByRole('button', { name: 'Open Turtle Graphics nested actions' }).click();

  await expect(workspaceBlocks(page).first()).toBeVisible();
});
