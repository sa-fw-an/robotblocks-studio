import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { openTour } from './help-page';
import { openPluginsPage, openSettings } from './settings-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { openToolsList } from './tool-page';
import { touchSwipe } from './pointer-page';
import {
  PHONES,
  PROJECT_DIALOGS,
  controlsOffScreen,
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
// A full-screen dialog's side gutter, at the least.
const DIALOG_GUTTER_PX = 16;

async function expectEveryDialogFits(page: Page): Promise<void> {
  expect(await sidewaysOverflow(page)).toBe(0);
  expect(await dialogsThatDontFit(page)).toEqual([]);
}

async function openDialog(page: Page, action: string, title: string): Promise<Locator> {
  await chooseFromProjectMenu(page, action);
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

    test('every dialog the project menu opens fills the screen, with every control on it', async ({
      page,
    }) => {
      for (const { action, title } of PROJECT_DIALOGS) {
        const dialog = await openDialog(page, action, title);
        await expect.poll(() => roundedBox(dialog)).toEqual({ x: 0, y: 0, ...page.viewportSize() });
        await expectEveryDialogFits(page);
        expect(await controlsOffScreen(page)).toEqual([]);
        await dialog.press('Escape');
        await expect(dialog).toHaveCount(0);
      }
    });

    test('Settings, a tool sheet and the tour fit the screen', async ({ page }) => {
      const settings = await openSettings(page);
      await expect(settings).toBeVisible();
      await expectEveryDialogFits(page);
      await page.keyboard.press('Escape');

      await openTour(page);
      await expect(page.getByRole('dialog', { name: 'Welcome tour' })).toBeVisible();
      await expectEveryDialogFits(page);
      await page.getByRole('button', { name: 'Close the tour' }).click();

      // On a phone the tools list sits in the Tools tab, under the status items.
      const tools = await openToolsList(page);
      await tools.locator('.rbs-tools-group-list').getByRole('button').first().click();
      await expect(page.locator('.rbs-tool-window')).toBeVisible();
      await expectEveryDialogFits(page);
    });
  });

  test.describe(`${size.name} phone, ${size.width} × ${size.height}, touched: sides`, () => {
    useTouchedPhone(size);

    test('The Examples cards keep even gutters on both sides', async ({ page }) => {
      const dialog = await openDialog(page, 'Examples…', 'Examples');

      const gaps = await sideGaps(dialog, dialog.getByRole('list').first());

      expect(gaps.start).toBeGreaterThanOrEqual(DIALOG_GUTTER_PX);
      expect(gaps.end).toBe(gaps.start);
    });

    test('Swiping sideways on Settings › Blocks and tools keeps its title and search box inside the gutter', async ({
      page,
    }) => {
      const dialog = await openPluginsPage(page);
      await expect(dialog).toHaveCSS('opacity', '1');
      const title = dialog.getByRole('heading', { name: 'Blocks and tools', exact: true });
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
