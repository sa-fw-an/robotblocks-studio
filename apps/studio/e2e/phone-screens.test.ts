import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import {
  PHONES,
  bottomBar,
  controlsOffScreen,
  overlappingToolbarParts,
  roundedBox,
  sidewaysOverflow,
  smallControls,
  smallTextBoxes,
} from './phone-page';

const SIDEWAYS = { name: 'sideways', width: 844, height: 390 };
// A picked Settings page's heading sits just under the Settings header, not below the section list.
const PAGE_TOP_MOST_PX = 160;
// Sideways, the bottom bar is one 44 px touch target and its top line.
const SHORT_BAR_MOST_PX = 46;
// The side padding of a dialog that fills a phone's screen.
const DIALOG_GUTTER_PX = 16;
// The toolbar's title keeps this gap from the screen's edge.
const EDGE_GAP_PX = 8;
// The dialogs Settings › Project opens; each fills a phone's screen (09 §4).
const PROJECT_DIALOGS = [
  { action: 'Examples…', title: 'Examples' },
  { action: 'Export…', title: 'Export' },
  { action: 'Tools…', title: 'Tools' },
  { action: 'Save as preset…', title: 'Save as preset' },
  { action: 'Open preset…', title: 'Open preset' },
  { action: 'Keyboard shortcuts', title: 'Keyboard shortcuts' },
];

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
  for (const textBox of await dialog.getByRole('textbox').all()) {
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
      const sections = page.locator('.rbs-settings-sections').getByRole('button');

      for (const section of await sections.all()) {
        await section.click();
        await expectFits(page);
      }
    });

    test('Picking a Settings section shows its page at the top of the screen', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);

      await page.getByRole('button', { name: 'Look and size' }).click();

      // The page slides up into place first, so the check waits for it to settle.
      const heading = page.getByRole('heading', { name: 'Look and size' });
      await expect.poll(async () => (await roundedBox(heading)).y).toBeLessThan(PAGE_TOP_MOST_PX);
      expect((await roundedBox(heading)).y).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe(`${phone.name} phone, ${phone.width} × ${phone.height}: dialogs`, () => {
    test.use({ viewport: phone, hasTouch: true, isMobile: true });

    test('The Plugins and presets screen fills the screen and fits', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);
      await page.getByRole('button', { name: 'Plugins and presets…' }).click();

      await expectFillsScreen(page, 'Plugins and presets');
      await expectFits(page);
    });

    test('Every dialog Settings › Project opens fills the screen', async ({ page }) => {
      await openStudio(page);
      await openSettings(page);

      for (const { action, title } of PROJECT_DIALOGS) {
        await page.getByRole('button', { name: action }).click();
        await expectFillsScreen(page, title);
        expect(await sidewaysOverflow(page)).toBe(0);
        expect(await controlsOffScreen(page)).toEqual([]);
        await expectTextBoxesInsideGutter(page, title);
        await page.keyboard.press('Escape');
      }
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
