import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { workspace } from './workspace-page';
import { openTestProject } from './stage-page';

test('C collapses the start to one row that says how many blocks it hides', async ({ page }) => {
  await openApp(page);
  await openTestProject(page, 'music-and-drawing.json');
  // The project has blocks this app doesn't know, and says so in a dialog.
  await page.getByRole('button', { name: 'OK, close' }).click();
  const start = workspace(page).getByRole('treeitem', { name: /^start draw and play,/ });

  await start.focus();
  await page.keyboard.press('c');

  await expect(start).toHaveAttribute('aria-expanded', 'false');
  await expect(start).toHaveAccessibleName(/collapsed, 11 blocks hidden/);
  await expect(workspace(page).getByRole('treeitem')).toHaveCount(1);
  await expect(start.getByRole('button', { name: 'Expand …11' })).toBeVisible();
});
