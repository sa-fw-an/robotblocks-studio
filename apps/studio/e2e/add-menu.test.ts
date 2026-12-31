import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';

test('Add opens the browser’s file picker for a picture, sound or data file', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  const menu = page.getByRole('menu', { name: 'Add' });

  const fileChooser = page.waitForEvent('filechooser');
  await menu.getByRole('menuitem', { name: 'Add a picture, sound or data file…' }).click();

  expect((await fileChooser).isMultiple()).toBe(false);
});
