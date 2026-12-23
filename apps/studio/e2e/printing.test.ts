import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openTestProject } from './stage-page';

test('running Two counters shows the printed lines in the status bar', async ({ page }) => {
  await openApp(page);
  await openTestProject(page, 'two-counters.json');
  await expect(page.getByText('Two counters')).toBeVisible();
  const status = page.getByRole('contentinfo', { name: 'Status' });

  await page.getByRole('button', { name: 'Play' }).click();

  // The fast stack prints 10, 20, 30 at once; the slow one ends last, on 3.
  await expect(status.getByText('30', { exact: true })).toBeVisible();
  await expect(status.getByText('3', { exact: true })).toBeVisible();
  await expect(status).toContainText('Stopped');
});
