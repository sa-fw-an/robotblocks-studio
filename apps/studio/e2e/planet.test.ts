import { expect, test } from '@playwright/test';
import { notification } from './notification-page';
import {
  fakePlanet,
  openPlanetMenu,
  openWithPlanet,
  planetPage,
  trackProject,
} from './planet-page';

// Every Planet route is answered in the page, so these tests never call GitHub or a real server.

test('Explore lists shared projects, sorts them, and shows one up close with Remix first', async ({
  page,
}) => {
  const calls = await fakePlanet(page);
  await openWithPlanet(page);
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  const planet = await planetPage(page);

  await expect(planet.getByRole('button', { name: /Rain song/ })).toBeVisible();
  await planet.getByRole('button', { name: 'Most liked' }).click();
  await expect.poll(() => calls.at(-1)?.path).toBe('/allRepos');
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
    '/create': { success: true, key: 'k1', repository: 'Square-spiral' },
  });
  await openWithPlanet(page);

  await trackProject(page, 'Square spiral');

  await expect(
    notification(page, 'Tracking started. Every moment you save is kept.'),
  ).toBeVisible();
  expect(calls.find((call) => call.path === '/create')?.body).toMatchObject({
    repoName: 'Square-spiral',
    projectName: 'Square spiral',
  });
  const menu = await openPlanetMenu(page);
  await expect(menu.getByText('My project: Square spiral')).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: 'Save this moment…' })).toBeVisible();
});

test('Remix makes a copy that is mine and credits the original in Time travel', async ({
  page,
}) => {
  await fakePlanet(page, { '/fork': { repoName: 'fork-rain', key: 'k2', projectData: '' } });
  await openWithPlanet(page);
  const menu = await openPlanetMenu(page);
  await menu.getByRole('menuitem', { name: 'Explore Planet' }).click();
  const planet = await planetPage(page);

  await planet.getByRole('button', { name: /Rain song/ }).click();
  await page
    .getByRole('dialog', { name: 'Rain song' })
    .getByRole('button', { name: 'Remix', exact: true })
    .click();
  await planet.getByRole('button', { name: 'My projects' }).click();

  await expect(planet.getByText('Remixed from “Rain song”')).toBeVisible();
});
