import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, waitForStillPage } from './app-page';
import { controlsOffScreen, dialogsThatDontFit, overlappingToolbarParts } from './phone-page';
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

for (const language of LANGUAGES) {
  test(`${language}: with extra large text every toolbar button can be reached`, async ({
    page,
  }) => {
    await openWithBigText(page, language);

    for (const size of SIZES) {
      await page.setViewportSize(size);
      // The toolbar moves what doesn't fit into More just after the size changes.
      await expect.poll(() => controlsOffScreen(page), `${size.width} px`).toEqual([]);
      expect(await overlappingToolbarParts(page), `${size.width} px`).toEqual([]);
    }
  });

  test(`${language}: with extra large text the words beside Play cover no button`, async ({
    page,
  }) => {
    await openWithBigText(page, language);
    await page.setViewportSize({ width: 1024, height: 768 });

    await page.locator('.rbs-play').click();

    await expect(page.locator('.rbs-run-hint')).toBeVisible();
    await expect.poll(() => overlappingToolbarParts(page)).toEqual([]);
  });

  test(`${language}: with extra large text the project menu stays on a phone's screen`, async ({
    page,
  }) => {
    await openWithBigText(page, language);
    await page.setViewportSize({ width: 360, height: 740 });

    await page.locator('.rbs-title-name').click();
    await waitForStillPage(page);

    expect(await dialogsThatDontFit(page)).toEqual([]);
  });

  test(`${language}: with extra large text Home is no wider than the narrowest phone`, async ({
    page,
  }) => {
    await openWithBigText(page, language);
    await page.setViewportSize({ width: 320, height: 640 });

    await page.locator('.rbs-home-button').click();

    const homePage = page.locator('.rbs-home');
    await expect(homePage).toBeVisible();
    expect(await homePage.evaluate((home) => home.scrollWidth - home.clientWidth)).toBe(0);
  });

  test(`${language}: on a tablet the run buttons clear the full screen stage's header`, async ({
    page,
  }) => {
    await openWithBigText(page, language);
    await page.setViewportSize({ width: 768, height: 1024 });

    await page.locator('[data-card-button="maximize"]').click();
    await waitForStillPage(page);

    const header = await page.locator('.rbs-stage-card .rbs-card-header').boundingBox();
    const run = await page.locator('.rbs-run').boundingBox();
    expect(run?.y).toBeGreaterThan((header?.y ?? 0) + (header?.height ?? 0));
  });
}
