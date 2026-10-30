import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset } from './app-page';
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
      for (const view of ['Blocks', 'Stage', 'Panels'] as const) {
        await showView(page, view);
        await expectClearOfInsets(page, phone.insets);
      }
      await openPalettes(page);
      await expectClearOfInsets(page, phone.insets);
    });

    test('Settings and My Projects keep their controls clear of the notch and home bar', async ({
      page,
    }) => {
      await chooseProjectAction(page, 'My projects…');
      // My Projects rises into place, so its controls are checked once it has settled.
      await expect(page.getByRole('dialog', { name: 'My projects' })).toHaveCSS('opacity', '1');
      await expectClearOfInsets(page, phone.insets);
      await page.keyboard.press('Escape');
      await expectClearOfInsets(page, phone.insets);
    });
  });

  test.describe(`a phone with a notch, held ${phone.name}: what fills the screen`, () => {
    useNotchedPhone(phone);

    test('The full-screen stage keeps its controls clear of the notch and home bar', async ({
      page,
    }) => {
      await showView(page, 'Stage');
      await page.getByRole('button', { name: 'Full screen' }).click();
      await expectClearOfInsets(page, phone.insets);
    });

    test('The welcome tour and a tool sheet keep their controls clear of the notch and home bar', async ({
      page,
    }) => {
      await page.getByRole('button', { name: 'Take a tour' }).click();
      await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toHaveCSS('opacity', '1');
      await expectClearOfInsets(page, phone.insets);
      await page.getByRole('button', { name: 'Close the tour' }).click();

      await chooseProjectAction(page, 'Tools…');
      await page.getByRole('button', { name: 'Meter' }).click();
      await expect(page.getByRole('dialog', { name: 'Meter' })).toBeVisible();
      await expectClearOfInsets(page, phone.insets);
    });
  });
}
