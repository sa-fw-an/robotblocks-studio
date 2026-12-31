import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { closeHome, openApp, waitForStillPage } from './app-page';
import { controlsOffScreen, dialogsThatDontFit, overlappingToolbarParts } from './phone-page';
import { boxOf } from './pointer-page';
import { chooseLanguage, chooseSettingsSection, openSettings } from './settings-page';

// The narrowest phone, a common one, a phone held sideways, and a tablet.
const SIZES = [
  { width: 320, height: 640 },
  { width: 360, height: 740 },
  { width: 640, height: 360 },
  { width: 768, height: 1024 },
];
// Two languages with long words.
const LANGUAGES = ['de', 'ta'];

async function openWithBigText(page: Page, language: string): Promise<void> {
  await openApp(page);
  const settings = await openSettings(page);
  await chooseSettingsSection(settings, 'Look and size');
  const textSize = settings.getByRole('group', { name: 'Text size' });
  await textSize.getByText('Extra large', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(settings).toHaveCount(0);
  await chooseLanguage(page, language);
}

async function checkToolbarReach(page: Page): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    // The toolbar moves what doesn't fit into More just after the size changes.
    await expect.poll(() => controlsOffScreen(page), `${size.width} px`).toEqual([]);
    expect(await overlappingToolbarParts(page), `${size.width} px`).toEqual([]);
  }
}

async function checkWordsBesidePlay(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.locator('.rbs-play').click();
  await expect(page.locator('.rbs-run-hint')).toBeVisible();
  await expect.poll(() => overlappingToolbarParts(page)).toEqual([]);
}

async function checkProjectMenu(page: Page): Promise<void> {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.locator('.rbs-title-name').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await waitForStillPage(page);
  expect(await dialogsThatDontFit(page)).toEqual([]);
  await page.keyboard.press('Escape');
}

// The last step on the page, as it leaves the stage full screen.
async function checkFullScreenStage(page: Page): Promise<void> {
  await page.setViewportSize({ width: 768, height: 1024 });
  await closeHome(page);
  await page.locator('[data-card-button="maximize"]').click();
  await waitForStillPage(page);
  const header = await boxOf(page.locator('.rbs-stage-card .rbs-card-header'));
  const run = await boxOf(page.locator('.rbs-run'));
  expect(run.y).toBeGreaterThan(header.y + header.height);
}

async function checkHome(page: Page): Promise<void> {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.locator('.rbs-home-button').click();
  const homePage = page.locator('.rbs-home');
  await expect(homePage).toBeVisible();
  expect(await homePage.evaluate((home) => home.scrollWidth - home.clientWidth)).toBe(0);
}

for (const language of LANGUAGES) {
  test(`${language}: with extra large text the toolbar, project menu and Home still fit`, async ({
    page,
  }) => {
    await openWithBigText(page, language);
    await test.step('every toolbar button can be reached', () => checkToolbarReach(page));
    await test.step('the words beside Play cover no button', () => checkWordsBesidePlay(page));
    await test.step('the project menu stays on screen', () => checkProjectMenu(page));
    await test.step('Home is no wider than the narrowest phone', () => checkHome(page));
    await test.step('the run buttons clear the full screen stage’s header', () =>
      checkFullScreenStage(page));
  });
}
