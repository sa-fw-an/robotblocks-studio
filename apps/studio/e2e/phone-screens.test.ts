import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { PHONES, overlappingToolbarParts, smallControls } from './phone-page';

const SIDEWAYS = { name: 'sideways', width: 844, height: 390 };

// The Studio preset has every plugin, so every toolbar button and Settings section shows.
async function openStudio(page: Page): Promise<void> {
  await openApp(page);
  await pickPreset(page, 'Studio');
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
  });
}
