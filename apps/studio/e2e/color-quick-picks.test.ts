import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { workspace } from './workspace-page';
import { openPicker } from './stage-page';

const PHONE = { width: 390, height: 844 };
const TOUCH_TARGET_PX = 44;

// The test project's `set color` block starts at hue 0. A phone shows lists, not a wheel, so only the picker is awaited.
async function openNamedColors(page: Page): Promise<Locator> {
  await openPicker(page, /^colour: 0$/);
  return page.getByRole('group', { name: 'Named colours' });
}

test('a named colour picked by keyboard sets the slot and closes the picker', async ({ page }) => {
  const namedColors = await openNamedColors(page);

  await namedColors.getByRole('button', { name: 'Blue' }).focus();
  await page.keyboard.press('Enter');

  await expect(namedColors).toBeHidden();
  await expect(
    workspace(page).getByRole('button', { name: /^colour: 70, 50, 100$/ }),
  ).toBeVisible();
});

test('each named colour is at least 44 px on a phone', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const namedColors = await openNamedColors(page);

  const buttons = namedColors.getByRole('button');
  await expect(buttons.first()).toBeVisible();
  for (const button of await buttons.all()) {
    const box = await button.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
    expect(box?.height).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
  }
});
