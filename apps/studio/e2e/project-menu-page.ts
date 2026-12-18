import { expect } from '@playwright/test';
import type { Download, Locator, Page } from '@playwright/test';

/** The toolbar's project title, which opens the project menu. Its name is the title, then ", project menu". */
export function projectMenuButton(page: Page): Locator {
  return page.getByRole('button', { name: /, project menu$/ });
}

/** The project menu that drops from the project title. */
export function projectMenu(page: Page): Locator {
  return page.getByRole('dialog', { name: 'Project', exact: true });
}

// An item's name is its own words, then its line of help, so an item is found by how its name starts.
function startingWith(name: string): RegExp {
  return new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
}

// "Save" also starts "Save a copy" and "Save points…", which come after it, so the first match is the one.
function menuItem(page: Page, name: string): Locator {
  return projectMenu(page)
    .getByRole('button', { name: startingWith(name) })
    .first();
}

/** Opens the project menu and presses one of its items, like "Open…". */
export async function chooseFromProjectMenu(page: Page, name: string): Promise<void> {
  await projectMenuButton(page).click();
  await menuItem(page, name).click();
}

/** Opens the project menu and taps one of its items with a finger, like "Examples…". */
export async function tapFromProjectMenu(page: Page, name: string): Promise<void> {
  await projectMenuButton(page).tap();
  await menuItem(page, name).tap();
}

/** Opens Export… in the project menu and presses one file type, like "MIDI file", which downloads at once. */
export async function exportFromProjectMenu(page: Page, fileType: string): Promise<Download> {
  await chooseFromProjectMenu(page, 'Export…');
  const downloading = page.waitForEvent('download');
  await projectMenu(page)
    .getByRole('button', { name: startingWith(fileType) })
    .click();
  const download = await downloading;
  await expect(projectMenu(page)).toHaveCount(0);
  return download;
}
