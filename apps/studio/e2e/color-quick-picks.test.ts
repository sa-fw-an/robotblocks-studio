import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { workspace } from './app-page';
import { openWheel } from './stage-page';

const PHONE = { width: 390, height: 844 };
const TOUCH_TARGET_PX = 44;

// The test project's `set color` block starts at hue 0.
async function openNamedColors(page: Page): Promise<Locator> {
  await openWheel(page, /^colour: 0$/);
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

  for (const button of await namedColors.getByRole('button').all()) {
    const box = await button.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
    expect(box?.height).toBeGreaterThanOrEqual(TOUCH_TARGET_PX);
  }
});
