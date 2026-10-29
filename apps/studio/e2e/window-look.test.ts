import { expect, test } from '@playwright/test';
import { openApp } from './app-page';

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
