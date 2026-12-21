import { expect, test } from '@playwright/test';
import { home, openApp } from './app-page';
import { workspace } from './workspace-page';

test('Home is its own page: Back goes to the blocks, Forward comes back, and a reload stays on Home', async ({
  page,
}) => {
  await openApp(page);
  expect(new URL(page.url()).hash).toBe('');

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(home(page)).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#home');

  await page.goBack();
  await expect(home(page)).toHaveCount(0);
  await expect(workspace(page)).toBeVisible();

  await page.goForward();
  await expect(home(page)).toBeVisible();

  await page.reload();
  await expect(home(page)).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#home');
});

test('closing Home goes back over its entry, so Back from the blocks does not open Home again', async ({
  page,
}) => {
  await openApp(page);
  const before = await page.evaluate(() => history.length);

  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await home(page).locator('.rbs-home-top button').click();

  await expect(home(page)).toHaveCount(0);
  await expect.poll(() => new URL(page.url()).hash).toBe('');
  expect(await page.evaluate(() => history.length)).toBe(before + 1);
  expect(await page.evaluate(() => history.state === null)).toBe(true);
});
