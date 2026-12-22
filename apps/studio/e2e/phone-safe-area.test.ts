import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openTour } from './help-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { showTool } from './tool-page';
import { controlsOffScreen, openPalettes, setSafeAreaInsets, showView } from './phone-page';
import type { SafeAreaInsets } from './phone-page';

// An iPhone's notch and home bar, upright and held sideways, in CSS pixels.
const PHONES_WITH_NOTCH = [
  {
    name: 'upright',
    viewport: { width: 390, height: 844 },
    insets: { top: 47, right: 0, bottom: 34, left: 0 },
  },
  {
    name: 'sideways',
    viewport: { width: 844, height: 390 },
    insets: { top: 0, right: 47, bottom: 21, left: 47 },
  },
];

async function expectClearOfInsets(page: Page, insets: SafeAreaInsets): Promise<void> {
  expect(await controlsOffScreen(page, insets)).toEqual([]);
}

// Each test opens the app with every plugin on, on a phone that reports its insets.
function useNotchedPhone(phone: (typeof PHONES_WITH_NOTCH)[number]): void {
  test.use({ viewport: phone.viewport, hasTouch: true, isMobile: true });
  test.beforeEach(async ({ page }) => {
    await setSafeAreaInsets(page, phone.insets);
    await openApp(page);
    await pickPreset(page, 'Studio');
  });
}

for (const phone of PHONES_WITH_NOTCH) {
  test.describe(`a phone with a notch, held ${phone.name}: the window`, () => {
    useNotchedPhone(phone);

    test('Every view and the palette drawer keep their controls clear of the notch and home bar', async ({
      page,
    }) => {
      for (const view of ['Blocks', 'Stage', 'Tools'] as const) {
        await showView(page, view);
        await expectClearOfInsets(page, phone.insets);
      }
      await openPalettes(page);
      await expectClearOfInsets(page, phone.insets);
    });

    test('Settings and My Projects keep their controls clear of the notch and home bar', async ({
      page,
    }) => {
      await chooseFromProjectMenu(page, 'Open…');
      // My Projects rises into place, so its controls are checked once it has settled.
      await expect(page.getByRole('dialog', { name: 'My projects' })).toHaveCSS('opacity', '1');
      await expectClearOfInsets(page, phone.insets);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Settings' })).toHaveCSS('opacity', '1');
      await expectClearOfInsets(page, phone.insets);
    });
  });

  test.describe(`a phone with a notch, held ${phone.name}: what fills the screen`, () => {
    useNotchedPhone(phone);

    test('The full-screen stage keeps its controls clear of the notch and home bar', async ({
      page,
    }) => {
      await showView(page, 'Stage');
      await page.getByRole('button', { name: 'Maximize the stage' }).click();
      await expectClearOfInsets(page, phone.insets);
    });

    test('The welcome tour and a tool sheet keep their controls clear of the notch and home bar', async ({
      page,
    }) => {
      await openTour(page);
      await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toHaveCSS('opacity', '1');
      await expectClearOfInsets(page, phone.insets);
      await page.getByRole('button', { name: 'Close the tour' }).click();

      await showTool(page, 'Meter');
      await expectClearOfInsets(page, phone.insets);
    });
  });
}
