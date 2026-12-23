import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { home } from './app-page';
import { explorePlanet, fakePlanet, openRainSong, openWithPlanet, planetPage } from './planet-page';
import { changeOffer } from './server-page';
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
  const planet = await openPlanetFromHome(page);

  // A server that stops offering Planet is a reason to open Settings. The open page hears of it at its next question.
  await changeOffer(page, ['ai']);
  await planet.getByRole('searchbox').fill('rain');
  await page.keyboard.press('Enter');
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
  const planet = await explorePlanet(page);

  await openRainSong(page, planet);

  await expect(planet).toHaveCount(0);
  await expect(workspaceBlocks(page)).not.toHaveCount(0);
  expect(hash(page)).toMatch(/^#project\/.+/);
  await page.goBack();
  await expect(planet).toBeVisible();
});
