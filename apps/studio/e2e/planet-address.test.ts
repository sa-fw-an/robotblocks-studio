import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { home } from './app-page';
import { fakePlanet, openPlanetMenu, openWithPlanet, planetPage } from './planet-page';
import { setServerAddress } from './settings-page';
import { workspaceBlocks } from './workspace-page';

const FRERE_JACQUES = new URL('../examples/frere-jacques.json', import.meta.url);

function hash(page: Page): string {
  return new URL(page.url()).hash;
}

async function openPlanetFromHome(page: Page) {
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await home(page)
    .getByRole('button', { name: /^Planet/ })
    .click();
  return planetPage(page);
}

test('Open Settings from a Planet opened at Home shows Settings over the blocks, with Planet one Back away', async ({
  page,
}) => {
  await fakePlanet(page);
  await openWithPlanet(page);
  await setServerAddress(page, '');
  const planet = await openPlanetFromHome(page);

  await planet.getByRole('button', { name: 'Open Settings' }).click();

  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByRole('textbox', { name: 'Server address' }).click();
  await expect(home(page)).toHaveCount(0);
  expect(hash(page)).toMatch(/^#project\/.+/);

  await page.keyboard.press('Escape');
  await page.goBack();
  await expect(planet).toBeVisible();
  await page.goBack();
  await expect(home(page)).toBeVisible();
});

test('a project opened from Planet ends at its own address, and Back returns to Planet', async ({
  page,
}) => {
  const save = readFileSync(FRERE_JACQUES).toString('base64');
  await fakePlanet(page, { '/getProjectData': { content: save } });
  await openWithPlanet(page);
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  const planet = await planetPage(page);

  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page.getByRole('button', { name: 'Open', exact: true }).click();

  await expect(planet).toHaveCount(0);
  await expect(workspaceBlocks(page)).not.toHaveCount(0);
  expect(hash(page)).toMatch(/^#project\/.+/);
  await page.goBack();
  await expect(planet).toBeVisible();
});
