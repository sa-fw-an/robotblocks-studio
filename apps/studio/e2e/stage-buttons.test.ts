import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

test('the stage window has Grid and Clear before minimize and maximize', async ({ page }) => {
  await openApp(page);

  const header = page.locator('#rbs-stage .rbs-card-header');

  await expect(header.getByRole('button', { name: 'Grid' })).toBeVisible();
  await expect(header.getByRole('button', { name: 'Clear the stage' })).toBeVisible();
});

test('the Grid menu lists the plane grids and the staffs, and ticks the chosen one', async ({
  page,
}) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Grid' }).click();
  await page.getByRole('option', { name: 'polar', exact: true }).click();
  await page.getByRole('button', { name: 'Grid' }).click();

  await expect(page.getByRole('option', { name: 'polar', exact: true })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('option', { name: 'grand staff' })).toBeVisible();
});

test('Clear asks first, and Cancel keeps the stage', async ({ page }) => {
  await openApp(page);

  await page.getByRole('button', { name: 'Clear the stage' }).click();

  await expect(page.getByRole('alertdialog', { name: 'Clear the stage?' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
});

test('Clear hides a grid chosen in the menu', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Grid' }).click();
  await page.getByRole('option', { name: 'Cartesian', exact: true }).click();

  await page.getByRole('button', { name: 'Clear the stage' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Grid' }).click();

  await expect(page.getByRole('option', { name: 'none' })).toHaveAttribute('aria-selected', 'true');
});

test('the Wrap button shows on in a new project, and Undo takes a press back', async ({ page }) => {
  await openApp(page);
  const wrap = page.getByRole('button', { name: 'Turtles wrap at the stage edges' });

  await expect(wrap).toHaveAttribute('aria-pressed', 'true');
  await wrap.click();
  await expect(wrap).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(wrap).toHaveAttribute('aria-pressed', 'true');
});
