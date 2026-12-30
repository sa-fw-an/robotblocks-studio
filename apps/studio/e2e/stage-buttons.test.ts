import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

test('the stage window has View and Clear before minimize and maximize', async ({ page }) => {
  await openApp(page);

  const buttons = page.locator('#rbs-stage .rbs-card-header').getByRole('button');

  const names = ['View', 'Clear the stage', 'Minimize the stage', 'Maximize the stage'];
  await expect(buttons).toHaveCount(names.length);
  for (const [place, name] of names.entries()) {
    await expect(buttons.nth(place)).toHaveAccessibleName(name);
  }
});

test('the View menu lists the plane grids and the staffs, and ticks the chosen one', async ({
  page,
}) => {
  await openApp(page);

  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'polar', exact: true }).click();
  await page.getByRole('button', { name: 'View', exact: true }).click();

  await expect(page.getByRole('menuitemradio', { name: 'polar', exact: true })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(page.getByRole('menuitemradio', { name: 'grand staff' })).toBeVisible();
});
