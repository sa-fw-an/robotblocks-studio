import { expect, test } from '@playwright/test';
import { openApp, pickPreset } from './app-page';

test.use({ viewport: { width: 1280, height: 800 } });

test('Settings scrolls with the same thin, quiet scrollbar as the palette bar', async ({
  page,
}) => {
  await openApp(page);
  const readScrollbar = (selector: string) =>
    page.locator(selector).evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.scrollbarWidth, style.scrollbarColor];
    });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();

  const settingsScrollbar = await readScrollbar('.rbs-settings-page');

  expect(settingsScrollbar).toEqual(await readScrollbar('.rbs-palette-bar'));
  expect(settingsScrollbar[1]).not.toBe('auto');
});

test('a toolbar button with words is as quiet as the icon buttons, not the browser’s raw button', async ({
  page,
}) => {
  await openApp(page);
  await pickPreset(page, 'Studio');
  const settings = page.getByRole('button', { name: 'Settings', exact: true });
  const addFile = page.getByRole('button', { name: 'Add a picture, sound or data file…' });

  const look = (button: typeof settings) =>
    button.evaluate((element) => {
      const style = getComputedStyle(element);
      return [style.borderStyle, style.backgroundColor, style.height, style.borderRadius];
    });

  expect(await look(addFile)).toEqual(await look(settings));
});

test('on a wide window the run tray sits in the middle of the toolbar', async ({ page }) => {
  await openApp(page);
  await pickPreset(page, 'Studio');

  const tray = await page.locator('.rbs-run').boundingBox();

  const middle = (tray?.x ?? 0) + (tray?.width ?? 0) / 2;
  expect(Math.abs(middle - 1280 / 2)).toBeLessThan(1);
});
