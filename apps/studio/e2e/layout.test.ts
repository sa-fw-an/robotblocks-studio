import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp } from './app-page';

// The window fills the page exactly: nothing sticks out to make the page scroll (09 §4).
function pageOverflow(page: Page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      sideways: root.scrollWidth - root.clientWidth,
      downwards: root.scrollHeight - root.clientHeight,
    };
  });
}

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('On a phone the app opens in the phone layout, with one bottom bar and nothing sticking out', async ({
    page,
  }) => {
    await openApp(page);

    await expect(page.getByRole('navigation', { name: 'Views' })).toBeVisible();
    expect(await pageOverflow(page)).toEqual({ sideways: 0, downwards: 0 });
  });
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 800, height: 1000 },
]) {
  test.describe(`${viewport.width} px wide`, () => {
    test.use({ viewport });

    test(`at ${viewport.width} × ${viewport.height} the window fits the page with nothing sticking out`, async ({
      page,
    }) => {
      await openApp(page);

      await expect(page.getByRole('navigation', { name: 'Views' })).toHaveCount(0);
      expect(await pageOverflow(page)).toEqual({ sideways: 0, downwards: 0 });
    });
  });
}
