import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { boxOf } from './pointer-page';
import { overlaps } from './stack-boxes';

// The window fills the page exactly: nothing sticks out to make the page scroll.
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

// True when the stage card's box and the workspace's trash, Home and zoom buttons meet.
async function cardMeetsButtons(page: Page): Promise<boolean> {
  const card = await boxOf(page.locator('.rbs-stage-card'));
  return overlaps(card, await boxOf(page.locator('.rbs-workspace-buttons')));
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 1366, height: 600 },
  { width: 1024, height: 520 },
  { width: 640, height: 500 },
]) {
  test.describe(`short window, ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport });

    test('the stage card never covers the workspace buttons, in the default preset or in Art', async ({
      page,
    }) => {
      await openApp(page);
      expect(await cardMeetsButtons(page)).toBe(false);

      await pickPreset(page, 'Art');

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
