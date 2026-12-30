import { expect, test } from '@playwright/test';
import { storeReturnVisit } from './stored-settings-page';

// The browser part that the toolbar measures itself with is broken, so the window itself fails to draw.
test('a window that fails to draw says so and offers Reload, instead of a blank page', async ({
  page,
}) => {
  await storeReturnVisit(page);
  await page.addInitScript(() => {
    ResizeObserver.prototype.observe = () => {
      throw new Error('Broken on purpose');
    };
  });

  await page.goto('/');

  await expect(page.getByRole('alert')).toContainText('Something went wrong');
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();
});
