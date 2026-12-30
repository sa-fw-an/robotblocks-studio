import { expect, test } from '@playwright/test';
import { waitForStillPage } from './app-page';
import { openAppByTouch, openToolByTouch } from './touch-page';
import { smallControls } from './phone-page';
import { fakePlanet, planetPage } from './planet-page';
import { tapFromProjectMenu } from './project-menu-page';

// Tools with buttons that hold one letter or number, so their words alone never make them wide enough.
for (const title of ['Chord builder', 'Tempo', 'Temperament']) {
  test(`${title}: every button is big enough for a finger`, async ({ page }) => {
    await openAppByTouch(page, 'Studio');

    await openToolByTouch(page, title);

    expect(await smallControls(page)).toEqual([]);
  });
}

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
