import { expect, test } from '@playwright/test';
import { closeHome, openApp } from './app-page';
import { chooseFromProjectMenu, projectMenuButton } from './project-menu-page';
import { openSettings, openSettingsSection } from './settings-page';
import { readStore } from './stored-settings-page';

test('closing a dialog opened from the project menu gives the focus back to the project title', async ({
  page,
}) => {
  await openApp(page);
  await chooseFromProjectMenu(page, 'Open…');
  const myProjects = page.getByRole('dialog', { name: 'My projects' });

  await expect(myProjects).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(myProjects).toHaveCount(0);
  await expect(projectMenuButton(page)).toBeFocused();
});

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
  await closeHome(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await settings.getByRole('navigation').getByRole('button', { name: 'Stage' }).click();

  await expect(keepDrawing).toBeChecked();
});

test('searching Settings for a page name, then pressing it, opens that page', async ({ page }) => {
  await openApp(page);
  const settings = await openSettings(page);

  await settings.getByRole('searchbox').fill('stage');
  await settings.getByRole('heading', { name: 'Stage' }).getByRole('button').click();

  await expect(settings.getByRole('heading', { name: 'Stage', level: 3 })).toBeVisible();
  await expect(settings.getByRole('searchbox')).toHaveValue('');
});
