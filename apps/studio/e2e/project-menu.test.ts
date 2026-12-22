import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { inWorkspace } from './workspace-page';

function title(page: Page) {
  return page.getByRole('button', { name: 'Untitled project, project menu' });
}

// Export… shows only when a plugin adds a file type, so the tests that need it pick Studio, which has every exporter.
async function openMenu(page: Page, preset = 'Skip') {
  await openApp(page);
  await pickPreset(page, preset);
  await title(page).click();
  const menu = page.getByRole('dialog', { name: 'Project' });
  await expect(menu).toBeVisible();
  return menu;
}

test('the project title opens the project menu, with the name box focused', async ({ page }) => {
  const menu = await openMenu(page, 'Studio');

  await expect(menu.getByRole('textbox', { name: 'Project name' })).toBeFocused();
  await expect(title(page)).toHaveAttribute('aria-expanded', 'true');
  for (const item of [
    'Download a file',
    'Download a copy',
    'Open…',
    'New',
    'Examples…',
    'Export…',
  ]) {
    await expect(menu.getByRole('button', { name: new RegExp(`^${item}`) }).first()).toBeVisible();
  }
});

test('the project menu never scrolls sideways, so nothing in it is cut off', async ({ page }) => {
  const menu = await openMenu(page);

  const overflow = await menu.evaluate((element) => element.scrollWidth - element.clientWidth);

  expect(overflow).toBe(0);
});

test('Escape closes the project menu and gives the focus back to the title', async ({ page }) => {
  await openMenu(page);

  await page.keyboard.press('Escape');

  await expect(page.getByRole('dialog', { name: 'Project' })).toHaveCount(0);
  await expect(title(page)).toBeFocused();
});

test('a press outside closes the project menu', async ({ page }) => {
  await openMenu(page);
  const at = await inWorkspace(page, { x: 200, y: 200 });

  await page.mouse.click(at.x, at.y);

  await expect(page.getByRole('dialog', { name: 'Project' })).toHaveCount(0);
});

test('Export… opens its list of file types under it', async ({ page }) => {
  const menu = await openMenu(page, 'Studio');
  const exportItem = menu.getByRole('button', { name: /^Export…/ });

  await exportItem.click();

  await expect(exportItem).toHaveAttribute('aria-expanded', 'true');
  await expect(menu.getByRole('listitem').first()).toBeVisible();
});

test('Open… opens My Projects', async ({ page }) => {
  const menu = await openMenu(page);

  await menu.getByRole('button', { name: /^Open…/ }).click();

  await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeVisible();
});
