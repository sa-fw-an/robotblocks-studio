import { expect, test } from '@playwright/test';
import { home } from './app-page';
import { notification } from './notification-page';
import { fakePlanet, openPlanetMenu, openWithPlanet, planetPage } from './planet-page';
import { setServerAddress } from './settings-page';

// Every Planet route is answered in the page, so these tests never call a real server.

test('a link to a project Planet no longer has says so, and leaves the address', async ({
  page,
}) => {
  const calls = await fakePlanet(page);
  await openWithPlanet(page);

  await page.goto('/?id=gone&run=true');
  await expect(home(page)).toHaveCount(0);

  await expect(notification(page, 'That project is not on Planet any more.')).toBeVisible();
  expect(calls.map((call) => call.path)).toContain('/getProjectData');
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByText('Press Play to hear this project.')).toHaveCount(0);
});

test('a link with no server says so, and its button opens Settings at the server address', async ({
  page,
}) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  await setServerAddress(page, '');

  await page.goto('/?id=rain-song');
  await page.getByRole('button', { name: 'Open Settings' }).click();

  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings.getByRole('textbox', { name: 'Server address' })).toBeVisible();
});

test('Copy link puts a link on the clipboard that names the project', async ({ page }) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      document.documentElement.dataset.copied = text;
      return Promise.resolve();
    };
  });
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  const planet = await planetPage(page);

  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page.getByRole('button', { name: 'Copy link' }).click();

  await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-copied', /[?]id=rain-song$/);
});
