import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { notification } from './notification-page';
import { replaceIfAsked } from './open-project-page';
import {
  RAIN_SONG,
  explorePlanet,
  fakePlanet,
  openPlanetMenu,
  openRainSong,
  openWithPlanet,
  signInWhenAsked,
  trackProject,
} from './planet-page';

const FRERE_JACQUES = new URL('../examples/frere-jacques.json', import.meta.url);

// Every Planet route is answered in the page, so these tests never call GitHub or a real server.

test('Explore lists shared projects, sorts them, and shows one up close with Remix first', async ({
  page,
}) => {
  const calls = await fakePlanet(page);
  await openWithPlanet(page);
  const planet = await explorePlanet(page);

  await expect(planet.getByRole('button', { name: /Rain song/ })).toBeVisible();
  await planet.getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => calls.at(-1)?.search).toContain('sort=likes');
  await planet.getByRole('button', { name: /Rain song/ }).click();

  const viewer = page.getByRole('dialog', { name: 'Rain song' });
  await expect(viewer.getByText('Drops on a roof')).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Remix', exact: true })).toBeVisible();
  await expect(viewer.getByRole('button', { name: 'Download' })).toBeVisible();
});

test('Track my project makes a repo of the open project, and the menu then offers Save this moment', async ({
  page,
}) => {
  const calls = await fakePlanet(page, {
    '/create': { success: true, repository: 'Square-spiral' },
  });
  await openWithPlanet(page);

  await trackProject(page, 'Square spiral');
  await signInWhenAsked(page);

  await expect(
    notification(page, 'Tracking started. Every moment you save is kept.'),
  ).toBeVisible();
  expect(calls.find((call) => call.path === '/create')).toMatchObject({
    body: { repoName: 'Square-spiral', projectName: 'Square spiral' },
    authorization: 'Bearer token-1',
  });
  const menu = await openPlanetMenu(page);
  await expect(menu.getByText('My project: Square spiral')).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Save this moment…' })).toBeVisible();
});

test('Remix makes a copy that is mine and credits the original in Time travel', async ({
  page,
}) => {
  await fakePlanet(page, { '/fork': { repoName: 'fork-rain', projectData: '' } });
  await openWithPlanet(page);
  const planet = await explorePlanet(page);

  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page
    .getByRole('dialog', { name: 'Rain song' })
    .getByRole('button', { name: 'Remix', exact: true })
    .click();
  await signInWhenAsked(page);
  await planet.getByRole('button', { name: 'My projects' }).click();

  await expect(planet.getByText('Remixed from “Rain song”')).toBeVisible();
});

test("someone else's project opened in place of a tracked one is not tracked, so it can not go to my repo", async ({
  page,
}) => {
  const save = readFileSync(FRERE_JACQUES).toString('base64');
  await fakePlanet(page, {
    '/create': { success: true, repository: 'Square-spiral' },
    '/getProjectData': { content: save },
  });
  await openWithPlanet(page);
  await trackProject(page, 'Square spiral');
  await signInWhenAsked(page);
  const planet = await explorePlanet(page);

  await openRainSong(page, planet);
  await replaceIfAsked(page, planet);
  await expect(planet).toHaveCount(0);

  const menu = await openPlanetMenu(page);
  await expect(menu.getByText('Not tracked yet')).toBeVisible();
});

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
