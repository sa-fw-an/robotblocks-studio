import { expect, test } from '@playwright/test';
import { openAppByTouch } from './touch-page';

// Headless browsers have no pull-to-refresh and no double-tap zoom to try, so this checks the rules that turn them off.
test('the page neither reloads on a pull down nor zooms on two quick taps', async ({ page }) => {
  await openAppByTouch(page, 'Studio');
  await expect(page.locator('html')).toHaveCSS('overscroll-behavior-y', 'none');
  await expect(page.locator('body')).toHaveCSS('overscroll-behavior-y', 'none');
  const play = page.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toHaveCSS('touch-action', 'manipulation');
});

test("the browser's own dark mode never recolours the Light theme", async ({ page }) => {
  await openAppByTouch(page, 'Studio');
  await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light dark');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light only');
});
