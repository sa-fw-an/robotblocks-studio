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

test('the project menu never scrolls sideways, so nothing in it is cut off', async ({ page }) => {
  const menu = await openMenu(page);

  const overflow = await menu.evaluate((element) => element.scrollWidth - element.clientWidth);

  expect(overflow).toBe(0);
});

test('a press outside closes the project menu', async ({ page }) => {
  await openMenu(page);
  const at = await inWorkspace(page, { x: 200, y: 200 });

  await page.mouse.click(at.x, at.y);

  await expect(page.getByRole('dialog', { name: 'Project' })).toHaveCount(0);
});
