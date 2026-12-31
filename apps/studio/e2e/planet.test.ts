import { expect, test } from '@playwright/test';
import { RAIN_SONG, explorePlanet, fakePlanet, openWithPlanet } from './planet-page';

// Every Planet route is answered in the page, so these tests never call GitHub or a real server.

test('why a project did not open is in view far down the list', async ({ page }) => {
  const songs = Array.from({ length: 24 }, (_song, index) => ({
    ...RAIN_SONG,
    repoName: `song-${String(index)}`,
    projectName: `Song ${String(index)}`,
  }));
  const meta = { page: 1, limit: 24, total: 24, totalPages: 1 };
  await fakePlanet(page, { '/allRepos': { data: songs, meta } });
  await openWithPlanet(page);
  const planet = await explorePlanet(page);

  await planet.getByRole('button', { name: /Song 23/ }).click();
  await page.getByRole('button', { name: 'Open', exact: true }).click();

  const words = planet.getByRole('status').first();
  await expect(words).toHaveText('That project is not on Planet any more.');
  await expect(words).toBeInViewport();
});
