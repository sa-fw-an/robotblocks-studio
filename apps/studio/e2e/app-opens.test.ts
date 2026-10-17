import { expect, test } from '@playwright/test';

test('the app opens with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');

  await expect(page.locator('main')).toBeAttached();
  expect(errors).toEqual([]);
});
