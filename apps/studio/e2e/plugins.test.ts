import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openAppAtPicker, presetPicker, openApp } from './app-page';
import { openPluginsPage } from './settings-page';
import { openFile } from './open-project-page';
import { openTestProject } from './stage-page';
import { workspace, workspaceBlocks } from './workspace-page';

const TWO_COUNTERS = new URL('../tests/projects/two-counters.json', import.meta.url);
const TWO_COUNTERS_BLOCKS = 11;

// Escape closes Settings from any control on its Plugins page.
async function closeSettings(screen: Locator): Promise<void> {
  await screen.page().keyboard.press('Escape');
  await expect(screen).toHaveCount(0);
}

async function openTwoCounters(page: Page): Promise<void> {
  await openTestProject(page, 'two-counters.json');
  await expect(workspaceBlocks(page)).toHaveCount(TWO_COUNTERS_BLOCKS);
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

test('Settings › Blocks and tools shows What you make and every switch in place, with no second dialog', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsPage(page);

  await expect(screen.getByRole('group', { name: 'What you make' })).toBeVisible();
  await expect(screen.getByRole('searchbox', { name: 'Find a plugin' })).toBeVisible();
  await expect(screen.getByRole('switch', { name: 'Drums' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);
});

test('a switch on the Plugins page keeps Settings open, and Escape then closes it', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsPage(page);

  await flipSwitch(screen, 'Drums');

  await expect(screen).toBeVisible();
  await expect(screen.getByRole('switch', { name: 'Drums' })).toBeFocused();
  await closeSettings(screen);
});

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

test('Every plugin can be turned on/off from Settings › Blocks and tools without a reload of the page (only an app rebuild).', async ({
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

test('a plugin switch works with the keyboard alone', async ({ page }) => {
  await openApp(page);
  const screen = await openPluginsPage(page);
  const lessons = screen.getByRole('switch', { name: 'Lessons' });

  // Nothing needs Lessons, so its switch asks no question.
  await lessons.focus();
  await page.keyboard.press('Space');

  await expect(lessons).not.toBeChecked();
});

test('Switching preset keeps the project; blocks from turned-off plugins show as placeholders.', async ({
  page,
}) => {
  await openApp(page);
  await openTwoCounters(page);
  const screen = await openPluginsPage(page);

  await pressSwitch(screen, 'Logic');
  await expect(screen.getByRole('switch', { name: 'Logic', exact: true })).not.toBeChecked();
  // The user just turned Logic off, so the app doesn't offer to turn it back on.
  await expect(page.getByRole('alertdialog', { name: 'Turn on plugins?' })).toHaveCount(0);
  await closeSettings(screen);

  await expect(workspaceBlocks(page)).toHaveCount(TWO_COUNTERS_BLOCKS);
  await expect(
    workspace(page).getByRole('treeitem', { name: /^repeat, not available/ }),
  ).toHaveCount(2);
});

test('changing preset mid-edit keeps the project and its undo history', async ({ page }) => {
  await openApp(page);
  await openTwoCounters(page);
  await workspace(page).getByRole('button', { name: 'times: 3' }).first().click();
  await page.getByRole('dialog').getByRole('textbox').fill('7');
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  const screen = await openPluginsPage(page);

  await screen.getByRole('radio', { name: /Art/ }).click();
  await expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked();
  await closeSettings(screen);

  await expect(workspace(page).getByRole('button', { name: 'times: 7' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspace(page).getByRole('button', { name: 'times: 3' })).toHaveCount(2);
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
