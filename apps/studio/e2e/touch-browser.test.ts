import { expect, test } from '@playwright/test';
import { openAppByTouch } from './touch-page';

test.beforeEach(async ({ page }) => {
  await openAppByTouch(page, 'Studio');
});

// Headless browsers have no pull-to-refresh to try, so this checks the rule that turns it off.
test('pulling down at the top of a list never reloads the page', async ({ page }) => {
  await expect(page.locator('html')).toHaveCSS('overscroll-behavior-y', 'none');
  await expect(page.locator('body')).toHaveCSS('overscroll-behavior-y', 'none');
});

// Headless browsers don't zoom on a double tap, so this checks the rule that turns it off.
test('two quick taps on a button press it twice instead of zooming the page', async ({ page }) => {
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCSS(
    'touch-action',
    'manipulation',
  );
});

test("the browser's own dark mode never recolours the Light theme", async ({ page }) => {
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
});
