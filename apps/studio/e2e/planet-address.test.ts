import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { explorePlanet, fakePlanet, openRainSong, openWithPlanet } from './planet-page';
import { workspaceBlocks } from './workspace-page';

const FRERE_JACQUES = new URL('../examples/frere-jacques.json', import.meta.url);

function hash(page: Page): string {
  return new URL(page.url()).hash;
}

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
