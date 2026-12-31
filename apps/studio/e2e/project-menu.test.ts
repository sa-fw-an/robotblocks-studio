import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { projectMenu, projectMenuButton } from './project-menu-page';
import { inWorkspace } from './workspace-page';

test('the project menu cuts nothing off at its side, and a press outside closes it', async ({
  page,
}) => {
  await openApp(page);
  await projectMenuButton(page).click();
  const menu = projectMenu(page);
  await expect(menu).toBeVisible();
  expect(await menu.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);

  const outside = await inWorkspace(page, { x: 200, y: 200 });
  await page.mouse.click(outside.x, outside.y);

  await expect(menu).toHaveCount(0);
});
