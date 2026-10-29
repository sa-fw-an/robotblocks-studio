import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import {
  PHONES,
  controlsOffScreen,
  overlappingToolbarParts,
  sidewaysOverflow,
  smallControls,
} from './phone-page';

const SIDEWAYS = { name: 'sideways', width: 844, height: 390 };

// The Studio preset has every plugin, so every toolbar button and Settings section shows.
async function openStudio(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Studio');
}

async function openSettings(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
}

async function expectFits(page: Page): Promise<void> {
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await smallControls(page)).toEqual([]);
  expect(await controlsOffScreen(page)).toEqual([]);
}

for (const phone of [...PHONES, SIDEWAYS]) {
  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('Nothing in the toolbar lies over anything else, with every plugin on', async ({
      page,
    }) => {
      await openStudio(page);

      expect(await overlappingToolbarParts(page)).toEqual([]);
      expect(await smallControls(page)).toEqual([]);
    });

    test('Every Settings section fits, with every control at least 44 px', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);
      const sections = page.locator('.rbs-settings-sections').getByRole('button');

      for (const section of await sections.all()) {
        await section.click();
        await expectFits(page);
      }
    });
  });
}
