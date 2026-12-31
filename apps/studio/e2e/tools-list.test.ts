import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { toolsTab } from './tool-page';

test('no tool shows over the search box as the list scrolls under it', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  await toolsTab(page).click();
  const list = page.locator('.rbs-side-panel-list');

  await list.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
  });
  const [listTop, barTop] = await Promise.all(
    [list, list.locator('.rbs-list-search-bar')].map(async (part) => (await part.boundingBox())?.y),
  );

  expect(barTop).toBe(listTop);
});
