import { expect, test } from '@playwright/test';
import { openApp } from './app-page';
import { notification } from './notification-page';
import { fakePlanet } from './planet-page';

test('a link to a project that is not shared says so, even with Planet turned off here', async ({
  page,
}) => {
  await fakePlanet(page);
  await page.route('**/api/github/getProjectData?**', (route) =>
    route.fulfill({ status: 404, json: { error: 'not-shared' } }),
  );
  await openApp(page);

  await page.goto('/?id=taken-back');

  const words = "This project isn't shared on Planet, so only its maker can open it.";
  await expect(notification(page, words)).toBeVisible();
});
