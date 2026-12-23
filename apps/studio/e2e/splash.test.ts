import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import darkTheme from '../../../base/app/src/themes/dark.json' with { type: 'json' };
import lightTheme from '../../../base/app/src/themes/light.json' with { type: 'json' };
import { openApp } from './app-page';

test.use({ serviceWorkers: 'block' });

// Keeps every script file from arriving, so only the page itself is drawn.
async function openWithoutCode(page: Page): Promise<void> {
  await page.route(/\.js$/, (route) => route.abort());
  await page.goto('/');
}

async function chooseThemeBefore(page: Page, choice: string): Promise<void> {
  await page.addInitScript((stored) => {
    localStorage.setItem('robotblocks-theme-choice', stored);
  }, choice);
}

async function splashColor(page: Page): Promise<string> {
  const color = await page
    .locator('.rbs-splash')
    .evaluate((splash) => getComputedStyle(splash).getPropertyValue('--rbs-first-bg'));
  return color.trim().toUpperCase();
}

test('before the code arrives, the page shows the logo and name', async ({ page }) => {
  await openWithoutCode(page);

  await expect(page.getByText('RobotBlocks Studio')).toBeVisible();
  await expect(page.locator('.rbs-splash-logo')).toBeVisible();
});

test("the logo's note moves while the app loads, and stays still for people who want less motion", async ({
  page,
}) => {
  await openWithoutCode(page);
  const animation = () =>
    page.locator('.rbs-splash-note').evaluate((note) => getComputedStyle(note).animationName);

  expect(await animation()).toBe('rbs-splash-sway');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await animation()).toBe('none');
});

test("the splash's words have the window's font from the start", async ({ page }) => {
  const fontOf = (selector: string) =>
    page.locator(selector).evaluate((part) => getComputedStyle(part).fontFamily);
  await openWithoutCode(page);
  const splashFont = await fontOf('.rbs-splash');

  await page.unroute(/\.js$/);
  await openApp(page);

  expect(splashFont).toBe(await fontOf('.rbs-window'));
});

test('the app takes the place of the splash', async ({ page }) => {
  await openApp(page);

  await expect(page.locator('.rbs-splash')).toHaveCount(0);
});

test('a first visit on a dark device has a light splash, since the app starts in Light', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });

  await openWithoutCode(page);

  expect(await splashColor(page)).toBe(lightTheme.ui.bg);
});

test('the splash follows the theme chosen on the last visit', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await chooseThemeBefore(page, 'dark');

  await openWithoutCode(page);

  expect(await splashColor(page)).toBe(darkTheme.ui.bg);
});

test('with "Follow system" the splash follows the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await chooseThemeBefore(page, 'system');

  await openWithoutCode(page);

  expect(await splashColor(page)).toBe(darkTheme.ui.bg);
});
