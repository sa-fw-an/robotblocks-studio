import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { RAIN_SONG, explorePlanet, fakePlanet, openWithPlanet, sendAsAna } from './planet-page';

// Every Planet route is answered in the page, so these tests never call a real server.

const RAINY_DAY = {
  id: 'rainy',
  name: 'Rainy day',
  description: '',
  maker: 'ana',
  isHiddenHere: 0,
  projectCount: 2,
  cover: 'rain-song',
  coverHasThumbnail: 0,
  hasProject: 0,
  projects: [RAIN_SONG, { ...RAIN_SONG, repoName: 'sun-song', projectName: 'Sun song' }],
};
const FEATURES = ['planet', 'planet-playlists'];

test("a playlist's link opens it, a reload keeps it, and Next goes through its projects", async ({
  page,
}) => {
  await fakePlanet(page, { '/playlists/one/rainy': RAINY_DAY }, FEATURES);
  await openApp(page);

  await page.goto('/?playlist=rainy');
  await page.reload();
  await page.getByRole('button', { name: /Rain song/ }).click();
  await page.getByRole('button', { name: 'Next' }).click();

  await expect(page.getByRole('dialog', { name: 'Sun song' })).toBeVisible();
  await expect(page.getByText('2 of 2')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Rainy day' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Show QR code' })).toBeVisible();
});

test('a project goes into a playlist from the viewer, after signing in', async ({ page }) => {
  const calls = await fakePlanet(
    page,
    {
      '/playlists/mine': { data: [RAINY_DAY] },
      '/playlists/add': RAINY_DAY,
      '/mine': { data: [] },
    },
    FEATURES,
  );
  await openWithPlanet(page);
  const planet = await explorePlanet(page);
  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page.getByRole('button', { name: 'Add to playlist…' }).click();
  await sendAsAna(page.getByRole('dialog', { name: 'Sign in to Planet' }));

  await page.getByRole('checkbox', { name: 'Rainy day' }).check();

  await expect
    .poll(() => calls.find((call) => call.path === '/playlists/add')?.body)
    .toEqual({ playlistId: 'rainy', repoName: 'rain-song' });
});
