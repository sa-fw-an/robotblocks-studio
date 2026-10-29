import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseProjectAction, openApp, paletteBlock, workspace } from './app-page';
import { openTestProject } from './stage-page';

const SERIOUS = ['serious', 'critical'];
const THEMES = ['Light', 'Dark', 'High contrast'];

// Lists each serious failure with the elements it was found on, so a failing test says what to fix.
async function seriousFailures(page: Page): Promise<string[]> {
  // A dialog still fading in, or a theme still being revealed, would show half its colours.
  await page.waitForFunction(() =>
    document.getAnimations().every((animation) => animation.playState !== 'running'),
  );
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((violation) => SERIOUS.includes(violation.impact ?? ''))
    .map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.html).join(' | ')}`);
}

const DONE_WHEN = 'Zero serious accessibility failures in automated checks.';

async function chooseTheme(page: Page, theme: string): Promise<void> {
  await page.getByRole('button', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await settings.getByText('Look and size', { exact: true }).click();
  // The new theme comes in with a reveal, so the choice is ticked a frame after the click.
  const choice = settings.getByRole('radio', { name: theme, exact: true });
  await choice.click({ force: true });
  await expect(choice).toBeChecked();
  await page.keyboard.press('Escape');
}

async function addRepeat(page: Page): Promise<void> {
  await paletteBlock(page, 'repeat 4').click();
  await expect(workspace(page).getByRole('treeitem')).toHaveCount(1);
}

/** One screen of the app, and how to open it from a fresh start. */
type Screen = { name: string; open: (page: Page) => Promise<void> };

const SCREENS: Screen[] = [
  { name: 'main screen with blocks', open: addRepeat },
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
      await chooseProjectAction(page, 'My projects…');
      await expect(page.getByRole('dialog', { name: 'My Projects' })).toBeVisible();
    },
  },
  {
    name: 'keyboard shortcuts',
    open: async (page) => {
      await chooseProjectAction(page, 'Keyboard shortcuts');
      await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible();
    },
  },
  {
    name: 'plugins screen with a question',
    open: async (page) => {
      await chooseProjectAction(page, 'Plugins and presets…');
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

for (const theme of THEMES) {
  for (const screen of SCREENS) {
    test(`${DONE_WHEN} (${screen.name}, ${theme})`, async ({ page }) => {
      await openApp(page);
      await chooseTheme(page, theme);
      await screen.open(page);

      expect(await seriousFailures(page)).toEqual([]);
    });
  }

  for (const slot of PICKER_SLOTS) {
    test(`${DONE_WHEN} (the picker for ${slot.source}, ${theme})`, async ({ page }) => {
      await openApp(page);
      await chooseTheme(page, theme);
      await openTestProject(page, 'every-picker.json');
      // By keyboard, so no banner or card over the slot can take the press.
      await workspace(page).getByRole('button', { name: slot }).focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toBeVisible();

      expect(await seriousFailures(page)).toEqual([]);
    });
  }
}
