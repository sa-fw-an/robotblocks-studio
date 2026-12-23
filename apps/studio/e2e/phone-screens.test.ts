import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import {
  PHONES,
  PROJECT_DIALOGS,
  bottomBar,
  controlsOffScreen,
  overlappingToolbarParts,
  roundedBox,
  sidewaysOverflow,
  smallControls,
  smallTextBoxes,
} from './phone-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { chooseSettingsSection } from './settings-page';

const SIDEWAYS = { name: 'sideways', width: 844, height: 390 };
// A picked Settings page's heading sits under the header, the search box and the sections' dropdown.
const PAGE_TOP_MOST_PX = 240;
// Sideways, the bottom bar is one 44 px touch target and its top line.
const SHORT_BAR_MOST_PX = 46;
// The side padding of a dialog that fills a phone's screen.
const DIALOG_GUTTER_PX = 16;
// The toolbar's title keeps this gap from the screen's edge.
const EDGE_GAP_PX = 8;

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
  expect(await smallTextBoxes(page)).toEqual([]);
}

async function expectFillsScreen(page: Page, title: string): Promise<void> {
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  await expect(dialog).toBeVisible();
  // It rises into place first, so the check waits for the rise to end.
  await expect.poll(() => roundedBox(dialog)).toEqual({ x: 0, y: 0, ...page.viewportSize() });
}

// A dialog's text boxes keep its side gutter, so none runs to the screen's edge.
async function expectTextBoxesInsideGutter(page: Page, title: string): Promise<void> {
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  const screenWidth = page.viewportSize()?.width ?? 0;
  const textBoxes = dialog.locator('input[type="search"], input[type="text"]');
  await expect(textBoxes.first()).toBeVisible();
  for (const textBox of await textBoxes.all()) {
    const box = await roundedBox(textBox);
    expect(box.x + box.width).toBeLessThanOrEqual(screenWidth - DIALOG_GUTTER_PX);
  }
}

for (const phone of [...PHONES, SIDEWAYS]) {
  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}: toolbar and Settings`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('Nothing in the toolbar lies over anything else, with every plugin on', async ({
      page,
    }) => {
      await openStudio(page);

      expect(await overlappingToolbarParts(page)).toEqual([]);
      expect((await roundedBox(page.locator('.rbs-title'))).x).toBeGreaterThanOrEqual(EDGE_GAP_PX);
      expect(await smallControls(page)).toEqual([]);
    });

    test('Every Settings section fits, with every control at least 44 px', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);
      const settings = page.getByRole('dialog', { name: 'Settings' });
      const names = await page.locator('.rbs-settings-sections button').allTextContents();

      for (const name of names) {
        await chooseSettingsSection(settings, name);
        await expectFits(page);
      }
    });

    test('Picking a Settings section shows its page at the top of the screen', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);

      await chooseSettingsSection(page.getByRole('dialog', { name: 'Settings' }), 'Look and size');

      // The page slides up into place first, so the check waits for it to settle.
      const heading = page.getByRole('heading', { name: 'Look and size' });
      await expect.poll(async () => (await roundedBox(heading)).y).toBeLessThan(PAGE_TOP_MOST_PX);
      expect((await roundedBox(heading)).y).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}: dialogs`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('Settings › Blocks and tools fills the screen, fits, and scrolls to its last switch', async ({
      page,
    }) => {
      await openStudio(page);
      await openSettings(page);
      await chooseSettingsSection(
        page.getByRole('dialog', { name: 'Settings' }),
        'Blocks and tools',
      );

      await expectFillsScreen(page, 'Settings');
      await expectFits(page);
      const lastSwitch = page.getByRole('switch').last();
      await lastSwitch.scrollIntoViewIfNeeded();
      await expect(lastSwitch).toBeInViewport();
    });

    test('Every dialog the project menu opens fills the screen', async ({ page }) => {
      await openStudio(page);

      for (const { action, title } of PROJECT_DIALOGS) {
        await chooseFromProjectMenu(page, action);
        await expectFillsScreen(page, title);
        expect(await sidewaysOverflow(page)).toBe(0);
        expect(await controlsOffScreen(page)).toEqual([]);
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: title, exact: true })).toHaveCount(0);
      }
    });

    test("The Examples search box stays clear of the screen's edge", async ({ page }) => {
      await openStudio(page);
      await chooseFromProjectMenu(page, 'Examples…');

      await expectTextBoxesInsideGutter(page, 'Examples');
    });
  });
}

// The tails of letters may reach a pixel under the last line; a cut line hides far more.
const LEAST_CUT_PX = 5;

for (const phone of PHONES) {
  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}: project title`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test("An example's two-word title shows whole in the toolbar", async ({ page }) => {
      await openStudio(page);
      await chooseFromProjectMenu(page, 'Examples…');
      const examples = page.getByRole('dialog', { name: 'Examples' });
      await examples.getByRole('button', { name: 'Frere Jacques', exact: true }).click();

      const words = page.locator('.rbs-title-words');
      await expect(words).toHaveText('Frere Jacques');
      const hidden = await words.evaluate((title) => title.scrollHeight - title.clientHeight);
      expect(hidden).toBeLessThan(LEAST_CUT_PX);
    });
  });
}

test.describe('phone held sideways, 844 × 390: room for the blocks', () => {
  test.use({ viewport: SIDEWAYS, hasTouch: true, isMobile: true });

  test('The run controls share the toolbar row, and the bottom bar is one touch target high', async ({
    page,
  }) => {
    await openStudio(page);

    const play = await roundedBox(page.getByRole('button', { name: 'Play', exact: true }));
    const settings = await roundedBox(page.getByRole('button', { name: 'Settings', exact: true }));
    expect(play.y).toBe(settings.y);
    expect((await roundedBox(bottomBar(page))).height).toBeLessThanOrEqual(SHORT_BAR_MOST_PX);
  });
});
