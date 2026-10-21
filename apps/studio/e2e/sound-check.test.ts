import { expect, test } from '@playwright/test';

test('the sound check page opens and plays with no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/sound-check.html');

  await page.getByRole('button', { name: 'Play' }).click();

  await expect(page.getByText('Running')).toBeVisible();
  expect(errors).toEqual([]);
});
