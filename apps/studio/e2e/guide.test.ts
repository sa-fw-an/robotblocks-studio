import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { workspaceBlocks } from './workspace-page';

test('Help ▸ Guide finds a page, adds its blocks with a tap, and opens again at that page', async ({
  page,
}) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('menuitem', { name: 'Guide' }).click();
  const guide = page.getByRole('dialog', { name: 'Guide' });
  // A row is flat: the dialog's own button look would put a box round it.
  await expect(guide.getByRole('button', { name: /^Your first project/ })).toHaveCSS(
    'border-top-width',
    '0px',
  );

  await guide.getByRole('searchbox', { name: 'Search the Guide' }).fill('square');
  await guide.getByRole('button', { name: /^Your first project/ }).click();
  await guide.getByRole('button', { name: /^Add the example for Draw a square/ }).click();

  await expect(guide).toBeHidden();
  await expect(workspaceBlocks(page)).toHaveCount(4);
  await page.getByRole('button', { name: 'Help' }).click();
  await page.getByRole('menuitem', { name: 'Guide' }).click();
  await expect(guide.getByRole('heading', { name: 'Your first project' })).toBeVisible();
});
