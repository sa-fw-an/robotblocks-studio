import { expect, test } from '@playwright/test';
import { openAppByTouch } from './touch-page';

test.beforeEach(async ({ page }) => {
  await openAppByTouch(page, 'Studio');
});

test("the browser's own dark mode never recolours the Light theme", async ({ page }) => {
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
});
