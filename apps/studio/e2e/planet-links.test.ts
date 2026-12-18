import { expect, test } from '@playwright/test';
import { closeHome } from './app-page';
import { notification } from './notification-page';
import { fakePlanet, openWithPlanet } from './planet-page';

// Every Planet route is answered in the page, so these tests never call a real server.

test('a link to a project Planet no longer has says so, and leaves the address', async ({
  page,
}) => {
  const calls = await fakePlanet(page);
  await openWithPlanet(page);

  await page.goto('/?id=gone&run=true');
  await closeHome(page);

  await expect(notification(page, 'That project is not on Planet any more.')).toBeVisible();
  expect(calls.map((call) => call.path)).toContain('/getProjectData');
  expect(new URL(page.url()).search).toBe('');
  await expect(page.getByText('Press Play to hear this project.')).toHaveCount(0);
});
