import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { openAppAtPicker, presetPicker, openApp } from './app-page';
import { openPluginsPage } from './settings-page';
import { openFile } from './open-project-page';
import { workspace } from './workspace-page';

const TWO_COUNTERS = new URL('../tests/projects/two-counters.json', import.meta.url);

// Escape closes Settings from any control on its Plugins page.
async function closeSettings(screen: Locator): Promise<void> {
  await screen.page().keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
}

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

test('the picker picks a preset, once per user', async ({ page }) => {
  await openAppAtPicker(page);
  const picker = presetPicker(page);

  await picker.getByRole('radio', { name: 'Starter', exact: true }).click();
  await picker.getByRole('button', { name: 'Start' }).click();
  await expect(picker).toHaveCount(0);
  // The welcome tour opens after the picker; it does not open again after the reload.
  const tour = page.getByRole('dialog', { name: 'Welcome tour' });
  await tour.getByRole('button', { name: 'Close the tour' }).click();
  const screen = await openPluginsPage(page);
  await expect(screen.getByRole('radio', { name: /Starter/ })).toBeChecked();
  await page.reload();
  await expect(workspace(page)).toBeVisible();

  await expect(picker).toHaveCount(0);
  const screenAfterReload = await openPluginsPage(page);
  await expect(screenAfterReload.getByRole('radio', { name: /Starter/ })).toBeChecked();
});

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

test('a plugin switch turns off by mouse and on by keyboard, keeps Settings open and the focus, and Escape then closes it', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsPage(page);
  const drums = screen.getByRole('switch', { name: 'Drums' });
  await flipSwitch(screen, 'Drums');
  await expect(drums).toBeFocused();

  await page.keyboard.press('Space');

  await expect(drums).toBeChecked();
  await expect(drums).toBeFocused();
  await closeSettings(screen);
});

test('Opening a project that uses a plugin that is off offers to turn it on', async ({ page }) => {
  await openApp(page);
  const screen = await openPluginsPage(page);
  await screen.getByRole('radio', { name: /Art/ }).click();
  await expect(screen.getByRole('switch', { name: 'Drums' })).not.toBeChecked();
  await closeSettings(screen);
  // Drums is in the catalog but off; robot is in no catalog, so it is never offered.
  const projectText = readFileSync(TWO_COUNTERS, 'utf8').replace(
    '"plugins": [{ "name": "logic", "version": 1 }]',
    '"plugins": [{ "name": "logic", "version": 1 }, { "name": "drums", "version": 1 }, { "name": "robot", "version": 1 }]',
  );

  await openFile(page, {
    name: 'drums.json',
    mimeType: 'application/json',
    buffer: Buffer.from(projectText),
  });
  const offer = page.getByRole('alertdialog', {
    name: 'Turn on plugins?',
    description: 'This project uses Drums. Turn on now?',
  });
  await offer.getByRole('button', { name: 'Turn on' }).click();

  await expect(offer).toHaveCount(0);
  const screenAgain = await openPluginsPage(page);
  await expect(screenAgain.getByRole('switch', { name: 'Drums' })).toBeChecked();
});

test('Turn all on and Turn all off flip every plugin, and Reset to preset brings the preset back', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsPage(page);

  await screen.getByRole('button', { name: 'Turn all on' }).click();
  await expect(screen.getByRole('switch', { checked: false })).toHaveCount(0);

  await screen.getByRole('button', { name: 'Turn all off' }).click();
  await expect(screen.getByRole('switch', { checked: true })).toHaveCount(0);

  await screen.getByRole('button', { name: 'Reset to preset' }).click();
  await expect(screen.getByRole('switch', { name: 'Logic', exact: true })).toBeChecked();
});
