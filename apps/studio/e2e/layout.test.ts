import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';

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

// True when the stage card's box and the workspace's trash, Home and zoom buttons meet (09 §3.3).
async function cardMeetsButtons(page: Page): Promise<boolean> {
  const card = await page.locator('.rbs-stage-card').boundingBox();
  const buttons = await page.locator('.rbs-workspace-buttons').boundingBox();
  if (card === null || buttons === null)
    throw new Error('The stage card or the buttons are missing');
  const isApartAcross = card.x + card.width <= buttons.x || buttons.x + buttons.width <= card.x;
  const isApartDown = card.y + card.height <= buttons.y || buttons.y + buttons.height <= card.y;
  return !isApartAcross && !isApartDown;
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 600 },
  { width: 1024, height: 520 },
  { width: 640, height: 500 },
]) {
  test.describe(`short window, ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('the stage card never covers the workspace buttons, with the welcome or without it', async ({
      page,
    }) => {
      await openApp(page);
      await expect(page.getByRole('region', { name: /^Who is using/ })).toBeVisible();
      expect(await cardMeetsButtons(page)).toBe(false);

      await pickPreset(page, 'Skip');

      expect(await cardMeetsButtons(page)).toBe(false);
    });
  });
}

test.describe('a stage card dragged down', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  test('stops above the workspace buttons', async ({ page }) => {
    await openApp(page);
    await pickPreset(page, 'Skip');
    const header = page.locator('.rbs-stage-card .rbs-card-header');
    const start = await header.boundingBox();
    if (start === null) throw new Error('The stage header is missing');

    await page.mouse.move(start.x + 40, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(start.x + 40, 2000, { steps: 5 });
    await page.mouse.up();

    expect(await cardMeetsButtons(page)).toBe(false);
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
