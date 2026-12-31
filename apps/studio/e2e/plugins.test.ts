import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { openApp } from './app-page';
import { openPluginsPage } from './settings-page';

// Clicks a switch, and answers Yes to any question it asks.
async function pressSwitch(screen: Locator, name: string): Promise<void> {
  await screen.getByRole('switch', { name, exact: true }).click();
  const question = screen.page().getByRole('alertdialog');
  if ((await question.count()) > 0) {
    await question.getByRole('button', { name: /^Turn (on|off)$/ }).click();
  }
}

// Presses a switch and waits for the rebuild to show it flipped.
async function flipSwitch(screen: Locator, name: string): Promise<void> {
  const pluginSwitch = screen.getByRole('switch', { name, exact: true });
  const wasOn = await pluginSwitch.isChecked();
  await pressSwitch(screen, name);
  await expect(pluginSwitch).toBeChecked({ checked: !wasOn });
}

test('every plugin turns off and on in Settings › Blocks and tools without a reload of the page', async ({
  page,
}) => {
  // Loading every plugin takes a busy computer more than the usual 30 seconds.
  test.slow();
  await openApp(page);
  // A mark on the page itself: a reload would wipe it, a rebuild keeps it.
  await page.evaluate(() => Reflect.set(window, 'rbsSamePage', true));
  const screen = await openPluginsPage(page);
  const names = await screen.locator('.rbs-plugin-name').allInnerTexts();
  expect(names.length).toBeGreaterThan(0);

  for (const name of names) {
    await flipSwitch(screen, name);
    await flipSwitch(screen, name);
  }

  expect(await page.evaluate(() => Reflect.get(window, 'rbsSamePage') === true)).toBe(true);
});
