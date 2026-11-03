import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseProjectAction, openApp, pickPreset, turnOnPlugins } from './app-page';

/** Opens the app with the Music preset, turns a tool's plugin on, and opens the tool from Settings › Tools…. */
export async function openTool(page: Page, title: string): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, [title]);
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
