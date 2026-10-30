import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, openFile, workspace, workspaceBlocks } from './app-page';

const TWO_COUNTERS = readFileSync(new URL('../tests/projects/two-counters.json', import.meta.url));
const TWO_COUNTERS_BLOCKS = 11;

async function openPluginsScreen(page: Page): Promise<Locator> {
  await chooseProjectAction(page, 'Plugins and presets…');
  return page.getByRole('dialog', { name: 'Plugins and presets' });
}

async function openTwoCounters(page: Page): Promise<void> {
  await openFile(page, {
    name: 'two-counters.json',
    mimeType: 'application/json',
    buffer: TWO_COUNTERS,
  });
  await expect(workspaceBlocks(page)).toHaveCount(TWO_COUNTERS_BLOCKS);
}

// Clicks a switch, answers Yes to any question it asks, and waits for the rebuild to show the switch flipped.
async function flipSwitch(screen: Locator, name: string): Promise<void> {
  const pluginSwitch = screen.getByRole('switch', { name, exact: true });
  const wasOn = await pluginSwitch.isChecked();
  await pluginSwitch.click();
  const question = screen.page().getByRole('alertdialog');
  if ((await question.count()) > 0) {
    await question.getByRole('button', { name: /^Turn (on|off)$/ }).click();
  }
  await expect(pluginSwitch).toBeChecked({ checked: !wasOn });
}

test('Welcome picks a preset, once per user (09 §11.4)', async ({ page }) => {
  await openApp(page);
  const welcome = page.getByRole('region', { name: 'Who is using RobotBlocks Studio today?' });

  await welcome.getByRole('button', { name: /Starter/ }).click();
  await expect(welcome).toHaveCount(0);
  // Ticked, so the welcome tour does not open again after the reload.
  const tour = page.getByRole('dialog', { name: 'Welcome tour' });
  await tour.getByRole('checkbox', { name: "Don't show again" }).check();
  await tour.getByRole('button', { name: 'Close the tour' }).click();
  const screen = await openPluginsScreen(page);
  await expect(screen.getByRole('radio', { name: /Starter/ })).toBeChecked();
  await page.reload();
  await expect(workspace(page)).toBeVisible();

  await expect(welcome).toHaveCount(0);
  const screenAfterReload = await openPluginsScreen(page);
  await expect(screenAfterReload.getByRole('radio', { name: /Starter/ })).toBeChecked();
});

test('Every plugin can be turned on/off from the Plugins screen without a reload of the page (only an app rebuild).', async ({
  page,
}) => {
  await openApp(page);
  // A mark on the page itself: a reload would wipe it, a rebuild keeps it.
  await page.evaluate(() => Reflect.set(window, 'rbsSamePage', true));
  const screen = await openPluginsScreen(page);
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
  const screen = await openPluginsScreen(page);
  const drums = screen.getByRole('switch', { name: 'Drums' });

  await drums.focus();
  await page.keyboard.press('Space');

  await expect(drums).not.toBeChecked();
});

test('Switching preset keeps the project; blocks from turned-off plugins show as placeholders.', async ({
  page,
}) => {
  await openApp(page);
  await openTwoCounters(page);
  const screen = await openPluginsScreen(page);

  await flipSwitch(screen, 'Logic');
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();

  await expect(workspaceBlocks(page)).toHaveCount(TWO_COUNTERS_BLOCKS);
  await expect(
    workspace(page).getByRole('treeitem', { name: /^logic\.repeat, not available/ }),
  ).toHaveCount(2);
});

test('changing preset mid-edit keeps the project and its undo history (12 §7)', async ({
  page,
}) => {
  await openApp(page);
  await openTwoCounters(page);
  await workspace(page).getByRole('button', { name: 'times: 3' }).first().click();
  await page.getByRole('dialog').getByRole('textbox').fill('7');
  await page.getByRole('dialog').getByRole('button', { name: 'OK' }).click();
  const screen = await openPluginsScreen(page);

  await screen.getByRole('radio', { name: /Art/ }).click();
  await expect(screen.getByRole('switch', { name: 'Sound' })).not.toBeChecked();
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();

  await expect(workspace(page).getByRole('button', { name: 'times: 7' })).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(workspace(page).getByRole('button', { name: 'times: 3' })).toHaveCount(2);
});

test('Opening a project that uses a plugin that is off offers to turn it on (03 §11.4)', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsScreen(page);
  await screen.getByRole('radio', { name: /Art/ }).click();
  await expect(screen.getByRole('switch', { name: 'Drums' })).not.toBeChecked();
  await screen.getByRole('button', { name: 'Close plugins and presets' }).click();
  // Drums is in the catalog but off; robot is in no catalog, so it is never offered.
  const projectText = TWO_COUNTERS.toString('utf8').replace(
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
  const screenAgain = await openPluginsScreen(page);
  await expect(screenAgain.getByRole('switch', { name: 'Drums' })).toBeChecked();
});

test('Turn all on and Turn all off flip every plugin, and Reset to preset brings the preset back', async ({
  page,
}) => {
  await openApp(page);
  const screen = await openPluginsScreen(page);

  await screen.getByRole('button', { name: 'Turn all on' }).click();
  await expect(screen.getByRole('switch', { checked: false })).toHaveCount(0);

  await screen.getByRole('button', { name: 'Turn all off' }).click();
  await expect(screen.getByRole('switch', { checked: true })).toHaveCount(0);

  await screen.getByRole('button', { name: 'Reset to preset' }).click();
  await expect(screen.getByRole('switch', { name: 'Logic', exact: true })).toBeChecked();
});
