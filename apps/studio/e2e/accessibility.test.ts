import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { THEMES } from '../../../base/app/src/themes/theme-list';
import { closeHome, home, intro, openApp, openAppAtPicker, pickPreset } from './app-page';
import { chooseFromHelpMenu } from './help-page';
import { chooseFromProjectMenu } from './project-menu-page';
import { chooseTheme, openPluginsPage } from './settings-page';
import { workspace } from './workspace-page';
import { seriousFailures } from './axe-page';
import { openPicker, openPickerProject, openTestProject } from './stage-page';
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

const TOOLS = [
  'Groove',
  'Hum to blocks',
  'Mixer',
  'Play along',
  'Sing-along',
  'Pitch staircase',
  'Pitch slider',
  'Arpeggio',
  'Chord builder',
  'Temperament',
];

// Checks one screen of a walk, and lets the walk go on to the next.
async function checkScreen(page: Page, name: string): Promise<void> {
  expect.soft(await failuresInEveryTheme(page), name).toEqual([]);
}

test('no serious accessibility failure on a block, its menu, its help, or the trash', async ({
  page,
}) => {
  await openApp(page);
  await chooseTheme(page, 'Follow system');
  await openTestProject(page, 'do-re-mi.json');
  const blocks = workspace(page).getByRole('treeitem');
  const block = blocks.first();
  await checkScreen(page, 'main screen');
  await block.focus();
  await page.keyboard.press('Shift+F10');
  await expect(page.getByRole('menu')).toBeVisible();
  await checkScreen(page, 'block menu');
  await page.keyboard.press('Escape');
  await block.focus();
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible();
  await checkScreen(page, 'block help');
  await page.keyboard.press('Escape');
  await block.focus();
  await page.keyboard.press('c');
  await expect(blocks).toHaveCount(1);
  await checkScreen(page, 'collapsed block');
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Trash' }).click();
  await expect(page.getByRole('region', { name: 'Trash' })).toBeVisible();
  await checkScreen(page, 'open trash');
});

test('no serious accessibility failure in Home, My Projects, the shortcuts, Settings or a question', async ({
  page,
}) => {
  await openApp(page);
  await chooseTheme(page, 'Follow system');
  await chooseFromProjectMenu(page, 'Open…');
  const myProjects = page.getByRole('dialog', { name: 'My Projects' });
  await expect(myProjects).toBeVisible();
  await checkScreen(page, 'My Projects');
  await page.keyboard.press('Escape');
  await expect(myProjects).toHaveCount(0);
  await chooseFromHelpMenu(page, 'Keyboard shortcuts');
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(shortcuts).toBeVisible();
  await checkScreen(page, 'keyboard shortcuts');
  await page.keyboard.press('Escape');
  await expect(shortcuts).toHaveCount(0);
  await page.getByRole('button', { name: 'Home', exact: true }).click();
  await expect(home(page)).toBeVisible();
  await checkScreen(page, 'Home');
  await closeHome(page);
  await openPluginsPage(page);
  await checkScreen(page, 'Settings');
  await page.getByRole('switch', { name: 'Sound', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await checkScreen(page, 'a question over Settings');
});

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

test('no serious accessibility failure in any tool', async ({ page }) => {
  // Ten tools, each checked in every theme.
  test.slow();
  await openApp(page);
  await pickPreset(page, 'Studio');
  await openTestProject(page, 'do-re-mi.json');
  await chooseTheme(page, 'Follow system');
  for (const title of TOOLS) {
    const tool = await showTool(page, title);
    await checkScreen(page, title);
    await tool.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(tool).toHaveCount(0);
  }
});

test("no serious accessibility failure in any slot type's picker", async ({ page }) => {
  // Twelve pickers, each checked in every theme.
  test.slow();
  await openPickerProject(page);
  await chooseTheme(page, 'Follow system');

  for (const slot of PICKER_SLOTS) {
    await openPicker(page, slot);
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
