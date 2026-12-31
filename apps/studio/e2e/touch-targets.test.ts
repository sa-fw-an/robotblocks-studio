import { expect, test } from '@playwright/test';
import { waitForStillPage } from './app-page';
import { openAppByTouch } from './touch-page';
import { smallControls } from './phone-page';
import { fakePlanet, planetPage } from './planet-page';
import { tapFromProjectMenu } from './project-menu-page';

test('Planet: its menu, its page and signing in are big enough for a finger', async ({ page }) => {
  await fakePlanet(page);
  await openAppByTouch(page, 'Studio');
  await tapFromProjectMenu(page, 'Planet…');
  const menu = page.getByRole('menu', { name: 'Planet' });
  await expect(menu).toBeVisible();
  expect(await smallControls(page)).toEqual([]);

  await menu.getByRole('menuitem', { name: 'Explore Planet' }).tap();
  const planet = await planetPage(page);
  await expect(planet.getByRole('button', { name: /Rain song/ })).toBeVisible();
  expect(await smallControls(page)).toEqual([]);

  await planet.getByRole('button', { name: 'Sign in' }).tap();
  await expect(page.getByRole('dialog', { name: 'Sign in to Planet' })).toBeVisible();
  // The dialog grows a little as it opens.
  await waitForStillPage(page);
  expect(await smallControls(page)).toEqual([]);
});
