import { expect, test } from '@playwright/test';
import { notification } from './notification-page';
import {
  fakePlanet,
  openPlanetMenu,
  openWithPlanet,
  planetPage,
  signInWhenAsked,
  trackProject,
} from './planet-page';

test('offline, a tracked project waits as a draft, and is made on Planet once back online and signed in', async ({
  page,
  context,
}) => {
  const calls = await fakePlanet(page, {
    '/create': { success: true, repository: 'Bus-song' },
    '/commitHistory': [],
  });
  await openWithPlanet(page);
  await context.setOffline(true);

  await trackProject(page, 'Bus song');
  await expect(
    notification(page, 'You are offline. Tracking starts when you are back online.'),
  ).toBeVisible();
  const menu = await openPlanetMenu(page);
  await expect(menu.getByText('Waits to go online')).toBeVisible();
  await menu.press('Escape');
  expect(calls.some((call) => call.path === '/create')).toBe(false);

  await context.setOffline(false);
  const needsSignIn = notification(page, 'Sign in to send what you saved offline to Planet.');
  await needsSignIn.getByRole('button', { name: 'Sign in' }).click();
  await signInWhenAsked(page);

  await expect(notification(page, 'Your saves from offline are on Planet now.')).toBeVisible();
  expect(calls.find((call) => call.path === '/create')?.body).toMatchObject({
    repoName: 'Bus-song',
  });
  const again = await openPlanetMenu(page);
  await again.getByRole('menuitem', { name: 'My projects' }).click();
  await expect((await planetPage(page)).getByText('Hidden', { exact: true })).toBeVisible();
});
