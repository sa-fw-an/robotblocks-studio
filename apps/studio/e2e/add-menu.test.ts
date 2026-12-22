import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset, waitForStillPage } from './app-page';
import { PHONES, controlsOffScreen, showView, smallControls } from './phone-page';

const ADD_FILE = 'Add a picture, sound or data file…';

async function openAddMenu(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Add', exact: true }).click();
  return page.getByRole('menu', { name: 'Add' });
}

test('Add in the rail opens the browser’s file picker for a picture, sound or data file', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const menu = await openAddMenu(page);

  const fileChooser = page.waitForEvent('filechooser');
  await menu.getByRole('menuitem', { name: ADD_FILE }).click();

  expect((await fileChooser).isMultiple()).toBe(false);
});

for (const phone of PHONES) {
  test.describe(`${phone.name}, ${phone.width} × ${phone.height}`, () => {
    test.use({ viewport: { width: phone.width, height: phone.height }, hasTouch: true });

    test('Add sits at the foot of the Tools tab, and its menu fits the screen', async ({
      page,
    }) => {
      await openApp(page);
      await pickPreset(page, 'Studio');
      await showView(page, 'Tools');

      const menu = await openAddMenu(page);

      await expect(menu.getByRole('menuitem', { name: ADD_FILE })).toBeVisible();
      await waitForStillPage(page);
      expect(await controlsOffScreen(page)).toEqual([]);
      expect(await smallControls(page)).toEqual([]);
    });
  });
}
