import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openFile } from './open-project-page';

const TWO_COUNTERS = new URL('../tests/projects/two-counters.json', import.meta.url);

test('running Two counters shows the printed lines in the status bar', async ({ page }) => {
  await openApp(page);
  await openFile(page, {
    name: 'two-counters.json',
    mimeType: 'application/json',
    buffer: await readFile(TWO_COUNTERS),
  });
  await expect(page.getByText('Two counters')).toBeVisible();
  const status = page.getByRole('contentinfo', { name: 'Status' });

  await page.getByRole('button', { name: 'Play' }).click();

  // The fast stack prints 10, 20, 30 at once; the slow one ends last, on 3.
  await expect(status.getByText('30', { exact: true })).toBeVisible();
  await expect(status.getByText('3', { exact: true })).toBeVisible();
  await expect(status).toContainText('Stopped');
});
