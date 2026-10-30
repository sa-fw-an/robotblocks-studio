import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset } from './app-page';

/** Turns a plugin on in the Plugins screen, saying Yes when its needs come along (03 §11.1). */
async function turnOnPlugin(page: Page, name: string): Promise<void> {
  await chooseProjectAction(page, 'Plugins and presets…');
  const screen = page.getByRole('dialog', { name: 'Plugins and presets' });
  await screen.getByRole('switch', { name }).click();
  const question = page.getByRole('alertdialog');
  if ((await question.count()) > 0) await question.getByRole('button', { name: 'Turn on' }).click();
  await expect(screen.getByRole('switch', { name })).toBeChecked();
  await page.keyboard.press('Escape');
}

/** Opens the app with the Music preset, turns a tool's plugin on, and opens the tool from Settings › Tools…. */
export async function openTool(page: Page, title: string): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugin(page, title);
  return showTool(page, title);
}

/** Opens a tool whose plugin is already on, from Settings › Tools…. */
export async function showTool(page: Page, title: string): Promise<Locator> {
  await chooseProjectAction(page, 'Tools…');
  await page.getByRole('dialog', { name: 'Tools' }).getByRole('button', { name: title }).click();
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

/** Whether a tool's dropdown shows the arrow every tool window shares (look.css), not a plain box. */
export function showsDropdownArrow(dropdown: Locator): Promise<boolean> {
  return dropdown.evaluate((select) =>
    getComputedStyle(select).backgroundImage.includes('gradient'),
  );
}
