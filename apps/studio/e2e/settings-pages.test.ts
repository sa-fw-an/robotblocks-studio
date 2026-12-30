import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { openSettingsSection } from './settings-page';
import { readStore } from './stored-settings-page';

test('a project setting changed in Settings is kept with the project after a reload', async ({
  page,
}) => {
  await openApp(page);
  const settings = await openSettingsSection(page, 'Stage');
  const keepDrawing = settings.getByRole('switch', { name: 'Keep the drawing' });

  await keepDrawing.click();
  await expect(keepDrawing).toBeChecked();
  await expect.poll(() => readStore(page, 'projects')).toContain('keepDrawing');
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await settings.getByRole('navigation').getByRole('button', { name: 'Stage' }).click();

  await expect(keepDrawing).toBeChecked();
});
