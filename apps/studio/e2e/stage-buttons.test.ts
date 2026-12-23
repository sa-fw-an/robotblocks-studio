import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';

async function chooseCartesianGrid(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'Cartesian', exact: true }).click();
}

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

test('Clear asks first, and Cancel keeps the grid chosen in the menu', async ({ page }) => {
  await openApp(page);
  await chooseCartesianGrid(page);

  await page.getByRole('button', { name: 'Clear the stage' }).click();

  await expect(page.getByRole('alertdialog', { name: 'Clear the stage?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Cartesian', exact: true })).toBeChecked();
});

test('Clear hides a grid chosen in the menu', async ({ page }) => {
  await openApp(page);
  await chooseCartesianGrid(page);

  await page.getByRole('button', { name: 'Clear the stage' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'View', exact: true }).click();

  await expect(page.getByRole('menuitemradio', { name: 'none' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
});

test('Wrap in the View menu is ticked in a new project, and Undo takes a press back', async ({
  page,
}) => {
  await openApp(page);
  const view = page.getByRole('button', { name: 'View', exact: true });
  const wrap = page.getByRole('menuitemcheckbox', { name: 'Turtles wrap at the stage edges' });

  await view.click();
  await expect(wrap).toHaveAttribute('aria-checked', 'true');
  await wrap.click();
  await view.click();
  await expect(wrap).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Undo' }).click();
  await view.click();
  await expect(wrap).toHaveAttribute('aria-checked', 'true');
});
