import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset, touchSwipe } from './app-page';
import {
  PHONES,
  PROJECT_DIALOGS,
  dialogsThatDontFit,
  roundedBox,
  sidewaysOverflow,
} from './phone-page';

// A real phone draws each CSS pixel with three screen pixels, and is touched, not clicked.
const TOUCH_PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 3 };
const SIZES = [
  ...PHONES,
  { name: 'small iPhone-size', width: 375, height: 667 },
  { name: 'sideways', width: 844, height: 390 },
];
// Every dialog Settings › Project opens, the two drawn outside the window too.
const EVERY_PROJECT_DIALOG = [
  ...PROJECT_DIALOGS,
  { action: 'Plugins and presets…', title: 'Plugins and presets' },
  { action: 'My projects…', title: 'My Projects' },
];
// A full-screen dialog's side gutter, at the least.
const DIALOG_GUTTER_PX = 16;

async function expectEveryDialogFits(page: Page): Promise<void> {
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await dialogsThatDontFit(page)).toEqual([]);
}

// Some dialogs close Settings as they open, and some leave it open behind them.
async function closeSettingsIfOpen(page: Page): Promise<void> {
  const settings = page.getByRole('dialog', { name: 'Settings' });
  if (await settings.isVisible()) await page.getByRole('button', { name: 'Close settings' }).tap();
  await expect(settings).toHaveCount(0);
}

async function openDialog(page: Page, action: string, title: string): Promise<Locator> {
  await chooseProjectAction(page, action);
  const dialog = page.getByRole('dialog', { name: title, exact: true });
  // It rises into place first, so the checks wait for it to settle.
  await expect(dialog).toHaveCSS('opacity', '1');
  return dialog;
}

// Gaps from the dialog's left and right edges to the box, to the nearest px.
async function sideGaps(dialog: Locator, box: Locator): Promise<{ start: number; end: number }> {
  const outer = await roundedBox(dialog);
  const inner = await roundedBox(box);
  return { start: inner.x - outer.x, end: outer.x + outer.width - (inner.x + inner.width) };
}

// Each test opens the app with every plugin on, on a phone that is touched.
function useTouchedPhone(size: (typeof SIZES)[number]): void {
  test.use({ viewport: size, ...TOUCH_PHONE });
  test.beforeEach(async ({ page }) => {
    await openApp(page);
    await pickPreset(page, 'Studio');
  });
}

for (const size of SIZES) {
  test.describe(`${size.name} phone, ${size.width} × ${size.height}, touched: fitting`, () => {
    useTouchedPhone(size);

    test('Every dialog Settings › Project opens fits the screen and never scrolls sideways', async ({
      page,
    }) => {
      for (const { action, title } of EVERY_PROJECT_DIALOG) {
        const dialog = await openDialog(page, action, title);
        await expectEveryDialogFits(page);
        await dialog.press('Escape');
        await expect(dialog).toHaveCount(0);
        await closeSettingsIfOpen(page);
      }
    });

    test('Settings, a tool sheet and the tour fit the screen', async ({ page }) => {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      await expectEveryDialogFits(page);
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Take a tour' }).click();
      await expectEveryDialogFits(page);
      await page.getByRole('button', { name: 'Close the tour' }).click();

      const tools = await openDialog(page, 'Tools…', 'Tools');
      await tools.getByRole('listitem').first().getByRole('button').click();
      await expectEveryDialogFits(page);
    });
  });

  test.describe(`${size.name} phone, ${size.width} × ${size.height}, touched: sides`, () => {
    useTouchedPhone(size);

    test('The Examples rows keep even gutters on both sides', async ({ page }) => {
      const dialog = await openDialog(page, 'Examples…', 'Examples');

      const gaps = await sideGaps(dialog, dialog.getByRole('listitem').first().getByRole('button'));

      expect(gaps.start).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
      expect(gaps.end).toBe(gaps.start);
    });

    test('Swiping sideways on Plugins and presets keeps its title and search box inside the gutter', async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== 'chromium', 'Raw touches are sent through Chromium only');
      const dialog = await openDialog(page, 'Plugins and presets…', 'Plugins and presets');
      const title = dialog.getByRole('heading', { name: 'Plugins and presets' });
      const search = dialog.getByRole('searchbox', { name: 'Find a plugin' });
      const middle = await roundedBox(search);

      const touches = await page.context().newCDPSession(page);
      const y = middle.y + middle.height / 2;
      await touchSwipe(touches, { x: size.width - 40, y }, { x: 40, y });

      expect((await sideGaps(dialog, title)).start).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
      expect((await sideGaps(dialog, search)).start).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
    });
  });
}
