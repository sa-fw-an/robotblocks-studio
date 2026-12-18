import { expect } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { openApp, pickPreset } from './app-page';
import { turnOnPlugins } from './settings-page';
import { bottomBar } from './phone-page';

/** Opens the app with the Music preset, turns a tool's plugin on, and opens the tool from the tools list. */
export async function openTool(page: Page, title: string): Promise<Locator> {
  await openApp(page);
  await pickPreset(page, 'Music');
  await turnOnPlugins(page, [title]);
  return showTool(page, title);
}

/** The rail's Tools button. The rail can also hold a Tool blocks palette; this is the one that shows the tools list. */
export function railToolsButton(page: Page): Locator {
  return page
    .getByRole('navigation', { name: 'Palettes and tools' })
    .getByRole('button', { name: 'Tools', exact: true })
    .and(page.locator('[aria-pressed]'));
}

/** Opens the tools list: in the side panel with the rail's Tools button, or on a phone, which has no rail, in
 * the bottom bar's Tools tab. */
export async function openToolsList(page: Page): Promise<Locator> {
  if ((await bottomBar(page).count()) > 0) {
    await bottomBar(page).getByRole('tab', { name: 'Tools' }).click();
    const tab = page.getByRole('complementary', { name: 'Tools', exact: true });
    await expect(tab.getByRole('searchbox', { name: 'Find a tool' })).toBeVisible();
    return tab;
  }
  // Pressing it again would hide the list, so it is pressed only when the list isn't showing.
  const toolsButton = railToolsButton(page);
  if ((await toolsButton.getAttribute('aria-pressed')) !== 'true') await toolsButton.click();
  const list = page.getByRole('region', { name: 'Side panel' });
  await expect(list.getByRole('searchbox', { name: 'Find a tool' })).toBeVisible();
  return list;
}

/** Opens a tool whose plugin is already on, from the tools list. A row's name is its title, then its one line. */
export async function showTool(page: Page, title: string): Promise<Locator> {
  const list = await openToolsList(page);
  await list.getByRole('button', { name: new RegExp(`^${title}\\b`) }).click();
  const tool = page.getByRole('dialog', { name: title });
  await expect(tool).toBeVisible();
  return tool;
}

/** The titles of every tool in the tools list, top to bottom. */
export function toolTitles(list: Locator): Promise<string[]> {
  return list.locator('.rbs-tools-row-title').allInnerTexts();
}

/** Drags a tool window's corner far up and back, so it shrinks to its smallest size. */
export async function shrinkTool(tool: Locator): Promise<void> {
  const corner = await tool.locator('.rbs-tool-resize').boundingBox();
  if (corner === null) throw new Error('The tool window has no resize corner');
  const page = tool.page();
  await page.mouse.move(corner.x + corner.width / 2, corner.y + corner.height / 2);
  await page.mouse.down();
  await page.mouse.move(0, 0, { steps: 5 });
  await page.mouse.up();
}

/** The arrow of a tool's first dropdown: the shared Dropdown's, the same in every tool window. */
export function dropdownArrow(tool: Locator): Locator {
  return tool.locator('.rbs-dropdown .rbs-icon').first();
}
