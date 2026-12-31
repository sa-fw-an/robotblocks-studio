import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import darkTheme from '../../../base/app/src/themes/dark.json' with { type: 'json' };
import lightTheme from '../../../base/app/src/themes/light.json' with { type: 'json' };

test.use({ serviceWorkers: 'block' });

// Keeps every script file from arriving, so only the page itself is drawn.
async function openWithoutCode(page: Page): Promise<void> {
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto('/');
}

async function splashColor(page: Page): Promise<string> {
  const color = await page
    .locator('.rbs-splash')
    .evaluate((splash) => getComputedStyle(splash).getPropertyValue('--rbs-first-bg'));
  return color.trim().toUpperCase();
}

// Stored as a visit before this one would have, then the page loads again.
async function reopenWithTheme(page: Page, choice: string): Promise<void> {
  await page.evaluate((stored) => {
    localStorage.setItem('robotblocks-theme-choice', stored);
  }, choice);
  await page.reload();
}

test('before the code arrives, the page shows the logo and name in the theme the app will open with', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openWithoutCode(page);
  await expect(page.getByText('RobotBlocks Studio')).toBeVisible();
  await expect(page.locator('.rbs-splash-logo')).toBeVisible();
  // The app starts in Light, also on a dark device.
  expect(await splashColor(page), 'a first visit').toBe(lightTheme.ui.bg);

  await reopenWithTheme(page, 'system');
  expect(await splashColor(page), 'Follow system').toBe(darkTheme.ui.bg);

  await page.emulateMedia({ colorScheme: 'light' });
  await reopenWithTheme(page, 'dark');
  expect(await splashColor(page), 'Dark chosen').toBe(darkTheme.ui.bg);
});
