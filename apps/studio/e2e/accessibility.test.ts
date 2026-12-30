import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { THEMES } from '../../../base/app/src/themes/theme-list';
import { home, intro, openApp, openAppAtPicker, pickPreset } from './app-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { chooseTheme, openPluginsPage } from './settings-page';
import { workspace } from './workspace-page';
import { paletteBlock } from './palette-page';
import { seriousFailures } from './axe-page';
import { openTestProject } from './stage-page';
import { showTool } from './tool-page';

// With "Follow system" chosen, an open screen changes theme with its menus and dialogs still open.
const LOOKS = [
  { theme: 'light', media: { colorScheme: 'light', contrast: 'no-preference' } },
  { theme: 'dark', media: { colorScheme: 'dark', contrast: 'no-preference' } },
  { theme: 'high-contrast', media: { colorScheme: 'light', contrast: 'more' } },
] as const;

// Checks the screen that is open in every theme, and names the theme of each failure.
async function failuresInEveryTheme(page: Page): Promise<string[]> {
  const failures: string[] = [];
  for (const { theme, media } of LOOKS) {
    await page.emulateMedia(media);
    await expect(page.locator('html')).toHaveCSS('--ui-bg', THEMES[theme]?.ui.bg ?? '');
    failures.push(...(await seriousFailures(page)).map((failure) => `${theme}: ${failure}`));
  }
  return failures;
}

async function addRepeat(page: Page): Promise<void> {
  await paletteBlock(page, 'repeat 4').click();
  await expect(workspace(page).getByRole('treeitem')).toHaveCount(1);
}

const TOOLS = ['Groove', 'Hum to blocks', 'Mixer', 'Play along', 'Sing-along'];

/** One screen of the app, and how to open it from a fresh start. */
type Screen = { name: string; open: (page: Page) => Promise<void> };

const SCREENS: Screen[] = [
  { name: 'main screen with blocks', open: addRepeat },
  {
    name: 'Home',
    open: async (page) => {
      await page.getByRole('button', { name: 'Home', exact: true }).click();
      await expect(home(page)).toBeVisible();
    },
  },
  {
    name: 'settings',
    open: async (page) => {
      await page.getByRole('button', { name: 'Settings' }).click();
      await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    },
  },
  {
    name: 'My Projects',
    open: async (page) => {
      await chooseFromProjectMenu(page, 'Open…');
      await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeVisible();
    },
  },
  {
    name: 'keyboard shortcuts',
    open: async (page) => {
      await page.getByRole('button', { name: 'Help' }).click();
      await page.getByRole('menuitem', { name: 'Keyboard shortcuts' }).click();
      await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    },
  },
  {
    name: 'Settings › Blocks and tools with a question',
    open: async (page) => {
      await openPluginsPage(page);
      await page.getByRole('switch', { name: 'Sound' }).click();
      await expect(page.getByRole('alertdialog')).toBeVisible();
    },
  },
  {
    name: 'block menu',
    open: async (page) => {
      await addRepeat(page);
      await workspace(page).getByRole('treeitem').focus();
      await page.keyboard.press('Shift+F10');
      await expect(page.getByRole('menu')).toBeVisible();
    },
  },
  {
    name: 'a collapsed block',
    open: async (page) => {
      await openTestProject(page, 'music-and-drawing.json');
      await page.getByRole('button', { name: 'OK, close' }).click();
      await workspace(page).getByRole('treeitem').first().focus();
      await page.keyboard.press('c');
      await expect(workspace(page).getByRole('treeitem')).toHaveCount(1);
    },
  },
  {
    name: 'block help',
    open: async (page) => {
      await addRepeat(page);
      await workspace(page).getByRole('treeitem').focus();
      await page.keyboard.press('?');
      await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible();
    },
  },
  {
    name: 'open trash',
    open: async (page) => {
      await addRepeat(page);
      await workspace(page).getByRole('treeitem').focus();
      await page.keyboard.press('Delete');
      await page.getByRole('button', { name: 'Trash' }).click();
      await expect(page.getByRole('region', { name: 'Trash' })).toBeVisible();
    },
  },
];

// Every slot type's picker, by the slot each one opens from in the test project.
const PICKER_SLOTS = [
  /^times: 4$/,
  /^name: box$/,
  /^by: 1$/,
  /^text: hello$/,
  /^on: yes$/,
  /^value: hello$/,
  /^wrap: on$/,
  /^colour: /,
  /^pitch: sol/,
  /^value: 1\/4$/,
  /^instrument: /,
  /^drum: /,
];

for (const screen of SCREENS) {
  test(`no serious accessibility failure on ${screen.name}`, async ({ page }) => {
    await openApp(page);
    await chooseTheme(page, 'Follow system');
    await screen.open(page);

    expect(await failuresInEveryTheme(page)).toEqual([]);
  });
}

for (const tool of TOOLS) {
  test(`no serious accessibility failure in ${tool}`, async ({ page }) => {
    await openApp(page);
    await pickPreset(page, 'Music');
    await openTestProject(page, 'do-re-mi.json');
    await chooseTheme(page, 'Follow system');
    await showTool(page, tool);

    expect(await failuresInEveryTheme(page)).toEqual([]);
  });
}

test("no serious accessibility failure in any slot type's picker", async ({ page }) => {
  // Twelve pickers, each checked in every theme.
  test.slow();
  await openApp(page);
  await chooseTheme(page, 'Follow system');
  await openTestProject(page, 'every-picker.json');

  for (const slot of PICKER_SLOTS) {
    // By keyboard, so no banner or card over the slot can take the press.
    await workspace(page).getByRole('button', { name: slot }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();

    expect.soft(await failuresInEveryTheme(page), slot.source).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});

test('no serious accessibility failure in the intro and the preset picker of a first visit', async ({
  page,
}) => {
  await page.goto('/');
  await expect(intro(page)).toBeVisible();
  expect(await seriousFailures(page)).toEqual([]);

  await openAppAtPicker(page);

  expect(await seriousFailures(page)).toEqual([]);
});
